/**
 * Admin: founder outreach. Mounted at /api/admin/outreach, admins only.
 * Mailbox app passwords are write-only: stored encrypted, never sent back.
 */
import express from "express";
import mongoose from "mongoose";

import { DEFAULT_FOLLOWUP, DEFAULT_GUIDANCE, OutreachCampaign, OutreachLead, OutreachMailbox, OutreachOptout, OutreachSettings, outreachSettings } from "../models/Outreach.js";
import { PRESETS, queueResend, resendCandidates, addOptout, neverEmail, capFor, draftLead, importLeads, scheduleApproved, sealPassword, sendLeadNow, sendTestCopy, sentLast24h, testMailbox, warmupCap } from "../services/outreach.js";

const router = express.Router();
router.use( (req, res, next) => (req.user?.role === "admin" ? next() : res.status(403).json({ error: "Admin access required" })));

const DAY = 86400000;
const isId = (v) => mongoose.isValidObjectId(String(v || ""));
const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (!err.status) console.error("[outreach]", req.method, req.path, err.name, err.code);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Something went wrong." });
  }
};
const bad = (message) => Object.assign(new Error(message), { status: 400 });
/** ?campaign=<id> | none | (empty = all) → a filter on leads. */
const byCampaign = (v) => {
  if (v === undefined || v === "") return {};
  if (v === "none") return {campaign:null};
  if (typeof v !== "string" || !isId(v)) throw bad("Select a valid campaign.");
  return {campaign:new mongoose.Types.ObjectId(v)};
};

/* ───────────── Campaigns ───────────── */

router.get("/campaigns", wrap(async (req, res) => {
  const list = await OutreachCampaign.find().sort({ archived: 1, createdAt: -1 }).lean();
  const agg = await OutreachLead.aggregate([{ $group: { _id: { c: "$campaign", s: "$status" }, n: { $sum: 1 } } }]);
  const fu = await OutreachLead.aggregate([{ $match: { "followUp.status": "sent" } }, { $group: { _id: "$campaign", n: { $sum: 1 } } }]);
  const stat = (id) => {
    const key = String(id);
    const by = {};
    for (const a of agg) if (String(a._id.c) === key) by[a._id.s] = a.n;
    const sent = ["sent", "replied", "bounced", "optout"].reduce((x, k) => x + (by[k] || 0), 0);
    return {
      total: Object.values(by).reduce((x, n) => x + n, 0),
      inQueue: ["new", "researching", "draft", "approved", "scheduled", "sending"].reduce((x, k) => x + (by[k] || 0), 0),
      sent,
      followUps: fu.find((f) => String(f._id) === key)?.n || 0,
      replied: by.replied || 0,
      bounced: by.bounced || 0,
      optedOut: by.optout || 0,
      replyRate: sent ? (by.replied || 0) / sent : 0,
      bounceRate: sent ? (by.bounced || 0) / sent : 0,
    };
  };
  const rows = list.map((c) => ({ ...c, stats: stat(c._id) }));
  const none = stat(null);
  res.json({ campaigns: rows, noCampaign: none.total ? none : null });
}));

router.post("/campaigns", wrap(async (req, res) => {
  const name = String(req.body?.name || "").trim().slice(0, 80);
  if (!name) throw bad("Give the campaign a name.");
  const c = await OutreachCampaign.create({ name, source: String(req.body?.source || "").trim().slice(0, 80), notes: String(req.body?.notes || "").slice(0, 500), createdBy: req.user.email });
  res.json({ campaign: c });
}));

router.patch("/campaigns/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  const b = req.body || {};
  const set = {};
  if (b.name !== undefined) {
    set.name = String(b.name).trim().slice(0, 80);
    if (!set.name) throw bad("Give the campaign a name.");
  }
  if (b.source !== undefined) set.source = String(b.source).trim().slice(0, 80);
  if (b.notes !== undefined) set.notes = String(b.notes).slice(0, 500);
  if (b.archived !== undefined) set.archived = !!b.archived;
  const c = await OutreachCampaign.findByIdAndUpdate(req.params.id, { $set: set }, { new: true }).lean();
  if (!c) throw bad("Campaign not found");
  res.json({ campaign: c });
}));

