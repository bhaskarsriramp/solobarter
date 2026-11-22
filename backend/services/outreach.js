/**
 * Founder outreach: research a site, draft an email, send it from one of our mailboxes at a
 * random time inside the window the admin picks, then read replies and bounces.
 *
 * Emails are plain text with no tracking pixel and no rewritten links. Reading replies is done
 * by logging in to the mailbox over IMAP, so it changes nothing in what recipients receive.
 */
import dns from "dns/promises";
import nodemailer from "nodemailer";
import { OutreachLead, OutreachMailbox, OutreachOptout, outreachSettings } from "../models/Outreach.js";
import Startup from "../models/Startup.js";
import User from "../models/User.js";
import { encryptCode, decryptCode } from "./crypto.js";
import { askJSON, readSite } from "./siteReader.js";

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i;

export const PRESETS = {
  zoho_in: { label: "Zoho (India, .in)", smtpHost: "smtp.zoho.in", smtpPort: 465, imapHost: "imap.zoho.in", imapPort: 993 },
  zoho_com: { label: "Zoho (.com)", smtpHost: "smtp.zoho.com", smtpPort: 465, imapHost: "imap.zoho.com", imapPort: 993 },
  google: { label: "Google Workspace / Gmail", smtpHost: "smtp.gmail.com", smtpPort: 465, imapHost: "imap.gmail.com", imapPort: 993 },
  outlook: { label: "Microsoft 365 / Outlook", smtpHost: "smtp.office365.com", smtpPort: 587, imapHost: "outlook.office365.com", imapPort: 993 },
};

/* ───────────── Helpers ───────────── */