/* ───────────── Mailboxes ───────────── */

async function mailboxView(mb) {
  const [sent24, scheduled] = await Promise.all([sentLast24h(mb._id), OutreachLead.countDocuments({ mailbox: mb._id, status: { $in: ["scheduled", "sending"] } })]);
  const { pass, ...rest } = mb;
  return { ...rest, hasPassword: !!pass?.codeEnc, cap: capFor(mb), autoCap: warmupCap(mb.startedAt), sent24, scheduled };
}

router.get("/mailboxes", wrap(async (req, res) => {
  const list = await OutreachMailbox.find().sort({ createdAt: 1 }).lean();
  res.json({ mailboxes: await Promise.all(list.map(mailboxView)), presets: PRESETS });
}));

function mailboxFields(b, creating) {
  const out = {};
  if (creating || b.email !== undefined) {
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw bad("Enter a valid email address.");
    out.email = email;
  }
  const preset = Object.hasOwn(PRESETS,b.preset)?PRESETS[b.preset]:null;
  if (preset) Object.assign(out, { smtpHost: preset.smtpHost, smtpPort: preset.smtpPort, imapHost: preset.imapHost, imapPort: preset.imapPort });
  for (const k of ["smtpHost", "imapHost"]) if (b[k] !== undefined && !preset) out[k] = String(b[k]).trim();
  for (const k of ["smtpPort", "imapPort"]) if (b[k] !== undefined && !preset) out[k] = Number(b[k]) || undefined;
  if (b.fromName !== undefined) out.fromName = String(b.fromName).trim().slice(0, 60);
  if (b.dailyCap !== undefined) out.dailyCap = Math.max(0, Math.min(1000, Math.round(Number(b.dailyCap) || 0)));
  if (b.startedAt) out.startedAt = new Date(b.startedAt);
  if (b.password) out.pass = sealPassword(b.password);
  if(!creating && (out.smtpHost || out.imapHost || out.smtpPort || out.imapPort))throw bad("Create a new mailbox to change servers.");
  if(creating && (![465,587].includes(out.smtpPort || 465) || (out.imapHost && (out.imapPort || 993)!==993)))throw bad("Use secure SMTP (465 or 587) and IMAP (993).");
  if (creating && !out.smtpHost) throw bad("Pick a provider or enter the SMTP server.");
  if (creating && !out.pass) throw bad("Enter the app password.");
  return out;
}

router.post("/mailboxes", wrap(async (req, res) => {
  const fields = mailboxFields(req.body || {}, true);
  if (await OutreachMailbox.exists({ email: fields.email })) throw bad("That mailbox is already added.");
  const check = await testMailbox(fields);
  if (check.smtp !== true) throw bad(`Couldn't sign in to send: ${check.smtp}`);
  const mb = await OutreachMailbox.create(fields);
  res.json({ mailbox: await mailboxView(mb.toObject()), check });
}));

router.patch("/mailboxes/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  const b = req.body || {};
  const fields = mailboxFields(b, false);
  delete fields.email;
  if (b.active !== undefined) {
    fields.active = !!b.active;
    if (fields.active) fields.pausedReason = "";
  }
  const mb = await OutreachMailbox.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true }).lean();
  if (!mb) throw bad("Mailbox not found");
  // Paused: scheduled emails go back to Approved so another mailbox can take them.
  if (fields.active === false) await OutreachLead.updateMany({ mailbox: mb._id, status: "scheduled" }, { $set: { status: "approved", mailbox: null, scheduledAt: null } });
  res.json({ mailbox: await mailboxView(mb) });
}));

router.post("/mailboxes/:id/test", wrap(async (req, res) => {
  const mb = isId(req.params.id) && (await OutreachMailbox.findById(req.params.id).lean());
  if (!mb) throw bad("Mailbox not found");
  const check = await testMailbox(mb);
  await OutreachMailbox.updateOne({ _id: mb._id }, { $set: check.smtp === true && check.imap === true ? { lastError: "" } : { lastError: [check.smtp, check.imap].filter((x) => x !== true).join(" · "), lastErrorAt: new Date() } });
  res.json({ check });
}));

router.delete("/mailboxes/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  await OutreachLead.updateMany({ mailbox: req.params.id, status: "scheduled" }, { $set: { status: "approved", mailbox: null, scheduledAt: null } });
  await OutreachMailbox.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}));

/* ───────────── Settings ───────────── */

router.get("/settings", wrap(async (req, res) => res.json({ ...(await outreachSettings()), defaults: { guidance: DEFAULT_GUIDANCE, followUpGuidance: DEFAULT_FOLLOWUP } })));
router.put("/settings", wrap(async (req, res) => {
  const b = req.body || {};
  const set = {};
  for (const k of ["guidance", "followUpGuidance", "signature", "optoutLine", "postalAddress"]) if (b[k] !== undefined) set[k] = String(b[k]).slice(0, 6000);
  if (b.followUpEnabled !== undefined) set.followUpEnabled = !!b.followUpEnabled;
  if (b.followUpDays !== undefined) set.followUpDays = Math.max(1, Math.min(14, Number(b.followUpDays) || 4));
  await outreachSettings();
  res.json(await OutreachSettings.findOneAndUpdate({ key: "main" }, { $set: set }, { new: true }).lean());
}));

/* ───────────── Leads ───────────── */

router.post("/leads/import", wrap(async (req, res) => {
  const c = isId(req.body?.campaign) ? await OutreachCampaign.findOne({ _id: req.body.campaign, archived: false }).lean() : null;
  if (!c) throw bad("Pick a campaign first.");
  res.json(await importLeads(req.body?.text, req.user.email, c._id));
}));

const GROUPS = {
  working: ["new", "researching"],
  review: ["draft"],
  approved: ["approved"],
  scheduled: ["scheduled", "sending"],
  problems: ["research_failed", "failed"],
  skipped: ["skipped"],
};