export function domainOf(input) {
  try {
    const u = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}
const firstName = (full) => String(full || "").trim().split(/\s+/)[0] || "";

/**
 * Automatic cap for a mailbox by age: grows slowly while the domain builds a sending history.
 * The admin can replace it with a fixed number per mailbox.
 */
export function warmupCap(startedAt) {
  const days = Math.max(0, (Date.now() - new Date(startedAt || Date.now())) / DAY);
  if (days < 7) return 8;
  if (days < 14) return 12;
  if (days < 21) return 16;
  if (days < 28) return 22;
  return 30;
}
export const capFor = (mb) => (mb.dailyCap > 0 ? mb.dailyCap : warmupCap(mb.startedAt));

/** Emails (first emails + follow-ups) a mailbox sent in the last 24 hours. */
export async function sentLast24h(mailboxId) {
  const since = new Date(Date.now() - DAY);
  const [first, follow] = await Promise.all([
    OutreachLead.countDocuments({ mailbox: mailboxId, sentAt: { $gte: since } }),
    OutreachLead.countDocuments({ mailbox: mailboxId, "followUp.sentAt": { $gte: since } }),
  ]);
  return first + follow;
}

const secret = (mb) => decryptCode(mb.pass || {});
export const sealPassword = (p) => encryptCode(String(p || "").replace(/\s+/g, ""));

function transportFor(mb) {
  return nodemailer.createTransport({
    host: mb.smtpHost,
    port: mb.smtpPort,
    secure: Number(mb.smtpPort) === 465,
    auth: { user: mb.email, pass: secret(mb) },
    connectionTimeout: 20_000,
  });
}

async function imapClient(mb) {
  let ImapFlow;
  try {
    ({ ImapFlow } = await import("imapflow"));
  } catch {
    return null; // package not installed: reply reading is off, sending still works
  }
  return new ImapFlow({ host: mb.imapHost, port: mb.imapPort, secure: true, auth: { user: mb.email, pass: secret(mb) }, logger: false, socketTimeout: 60_000 });
}

/** Log in over SMTP (and IMAP when set). Returns { smtp, imap } with true or an error message. */
export async function testMailbox(mb) {
  const out = { smtp: true, imap: mb.imapHost ? true : "No IMAP server set" };
  try {
    await transportFor(mb).verify();
  } catch (err) {
    out.smtp = err.message;
  }
  if (mb.imapHost) {
    try {
      const c = await imapClient(mb);
      if (!c) out.imap = "Reply reading isn't installed on the server";
      else {
        await c.connect();
        await c.logout();
      }
    } catch (err) {
      out.imap = err.responseText || err.message;
    }
  }
  return out;
}

async function hasMailServer(domain) {
  try {
    const mx = await dns.resolveMx(domain);
    return mx.length > 0;
  } catch (err) {
    // ENODATA/ENOTFOUND = no MX. Anything else (timeouts) we don't hold against the address.
    return !["ENODATA", "ENOTFOUND"].includes(err.code);
  }
}

export async function isOptedOut(email) {
  const domain = email.split("@")[1] || "";
  return !!(await OutreachOptout.exists({ $or: [{ email }, { domain, email: "" }] }));
}

export async function addOptout(email, reason) {
  const e = String(email || "").toLowerCase();
  if (!e) return;
  await OutreachOptout.updateOne({ email: e }, { $setOnInsert: { email: e, domain: e.split("@")[1] || "", reason } }, { upsert: true });
}

/* ───────────── Import ───────────── */

/**
 * Rows of "website, email" (comma, tab or space separated, one per line).
 * Skips: bad rows, opted out, already contacted (same email or same company), already on SoloSaaS,
 * and domains with no mail server (would bounce).
 */
export async function importLeads(text, addedBy) {
  const rows = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 500);
  const result = { added: 0, skipped: [] };
  const seen = new Set();
  for (const line of rows) {
    const parts = line.split(/[\s,;\t]+/).filter(Boolean);
    const email = (parts.find((p) => EMAIL_RE.test(p)) || "").toLowerCase();
    const site = parts.find((p) => p !== email && !p.includes("@")) || (email ? email.split("@")[1] : "");
    const domain = domainOf(site);
    const skip = (why) => result.skipped.push({ line, why });
    if (!email || !domain) {
      skip("Needs a website and an email");
      continue;
    }
    if (seen.has(domain) || seen.has(email)) {
      skip("Listed twice");
      continue;
    }
    seen.add(domain);
    seen.add(email);
    if (await isOptedOut(email)) {
      skip("Opted out");
      continue;
    }
    if (await OutreachLead.exists({ $or: [{ email }, { domain }] })) {
      skip("Already contacted or in the queue");
      continue;
    }
    if ((await Startup.exists({ domain })) || (await User.exists({ email }))) {
      skip("Already on SoloSaaS");
      continue;
    }
    if (!(await hasMailServer(email.split("@")[1]))) {
      skip("That email's domain can't receive mail");
      continue;
    }
    await OutreachLead.create({ website: /^https?:\/\//i.test(site) ? site : `https://${domain}`, domain, email, addedBy });
    result.added++;
  }
  return result;
}

/* ───────────── Research + draft ───────────── */

function draftPrompt(lead, settings, senderName) {
  const r = lead.research || {};
  const local = lead.email.split("@")[0];
  return `${settings.guidance}

Follow-up instructions:
${settings.followUpGuidance}

Write as ${senderName || "the founder of SoloSaaS"}. Do not add a signature, sign-off name, unsubscribe line or address: those are added later.
If the recipient's first name is obvious from their email address ("${local}"), greet them by it; otherwise start with "Hi there" or no greeting.

Research about their product (only use what is here):
${JSON.stringify(
  {
    name: r.name,
    website: lead.website,
    tagline: r.tagline,
    description: r.description,
    problem: r.problem,
    audience: r.audience,
    features: r.features,
    plans: r.plans,
  },
  null,
  1
)}

Return JSON only: {"subject": string, "body": string, "followUp": string}. Use \\n for line breaks.`;
}

export async function draftLead(lead, mailboxName = "") {
  const settings = await outreachSettings();
  const out = await askJSON(draftPrompt(lead, settings, mailboxName), "outreach-draft");
  if (!out?.subject || !out?.body) throw new Error("Couldn't write a draft. Try again.");
  return {
    subject: String(out.subject).trim().slice(0, 120),
    body: String(out.body).trim().slice(0, 3000),
    followUp: String(out.followUp || "").trim().slice(0, 1500),
  };
}

async function researchOne(lead) {
  try {
    const site = await readSite(lead.domain);
    lead.research = {
      name: site.name,
      tagline: site.tagline,
      description: site.description,
      problem: site.problem,
      audience: site.audience,
      features: (site.features || []).slice(0, 5),
      plans: (site.plans || []).map((p) => ({ name: p.name, monthlyPrice: p.monthlyPrice, currency: p.currency })).slice(0, 5),
      logoUrl: site.logoUrl || "",
    };
    const sender = await OutreachMailbox.findOne({ active: true }).select("fromName").lean();
    const d = await draftLead(lead, sender?.fromName);
    lead.subject = d.subject;
    lead.body = d.body;
    lead.followUp.body = d.followUp;
    lead.status = "draft";
    lead.error = "";
  } catch (err) {
    lead.status = "research_failed";
    lead.error = String(err.message || err).slice(0, 300);
  }
  await lead.save();
}

/** Worker: research and draft a few new leads at a time. */
export async function processNewLeads(limit = 3) {
  const stale = new Date(Date.now() - 15 * 60e3);
  await OutreachLead.updateMany({ status: "researching", updatedAt: { $lt: stale } }, { $set: { status: "new" } });
  for (let i = 0; i < limit; i++) {
    const lead = await OutreachLead.findOneAndUpdate({ status: "new" }, { $set: { status: "researching" } }, { sort: { createdAt: 1 }, new: true });
    if (!lead) break;
    await researchOne(lead);
  }
}

/* ───────────── Scheduling ───────────── */

/**
 * Times for `n` emails across [start, start + windowMs]: the window is cut into n equal slots and
 * each email lands at a random point in its slot, so gaps are uneven but never bunched.
 */
export function randomTimes(n, windowMs, start = Date.now() + 60e3) {
  const slot = windowMs / Math.max(1, n);
  const out = [];
  for (let i = 0; i < n; i++) out.push(new Date(start + i * slot + slot * (0.1 + Math.random() * 0.8)));
  return out;
}

/**
 * Schedule approved emails. Each mailbox takes at most `maxPerMailbox` in this window and never goes
 * past its 24-hour cap (counting what it already sent and has scheduled). The rest stay approved.
 */
export async function scheduleApproved({ spreadHours, maxPerMailbox, leadIds = null }) {
  const windowMs = Math.max(0.25, Math.min(72, Number(spreadHours) || 1)) * HOUR;
  const mailboxes = await OutreachMailbox.find({ active: true }).lean();
  if (!mailboxes.length) throw new Error("Add a mailbox first.");
  const q = { status: "approved", ...(leadIds?.length ? { _id: { $in: leadIds } } : {}) };
  const leads = await OutreachLead.find(q).sort({ updatedAt: 1 }).lean();

  // How many each mailbox can take now.
  const room = [];
  for (const mb of mailboxes) {
    const scheduled = await OutreachLead.countDocuments({ mailbox: mb._id, status: { $in: ["scheduled", "sending"] } });
    const left = Math.max(0, capFor(mb) - (await sentLast24h(mb._id)) - scheduled);
    const n = Math.min(left, Math.max(0, Number(maxPerMailbox) || left));
    room.push({ mb, n, list: [] });
  }
  // Deal leads out at random across mailboxes that still have room.
  const order = [...leads].sort(() => Math.random() - 0.5);
  for (const lead of order) {
    const open = room.filter((r) => r.list.length < r.n);
    if (!open.length) break;
    open[Math.floor(Math.random() * open.length)].list.push(lead);
  }
  let scheduled = 0;
  for (const r of room) {
    if (!r.list.length) continue;
    // Each mailbox gets its own random start offset so they don't all begin together.
    const times = randomTimes(r.list.length, windowMs, Date.now() + 60e3 + Math.random() * Math.min(10 * 60e3, windowMs / 6));
    for (let i = 0; i < r.list.length; i++) {
      const done = await OutreachLead.updateOne(
        { _id: r.list[i]._id, status: "approved" },
        { $set: { status: "scheduled", mailbox: r.mb._id, fromEmail: r.mb.email, scheduledAt: times[i] } }
      );
      scheduled += done.modifiedCount;
    }
  }
  return { scheduled, waiting: leads.length - scheduled, perMailbox: room.map((r) => ({ email: r.mb.email, scheduled: r.list.length, room: r.n })) };
}

/* ───────────── Sending ───────────── */

function fullBody(body, settings, mb) {
  const name = mb.fromName || "";
  const sig = String(settings.signature || "").replace(/\{name\}/g, name).replace(/\{first\}/g, firstName(name)).trim();
  return [body.trim(), sig, [settings.optoutLine, settings.postalAddress].filter(Boolean).join("\n")].filter(Boolean).join("\n\n");
}

async function deliver(mb, { to, subject, text, inReplyTo }) {
  const info = await transportFor(mb).sendMail({
    from: mb.fromName ? `"${mb.fromName.replace(/"/g, "")}" <${mb.email}>` : mb.email,
    to,
    subject,
    text,
    ...(inReplyTo ? { inReplyTo, references: [inReplyTo] } : {}),
    headers: { "List-Unsubscribe": `<mailto:${mb.email}?subject=unsubscribe>` },
  });
  return info.messageId || "";
}

async function mailboxFailed(mb, err) {
  const msg = String(err.message || err).slice(0, 300);
  const auth = /auth|535|534|invalid login|credentials|password/i.test(msg);
  await OutreachMailbox.updateOne(
    { _id: mb._id },
    { $set: { lastError: msg, lastErrorAt: new Date(), ...(auth ? { active: false, pausedReason: "Sign-in failed. Check the app password." } : {}) } }
  );
  return { msg, auth };
}

/** Testing: send this lead's email exactly as it would go out, to another address. The lead doesn't change. */
export async function sendTestCopy(lead, mb, to) {
  const settings = await outreachSettings();
  await deliver(mb, { to, subject: lead.subject, text: fullBody(lead.body, settings, mb) });
}

/**
 * Send one lead to the founder right now from the given mailbox (skips the spread window).
 * Goes through the normal sender, so opt-outs, follow-up scheduling and errors behave the same.
 */
export async function sendLeadNow(leadId, mailboxId) {
  const mb = await OutreachMailbox.findOne({ _id: mailboxId, active: true }).lean();
  if (!mb) throw Object.assign(new Error("Pick an active mailbox."), { status: 400 });
  const due = new Date(Date.now() - 1000);
  const r = await OutreachLead.updateOne(
    { _id: leadId, status: { $in: ["draft", "approved", "scheduled"] }, subject: { $ne: "" } },
    { $set: { status: "scheduled", mailbox: mb._id, fromEmail: mb.email, scheduledAt: due } }
  );
  if (!r.matchedCount) throw Object.assign(new Error("This email can't be sent now."), { status: 400 });
  await sendDue();
  return OutreachLead.findById(leadId).lean();
}

/** Worker: send first emails and follow-ups that are due. */
export async function sendDue() {
  const settings = await outreachSettings();
  const now = new Date();
  // First emails
  for (let i = 0; i < 20; i++) {
    const lead = await OutreachLead.findOneAndUpdate({ status: "scheduled", scheduledAt: { $lte: now } }, { $set: { status: "sending" } }, { sort: { scheduledAt: 1 }, new: true });
    if (!lead) break;
    const mb = await OutreachMailbox.findById(lead.mailbox).lean();
    if (!mb || !mb.active) {
      await OutreachLead.updateOne({ _id: lead._id }, { $set: { status: "approved", mailbox: null, scheduledAt: null, error: "Mailbox was paused; back in Approved." } });
      continue;
    }
    if (await isOptedOut(lead.email)) {
      await OutreachLead.updateOne({ _id: lead._id }, { $set: { status: "optout" } });
      continue;
    }
    try {
      const messageId = await deliver(mb, { to: lead.email, subject: lead.subject, text: fullBody(lead.body, settings, mb) });
      const follow = settings.followUpEnabled && lead.followUp?.enabled && lead.followUp?.body;
      await OutreachLead.updateOne(
        { _id: lead._id },
        {
          $set: {
            status: "sent",
            sentAt: new Date(),
            messageId,
            error: "",
            "followUp.status": follow ? "pending" : "none",
            "followUp.dueAt": follow ? new Date(Date.now() + (settings.followUpDays || 4) * DAY + Math.random() * 5 * HOUR) : null,
          },
        }
      );
    } catch (err) {
      const { msg, auth } = await mailboxFailed(mb, err);
      const tries = (lead.tries || 0) + 1;
      // Mailbox problem: put it back for another mailbox. Recipient rejected: mark failed.
      await OutreachLead.updateOne(
        { _id: lead._id },
        auth || tries < 2
          ? { $set: { status: "approved", mailbox: null, scheduledAt: null, error: msg, tries } }
          : { $set: { status: "failed", error: msg, tries } }
      );
    }
  }
  // Follow-ups (same mailbox, same thread), within the mailbox's 24-hour cap.
  for (let i = 0; i < 20; i++) {
    const lead = await OutreachLead.findOneAndUpdate(
      { status: "sent", "followUp.status": "pending", "followUp.dueAt": { $lte: now } },
      { $set: { "followUp.status": "sending" } },
      { sort: { "followUp.dueAt": 1 }, new: true }
    );
    if (!lead) break;
    const mb = await OutreachMailbox.findById(lead.mailbox).lean();
    const later = (h) => OutreachLead.updateOne({ _id: lead._id }, { $set: { "followUp.status": "pending", "followUp.dueAt": new Date(Date.now() + h * HOUR) } });
    if (!mb || !mb.active || (await sentLast24h(mb._id)) >= capFor(mb)) {
      await later(1 + Math.random() * 3);
      continue;
    }
    if (await isOptedOut(lead.email)) {
      await OutreachLead.updateOne({ _id: lead._id }, { $set: { "followUp.status": "cancelled", status: "optout" } });
      continue;
    }
    try {
      const subject = /^re:/i.test(lead.subject) ? lead.subject : `Re: ${lead.subject}`;
      const messageId = await deliver(mb, { to: lead.email, subject, text: fullBody(lead.followUp.body, settings, mb), inReplyTo: lead.messageId });
      await OutreachLead.updateOne({ _id: lead._id }, { $set: { "followUp.status": "sent", "followUp.sentAt": new Date(), "followUp.messageId": messageId } });
    } catch (err) {
      await mailboxFailed(mb, err);
      await later(2);
    }
  }
}

/* ───────────── Replies and bounces ───────────── */

const OPTOUT_RE = /\b(unsubscribe|remove me|take me off|not interested|no thanks|no thank you|stop emailing|don'?t email|do not (email|contact)|please stop)\b|^\s*(no|stop)\s*[.!]?\s*$/im;
const AUTO_RE = /out of (the )?office|automatic reply|auto.?reply|autoreply|on (annual )?leave|away from (my|the) (desk|office)|vacation/i;
const BOUNCE_FROM_RE = /mailer-daemon|postmaster|mail delivery (subsystem|system)/i;

function cleanSnippet(text) {
  const lines = String(text || "").split(/\r?\n/);
  const cut = lines.findIndex((l) => /^\s*>/.test(l) || /^On .+wrote:\s*$/.test(l) || /^-{2,}\s*Original Message/i.test(l));
  return (cut > 0 ? lines.slice(0, cut) : lines).join(" ").replace(/\s+/g, " ").trim().slice(0, 400);
}

export async function handleMessage(mb, parsed) {
  const from = (parsed.from?.value?.[0]?.address || "").toLowerCase();
  const subject = parsed.subject || "";
  const text = parsed.text || "";
  const refs = [parsed.inReplyTo, ...(Array.isArray(parsed.references) ? parsed.references : [parsed.references])].filter(Boolean);
  const isBounce = BOUNCE_FROM_RE.test(from) || BOUNCE_FROM_RE.test(parsed.from?.text || "") || /undeliverable|delivery status notification|returned mail|failure notice/i.test(subject);

  let lead = null;
  if (refs.length) lead = await OutreachLead.findOne({ $or: [{ messageId: { $in: refs } }, { "followUp.messageId": { $in: refs } }] });
  if (!lead && isBounce) {
    // Bounce bodies quote the original message-id or the address that failed.
    const ids = text.match(/<[^<>\s]+@[^<>\s]+>/g) || [];
    if (ids.length) lead = await OutreachLead.findOne({ $or: [{ messageId: { $in: ids } }, { "followUp.messageId": { $in: ids } }] });
    if (!lead) {
      const addrs = [...new Set((text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []).map((a) => a.toLowerCase()))];
      lead = await OutreachLead.findOne({ email: { $in: addrs }, mailbox: mb._id, status: { $in: ["sent"] } });
    }
  }
  if (!lead && from && !isBounce) lead = await OutreachLead.findOne({ email: from, mailbox: mb._id, status: { $in: ["sent", "replied"] } });
  if (!lead) return;

  const at = parsed.date || new Date();
  const snippet = cleanSnippet(text);
  const auto = !isBounce && (AUTO_RE.test(subject) || /auto-replied|auto-generated/i.test(String(parsed.headers?.get?.("auto-submitted") || "")));
  const kind = isBounce ? "bounce" : auto ? "auto" : OPTOUT_RE.test(snippet) || /unsubscribe/i.test(subject) ? "optout" : "reply";
  const set = { reply: { kind, at, from: from || lead.email, subject: subject.slice(0, 200), snippet } };
  if (kind === "bounce") {
    Object.assign(set, { status: "bounced", "followUp.status": "cancelled" });
    await addOptout(lead.email, "bounced");
  } else if (kind === "optout") {
    Object.assign(set, { status: "optout", "followUp.status": "cancelled" });
    await addOptout(lead.email, "asked to stop");
  } else if (kind === "reply") {
    Object.assign(set, { status: "replied", "followUp.status": lead.followUp?.status === "sent" ? "sent" : "cancelled" });
  }
  // Out-of-office: note it, keep the follow-up.
  await OutreachLead.updateOne({ _id: lead._id }, { $set: set });
}

/** Worker: read new messages in each mailbox's inbox. */
export async function checkReplies() {
  let simpleParser;
  try {
    ({ simpleParser } = await import("mailparser"));
  } catch {
    return;
  }
  const mailboxes = await OutreachMailbox.find({ imapHost: { $ne: "" }, "pass.codeEnc": { $exists: true } }).lean();
  for (const mb of mailboxes) {
    const client = await imapClient(mb);
    if (!client) return;
    let lastUid = mb.imapLastUid || 0;
    try {
      await client.connect();
      const lock = await client.getMailboxLock("INBOX");
      try {
        const range = lastUid ? `${lastUid + 1}:*` : { since: new Date(new Date(mb.createdAt).getTime() - DAY) };
        let n = 0;
        for await (const msg of client.fetch(range, { uid: true, source: { maxLength: 200_000 } }, { uid: !!lastUid })) {
          if (msg.uid <= lastUid) continue;
          lastUid = Math.max(lastUid, msg.uid);
          if (++n > 200) break;
          try {
            await handleMessage(mb, await simpleParser(msg.source));
          } catch (err) {
            console.error("[outreach] parse failed:", err.message);
          }
        }
      } finally {
        lock.release();
      }
      await client.logout();
      await OutreachMailbox.updateOne({ _id: mb._id }, { $set: { imapLastUid: lastUid, imapCheckedAt: new Date() } });
    } catch (err) {
      await OutreachMailbox.updateOne({ _id: mb._id }, { $set: { lastError: `Reading replies: ${String(err.responseText || err.message).slice(0, 250)}`, lastErrorAt: new Date() } });
      try {
        await client.logout();
      } catch {}
    }
  }
  await autoPause();
}

/** Pause a mailbox whose recent bounce rate is high, before it hurts the domain. */
async function autoPause() {
  const mailboxes = await OutreachMailbox.find({ active: true }).select("_id email").lean();
  for (const mb of mailboxes) {
    const recent = await OutreachLead.find({ mailbox: mb._id, sentAt: { $ne: null } }).sort({ sentAt: -1 }).limit(50).select("status").lean();
    if (recent.length < 20) continue;
    const bounced = recent.filter((l) => l.status === "bounced").length;
    if (bounced / recent.length > 0.05) {
      await OutreachMailbox.updateOne(
        { _id: mb._id },
        { $set: { active: false, pausedReason: `Paused automatically: ${bounced} of the last ${recent.length} emails bounced. Clean the list before resuming.` } }
      );
      await OutreachLead.updateMany({ mailbox: mb._id, status: "scheduled" }, { $set: { status: "approved", mailbox: null, scheduledAt: null } });
    }
  }
}