router.get("/leads", wrap(async (req, res) => {
  const group = GROUPS[req.query.group] ? req.query.group : "review";
  const camp = byCampaign(req.query.campaign);
  const q = { status: { $in: GROUPS[group] }, ...camp };
  const s = String(req.query.q || "").trim().toLowerCase();
  if (s) q.$or = [{ email: { $regex: s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") } }, { domain: { $regex: s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") } }];
  const sort = group === "scheduled" ? { scheduledAt: 1 } : { createdAt: 1 };
  const [rows, counts] = await Promise.all([
    OutreachLead.find(q).sort(sort).limit(300).lean(),
    OutreachLead.aggregate([{ $match: camp }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const by = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  res.json({ rows, counts: Object.fromEntries(Object.entries(GROUPS).map(([g, sts]) => [g, sts.reduce((a, st) => a + (by[st] || 0), 0)])) });
}));

router.patch("/leads/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  const b = req.body || {};
  const set = {};
  if (b.subject !== undefined) set.subject = String(b.subject).slice(0, 160);
  if (b.body !== undefined) set.body = String(b.body).slice(0, 4000);
  if (b.followUpBody !== undefined) set["followUp.body"] = String(b.followUpBody).slice(0, 2000);
  if (b.followUpEnabled !== undefined) set["followUp.enabled"] = !!b.followUpEnabled;
  const lead = await OutreachLead.findOneAndUpdate({ _id: req.params.id, status: { $in: ["draft", "approved", "scheduled"] } }, { $set: set }, { new: true }).lean();
  if (!lead) throw bad("This email can't be edited any more.");
  res.json({ lead });
}));

const MOVES = {
  approve: { from: ["draft"], set: { status: "approved" } },
  unapprove: { from: ["approved"], set: { status: "draft" } },
  skip: { from: ["draft", "approved", "research_failed", "failed", "new"], set: { status: "skipped" } },
  restore: { from: ["skipped"], set: { status: "draft" } },
  unschedule: { from: ["scheduled"], set: { status: "approved", mailbox: null, scheduledAt: null } },
  retry: { from: ["research_failed"], set: { status: "new", error: "" } },
  reread: { from: ["draft", "approved", "skipped"], set: { status: "new", error: "" } },
  resend: { from: ["failed"], set: { status: "approved", error: "", tries: 0 } },
};

/* Testing helpers: a copy to any address (lead unchanged), or send to the founder right now. */
router.post("/leads/:id/test", wrap(async (req, res) => {
  const to = String(req.body?.to || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(to)) throw bad("Enter the address to send the test to.");
  if ((await neverEmail(to)) === "bounced") throw bad("That address bounced before, so nothing is sent to it.");
  const lead = isId(req.params.id) && (await OutreachLead.findById(req.params.id).lean());
  if (!lead?.subject) throw bad("There's no draft to send yet.");
  const mb = isId(req.body?.mailboxId) ? await OutreachMailbox.findById(req.body.mailboxId).lean() : await OutreachMailbox.findOne({ active: true }).lean();
  if (!mb) throw bad("Add a mailbox first.");
  try {
    await sendTestCopy(lead, mb, to);
  } catch (err) {
    throw bad(`Couldn't send: ${err.message}`);
  }
  res.json({ ok: true, from: mb.email });
}));

router.post("/leads/:id/send-now", wrap(async (req, res) => {
  if (!isId(req.params.id) || !isId(req.body?.mailboxId)) throw bad("Pick a mailbox.");
  const lead = await sendLeadNow(req.params.id, req.body.mailboxId);
  if (lead.status !== "sent") throw bad(lead.error ? `Couldn't send: ${lead.error}` : "Couldn't send it. Check the mailbox.");
  res.json({ lead });
}));

router.post("/leads/:id/:action", wrap(async (req, res) => {
  const { id, action } = req.params;
  if (!isId(id)) throw bad("Bad id");
  if (action === "redraft") {
    const lead = await OutreachLead.findOne({ _id: id, status: { $in: ["draft", "approved"] } });
    if (!lead?.research) throw bad("Nothing to redraft.");
    const mb = await OutreachMailbox.findOne({ active: true }).select("fromName").lean();
    const d = await draftLead(lead, mb?.fromName);
    Object.assign(lead, { subject: d.subject, body: d.body, status: "draft", greetingStyle: d.greetingStyle });
    lead.followUp.body = d.followUp;
    await lead.save();
    return res.json({ lead });
  }
  if (action === "optout") {
    const lead = await OutreachLead.findById(id);
    if (!lead) throw bad("Not found");
    await addOptout(lead.email, `marked by ${req.user.email}`);
    await OutreachLead.updateOne({ _id: id }, { $set: { status: "optout", "followUp.status": "cancelled" } });
    return res.json({ ok: true });
  }
  const move = MOVES[action];
  if (!move) throw bad("Unknown action");
  const lead = await OutreachLead.findOneAndUpdate({ _id: id, status: { $in: move.from } }, { $set: move.set }, { new: true }).lean();
  if (!lead) throw bad("That email has already moved on.");
  res.json({ lead });
}));

/**
 * Rewrite every unsent draft in a campaign with the current instructions (in the background,
 * three at a time). GET shows progress.
 */
let rewrite = { running: false, done: 0, failed: 0, total: 0, campaign: "" };
router.get("/redraft-all", wrap(async (_req, res) => res.json(rewrite)));
/** Rewrite these drafts in the background, three at a time (fromName: who the email is written as). */
async function startRewrite(ids, campaign, fromName) {
  rewrite = { running: true, done: 0, failed: 0, total: ids.length, campaign: String(campaign || "") };
  const queue = [...ids];
  const mb = { fromName };
  const worker = async () => {
    while (queue.length) {
      const id = queue.shift();
      try {
        const lead = await OutreachLead.findOne({ _id: id, status: "draft" });
        if (lead?.research) {
          const d = await draftLead(lead, mb?.fromName);
          Object.assign(lead, { subject: d.subject, body: d.body, greetingStyle: d.greetingStyle });
          lead.followUp.body = d.followUp;
          await lead.save();
        }
        rewrite.done++;
      } catch (err) {
        rewrite.failed++;
        console.error("[outreach] rewrite failed:", String(err.message || err));
      }
    }
  };
  Promise.all([worker(), worker(), worker()]).finally(() => (rewrite.running = false));
}

router.post("/redraft-all", wrap(async (req, res) => {
  if (rewrite.running) throw bad(`Already rewriting (${rewrite.done + rewrite.failed} of ${rewrite.total}).`);
  const leads = await OutreachLead.find({ status: "draft", subject: { $ne: "" }, research: { $ne: null }, ...byCampaign(req.body?.campaign) }).select("_id").lean();
  if (!leads.length) throw bad("No drafts to rewrite.");
  const mb = await OutreachMailbox.findOne({ active: true }).select("fromName").lean();
  startRewrite(leads.map((l) => l._id), req.body?.campaign, mb?.fromName);
  res.json(rewrite);
}));

/** Resend already-sent emails from one mailbox (e.g. a new one on solosaas.co). */
const campaignArg = (v) => byCampaign(v).campaign;
router.get("/resend-preview", wrap(async (req, res) => {
  if (!isId(req.query.mailbox)) throw bad("Pick a mailbox.");
  const c = campaignArg(req.query.campaign);
  const ids = await resendCandidates({ mailboxId: new mongoose.Types.ObjectId(String(req.query.mailbox)), ...(c !== undefined ? { campaign: c } : {}) });
  res.json({ count: ids.length });
}));
router.post("/resend", wrap(async (req, res) => {
  const { mailbox, campaign, rewrite: doRewrite = true } = req.body || {};
  if (!isId(mailbox)) throw bad("Pick a mailbox.");
  const mb = await OutreachMailbox.findById(mailbox).lean();
  if (!mb) throw bad("Mailbox not found.");
  if (doRewrite && rewrite.running) throw bad("A rewrite is already running. Try again in a few minutes.");
  const c = campaignArg(campaign);
  const r = await queueResend({ mailboxId: mb._id, rewrite: !!doRewrite, ...(c !== undefined ? { campaign: c } : {}) });
  if (!r.moved) throw bad("Nothing to resend: no sent emails without a reply, bounce or opt-out.");
  if (doRewrite) startRewrite(r.ids, campaign, mb.fromName);
  res.json({ moved: r.moved, rewrite: !!doRewrite, from: mb.email });
}));

router.post("/approve-all", wrap(async (req, res) => {
  const r = await OutreachLead.updateMany({ status: "draft", subject: { $ne: "" }, ...byCampaign(req.body?.campaign) }, { $set: { status: "approved" } });
  res.json({ approved: r.modifiedCount });
}));

/** Preview what a send would do, without scheduling. */
router.get("/send-preview", wrap(async (req, res) => {
  const mailboxes = await OutreachMailbox.find({ active: true }).lean();
  const approvedList = await OutreachLead.find({ status: "approved", ...byCampaign(req.query.campaign) }).select("pinMailbox").lean();
  const approved = approvedList.length;
  // Resends tied to one mailbox, by mailbox id; the rest can go from any.
  const pinned = {};
  for (const l of approvedList) if (l.pinMailbox) pinned[String(l.pinMailbox)] = (pinned[String(l.pinMailbox)] || 0) + 1;
  const free = approvedList.filter((l) => !l.pinMailbox).length;
  const rooms = [];
  for (const mb of mailboxes) {
    const scheduled = await OutreachLead.countDocuments({ mailbox: mb._id, status: { $in: ["scheduled", "sending"] } });
    rooms.push({ _id: String(mb._id), email: mb.email, cap: capFor(mb), room: Math.max(0, capFor(mb) - (await sentLast24h(mb._id)) - scheduled), pinned: pinned[String(mb._id)] || 0 });
  }
  res.json({ approved, free, mailboxes: rooms });
}));

router.post("/send", wrap(async (req, res) => {
  const { spreadHours, maxPerMailbox, campaign, mailboxes } = req.body || {};
  if (!(Number(spreadHours) > 0)) throw bad("Pick how long to spread the emails over.");
  const mailboxIds = Array.isArray(mailboxes) ? mailboxes.filter(isId) : null;
  if (Array.isArray(mailboxes) && !mailboxIds.length) throw bad("Pick at least one mailbox.");
  res.json(await scheduleApproved({ spreadHours, maxPerMailbox, campaign: byCampaign(campaign).campaign, mailboxIds }));
}));

router.post("/unschedule-all", wrap(async (req, res) => {
  const r = await OutreachLead.updateMany({ status: "scheduled", ...byCampaign(req.body?.campaign) }, { $set: { status: "approved", mailbox: null, scheduledAt: null } });
  res.json({ moved: r.modifiedCount });
}));

/* ───────────── Sent log + stats ───────────── */

function rangeOf(q) {
  const to = q.to ? new Date(`${q.to}T23:59:59.999Z`) : new Date();
  const days = { "7d": 7, "28d": 28, "90d": 90 }[q.range] || 0;
  const from = q.from ? new Date(`${q.from}T00:00:00Z`) : new Date(Date.UTC(to.getUTCFullYear(),to.getUTCMonth(),to.getUTCDate()) - ((days || 7) - 1) * DAY);
  if (!(from < to)) throw bad("The start date must be before the end date.");
  return { from, to };
}

router.get("/sent", wrap(async (req, res) => {
  const { from, to } = rangeOf(req.query);
  const q = { sentAt: { $gte: from, $lte: to }, ...byCampaign(req.query.campaign) };
  if (req.query.status && req.query.status !== "all") q.status = req.query.status;
  if (isId(req.query.mailbox)) q.mailbox = req.query.mailbox;
  const s = String(req.query.q || "").trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (s) q.$or = [{ email: { $regex: s } }, { domain: { $regex: s } }, { subject: { $regex: s, $options: "i" } }];
  const page = Math.max(0, Number(req.query.page) || 0);
  const [rows, total] = await Promise.all([OutreachLead.find(q).sort({ sentAt: -1 }).skip(page * 50).limit(50).populate("campaign", "name source").lean(), OutreachLead.countDocuments(q)]);
  res.json({ rows, total, page, pageSize: 50 });
}));

router.get("/stats", wrap(async (req, res) => {
  const { from, to } = rangeOf(req.query);
  const inRange = { $gte: from, $lte: to };
  const camp = byCampaign(req.query.campaign);
  const [leads, followUps, mailboxes, pipeline, optouts, campaigns] = await Promise.all([
    OutreachLead.find({ sentAt: inRange, ...camp }).select("status sentAt mailbox campaign reply.kind").lean(),
    OutreachLead.find({ "followUp.sentAt": inRange, ...camp }).select("followUp.sentAt mailbox").lean(),
    OutreachMailbox.find().lean(),
    OutreachLead.aggregate([{ $match: camp }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    OutreachOptout.countDocuments({ createdAt: inRange }),
    OutreachCampaign.find().select("name source").lean(),
  ]);
  const count = (fn) => leads.filter(fn).length;
  const sent = leads.length;
  const replied = count((l) => l.status === "replied");
  const bounced = count((l) => l.status === "bounced");
  const optedOut = count((l) => l.status === "optout");

  // Emails per day (first emails + follow-ups), filling empty days.
  const days = [];
  for (let d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())); d <= to; d = new Date(d.getTime() + DAY)) days.push(d.toISOString().slice(0, 10));
  const perDay = Object.fromEntries(days.map((d) => [d, 0]));
  for (const l of leads) perDay[l.sentAt.toISOString().slice(0, 10)] = (perDay[l.sentAt.toISOString().slice(0, 10)] || 0) + 1;
  for (const l of followUps) perDay[l.followUp.sentAt.toISOString().slice(0, 10)] = (perDay[l.followUp.sentAt.toISOString().slice(0, 10)] || 0) + 1;

  const perMailbox = await Promise.all(
    mailboxes.map(async (mb) => {
      const mine = leads.filter((l) => String(l.mailbox) === String(mb._id));
      const n = mine.length;
      const b = mine.filter((l) => l.status === "bounced").length;
      return {
        _id: mb._id,
        email: mb.email,
        active: mb.active,
        pausedReason: mb.pausedReason,
        lastError: mb.lastError,
        sent: n,
        followUps: followUps.filter((l) => String(l.mailbox) === String(mb._id)).length,
        replied: mine.filter((l) => l.status === "replied").length,
        bounced: b,
        optedOut: mine.filter((l) => l.status === "optout").length,
        bounceRate: n ? b / n : 0,
        cap: capFor(mb),
        sent24: await sentLast24h(mb._id),
      };
    })
  );
  // Sources compared: emails sent in these dates, grouped by campaign.
  const groups = new Map();
  for (const l of leads) {
    const k = String(l.campaign || "none");
    const g = groups.get(k) || { sent: 0, replied: 0, bounced: 0, optedOut: 0 };
    g.sent++;
    if (l.status === "replied") g.replied++;
    if (l.status === "bounced") g.bounced++;
    if (l.status === "optout") g.optedOut++;
    groups.set(k, g);
  }
  const perCampaign = [...groups.entries()]
    .map(([k, g]) => {
      const c = campaigns.find((x) => String(x._id) === k);
      return { _id: k, name: c?.name || "No campaign", source: c?.source || "", ...g, replyRate: g.sent ? g.replied / g.sent : 0, bounceRate: g.sent ? g.bounced / g.sent : 0 };
    })
    .sort((a, b) => b.sent - a.sent);
  res.json({
    perCampaign,
    range: { from, to },
    totals: {
      sent,
      followUps: followUps.length,
      replied,
      bounced,
      optedOut,
      optoutsAdded: optouts,
      replyRate: sent ? replied / sent : 0,
      bounceRate: sent ? bounced / sent : 0,
    },
    perDay: days.map((d) => ({ day: d, n: perDay[d] || 0 })),
    perMailbox,
    pipeline: Object.fromEntries(pipeline.map((p) => [p._id, p.n])),
  });
}));

/* ───────────── Opt-outs ───────────── */

router.get("/optouts", wrap(async (req, res) => res.json(await OutreachOptout.find().sort({ createdAt: -1 }).limit(500).lean())));
router.post("/optouts", wrap(async (req, res) => {
  const v = String(req.body?.value || "").trim().toLowerCase();
  if (!v) throw bad("Enter an email or a domain.");
  if (v.includes("@")) await addOptout(v, `added by ${req.user.email}`);
  else await OutreachOptout.updateOne({ domain: v, email: "" }, { $setOnInsert: { domain: v, email: "", reason: `added by ${req.user.email}` } }, { upsert: true });
  res.json({ ok: true });
}));
router.delete("/optouts/:id", wrap(async (req, res) => {
  const entry = isId(req.params.id) && (await OutreachOptout.findById(req.params.id).lean());
  if (entry?.reason === "bounced") throw bad("This address bounced, so it stays on the list.");
  if (entry) await OutreachOptout.deleteOne({ _id: entry._id, reason: { $ne: "bounced" } });
  res.json({ ok: true });
}));

export default router;
