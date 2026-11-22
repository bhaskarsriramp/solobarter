/**
 * The admin panel's data and controls (/api/admin/...). Admin only, checked on every request
 * against the database (requireAuth loads the user; requireAdmin checks the role).
 *
 * Read side: overview (KPIs, trends, funnel), users (list, detail, timeline), payments, scans,
 * emails, and a platform-wide activity feed. The timeline is put together from every record
 * that mentions the founder (account, sign-ins, seats, claims both ways, payments, credits,
 * emails, visits, admin actions), so it also covers what happened before events were logged.
 *
 * Write side: account and startup controls (services/accounts.js) and forcing a claim to
 * settle or refund.
 */
import express from "express";
import mongoose from "mongoose";
import { requireAuth } from "./auth.js";
import User from "../models/User.js";
import Startup from "../models/Startup.js";
import Seat from "../models/Seat.js";
import Claim from "../models/Claim.js";
import CreditTxn from "../models/CreditTxn.js";
import WalletTxn from "../models/WalletTxn.js";
import Payment from "../models/Payment.js";
import Scan from "../models/Scan.js";
import MailLog from "../models/MailLog.js";
import Want from "../models/Want.js";
import UserEvent from "../models/UserEvent.js";
import UserVisit from "../models/UserVisit.js";
import { creditBalances, creditBalance } from "../services/credits.js";
import { getWalletBalance } from "../services/fees.js";
import { settleClaim, refundClaim, refundLapse, dismissLapse, termEndsAt, unusedMonths, lapseRefundCents, claimBlock, holdClaims } from "../services/claims.js";
import { banAccount, unbanAccount, signOutEverywhere, setStartupStatus, setLifetime, deleteAccount, openClaimsFor } from "../services/accounts.js";
import { addCredit } from "../services/credits.js";
import { logEvent } from "../models/UserEvent.js";

const router = express.Router();

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Admin access required" });
  next();
}
router.use(requireAuth, requireAdmin);

const DAY = 86400000;
const ONLINE_MS = 5 * 60 * 1000;
const isId = (v) => mongoose.isValidObjectId(String(v || ""));
const oid = (v) => new mongoose.Types.ObjectId(String(v));
const RANGES = { "7d": 7, "30d": 30, "90d": 90 };

/* ───────────── Overview ───────────── */

async function countIn(Model, field, from, to, extra = {}) {
  return Model.countDocuments({ ...extra, [field]: { $gte: from, $lt: to } });
}

async function series(Model, field, from, days, { match = {}, sum = null } = {}) {
  const rows = await Model.aggregate([
    { $match: { ...match, [field]: { $gte: from } } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: `$${field}` } }, n: sum ? { $sum: `$${sum}` } : { $sum: 1 } } },
  ]);
  const by = new Map(rows.map((r) => [r._id, r.n]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(from.getTime() + i * DAY).toISOString().slice(0, 10);
    return { day: d, n: by.get(d) || 0 };
  });
}

router.get("/overview", async (req, res) => {
  try {
    const days = RANGES[req.query.range] || 30;
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const from = new Date(today.getTime() - (days - 1) * DAY);
    const prevFrom = new Date(from.getTime() - days * DAY);
    const end = new Date(today.getTime() + DAY);

    const pair = async (fn) => ({ cur: await fn(from, end), prev: await fn(prevFrom, from) });
    const revenue = async (a, b) => {
      const [r] = await Payment.aggregate([{ $match: { status: "success", paidAt: { $gte: a, $lt: b } } }, { $group: { _id: null, usd: { $sum: "$usdCents" } } }]);
      return r?.usd || 0;
    };
    const activeUsers = async (a, b) => (await UserVisit.distinct("user", { startedAt: { $gte: a, $lt: b } })).length;

    const [accounts, verified, seats, claims, rev, lifetime, scans, active] = await Promise.all([
      pair((a, b) => countIn(User, "createdAt", a, b)),
      pair((a, b) => countIn(User, "workEmailVerifiedAt", a, b)),
      pair((a, b) => countIn(Seat, "createdAt", a, b)),
      pair((a, b) => countIn(Claim, "createdAt", a, b)),
      pair(revenue),
      pair((a, b) => countIn(Payment, "paidAt", a, b, { kind: "lifetime", status: "success" })),
      pair((a, b) => countIn(Scan, "createdAt", a, b)),
      pair(activeUsers),
    ]);

    const [sAccounts, sClaims, sScans, sRevenue, sSeats] = await Promise.all([
      series(User, "createdAt", from, days),
      series(Claim, "createdAt", from, days),
      series(Scan, "createdAt", from, days),
      series(Payment, "paidAt", from, days, { match: { status: "success" }, sum: "usdCents" }),
      series(Seat, "createdAt", from, days),
    ]);

    // Funnel, all time: from a website check to a paying founder.
    const [scannedDomains, allAccounts, allVerified, listed, approved, claimed, paid] = await Promise.all([
      Scan.distinct("domain").then((d) => d.length),
      User.countDocuments({ role: { $ne: "admin" } }),
      User.countDocuments({ role: { $ne: "admin" }, workEmailVerifiedAt: { $ne: null } }),
      Seat.distinct("startupId").then((d) => d.length),
      Seat.distinct("startupId", { status: { $in: ["approved", "claimed"] } }).then((d) => d.length),
      Claim.distinct("claimer").then((d) => d.length),
      Payment.distinct("startupId", { status: "success" }).then((d) => d.length),
    ]);

    const [online, inReview, disputed, revenueByCurrency, totals, countries, devices, browsers, visits] = await Promise.all([
      User.countDocuments({ lastActiveAt: { $gte: new Date(Date.now() - ONLINE_MS) } }),
      Seat.countDocuments({ status: "pending" }),
      Claim.countDocuments({ state: "disputed" }),
      Payment.aggregate([{ $match: { status: "success" } }, { $group: { _id: "$currency", amount: { $sum: "$amount" }, n: { $sum: 1 } } }]),
      Promise.all([User.countDocuments(), Startup.countDocuments({ status: { $ne: "deleted" } }), Seat.countDocuments({ status: "approved" }), Claim.countDocuments()]),
      User.aggregate([{ $match: { "client.country": { $nin: ["", null] } } }, { $group: { _id: "$client.country", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 8 }]),
      User.aggregate([{ $match: { "client.device": { $nin: ["", null] } } }, { $group: { _id: "$client.device", n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
      User.aggregate([{ $match: { "client.browser": { $nin: ["", null] } } }, { $group: { _id: "$client.browser", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 6 }]),
      UserVisit.find({ startedAt: { $gte: from } }).select("pages activeSeconds").limit(20000).lean(),
    ]);

    // Where time goes, by screen.
    const pageTime = {};
    let visitSeconds = 0;
    for (const v of visits) {
      visitSeconds += v.activeSeconds || 0;
      for (const [k, x] of Object.entries(v.pages || {})) pageTime[k] = (pageTime[k] || 0) + (x?.s || 0);
    }

    return res.json({
      range: { days, from, to: end },
      kpis: { accounts, verified, seats, claims, revenueUsdCents: rev, lifetime, scans, active },
      series: { accounts: sAccounts, claims: sClaims, scans: sScans, revenueUsdCents: sRevenue, seats: sSeats },
      funnel: [
        { key: "scanned", label: "Websites checked", n: scannedDomains },
        { key: "accounts", label: "Accounts", n: allAccounts },
        { key: "verified", label: "Verified founders", n: allVerified },
        { key: "listed", label: "Offered a seat", n: listed },
        { key: "approved", label: "Seat approved", n: approved },
        { key: "claimed", label: "Made a claim", n: claimed },
        { key: "paid", label: "Paid", n: paid },
      ],
      now: { online, inReview, disputed },
      totals: { users: totals[0], startups: totals[1], liveSeats: totals[2], claims: totals[3] },
      revenueByCurrency: revenueByCurrency.map((r) => ({ currency: r._id, amount: r.amount, n: r.n })),
      audience: {
        countries: countries.map((r) => ({ key: r._id, n: r.n })),
        devices: devices.map((r) => ({ key: r._id, n: r.n })),
        browsers: browsers.map((r) => ({ key: r._id, n: r.n })),
      },
      time: { visits: visits.length, seconds: visitSeconds, pages: Object.entries(pageTime).sort((a, b) => b[1] - a[1]).map(([key, s]) => ({ key, s })) },
    });
  } catch (err) {
    console.error("[admin] overview error:", err);
    return res.status(500).json({ error: "Failed to load the overview" });
  }
});

/* ───────────── Users ───────────── */

const USER_FILTERS = ["all", "online", "verified", "unverified", "no_startup", "lifetime", "paying", "held", "banned", "inactive"];
const USER_SORTS = ["newest", "active", "time", "claims", "credits"];

router.get("/users", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 100);
    const filter = USER_FILTERS.includes(req.query.filter) ? req.query.filter : "all";
    const sort = USER_SORTS.includes(req.query.sort) ? req.query.sort : "newest";
    const page = Math.max(1, Number(req.query.page) || 1);
    const per = 50;

    const users = await User.find({}).select("-passwordHash").sort({ createdAt: -1 }).limit(5000).lean();
    const sIds = users.map((u) => u.startupId).filter(Boolean);
    const [startups, seatRows, made, given, balances, paidRows] = await Promise.all([
      Startup.find({ _id: { $in: sIds } }).select("name domain logoUrl status verified lifetimeAt claimHold").lean(),
      Seat.aggregate([{ $match: { startupId: { $in: sIds } } }, { $group: { _id: { s: "$startupId", st: "$status" }, n: { $sum: 1 } } }]),
      Claim.aggregate([{ $match: { claimer: { $in: sIds } } }, { $group: { _id: "$claimer", n: { $sum: 1 } } }]),
      Claim.aggregate([{ $match: { giver: { $in: sIds } } }, { $group: { _id: "$giver", n: { $sum: 1 } } }]),
      creditBalances(sIds),
      Payment.aggregate([{ $match: { startupId: { $in: sIds }, status: "success" } }, { $group: { _id: "$startupId", usd: { $sum: "$usdCents" }, n: { $sum: 1 } } }]),
    ]);
    const sMap = new Map(startups.map((s) => [String(s._id), s]));
    const seats = new Map();
    for (const r of seatRows) {
      const k = String(r._id.s);
      seats.set(k, { ...(seats.get(k) || {}), [r._id.st]: r.n });
    }
    const m = (rows) => new Map(rows.map((r) => [String(r._id), r]));
    const madeM = m(made), givenM = m(given), paidM = m(paidRows);
    const now = Date.now();

    let rows = users.map((u) => {
      const k = String(u.startupId || "");
      const s = sMap.get(k) || null;
      return {
        _id: u._id,
        email: u.email,
        role: u.role,
        status: u.status,
        verified: !!u.workEmailVerifiedAt,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt || u.lastSignInAt || null,
        online: !!u.lastActiveAt && now - new Date(u.lastActiveAt) < ONLINE_MS,
        signIns: u.signIns || 0,
        visits: u.visitCount || 0,
        activeSeconds: u.activeSeconds || 0,
        client: u.client?.browser ? { browser: u.client.browser, os: u.client.os, device: u.client.device, country: u.client.country } : null,
        startup: s ? { _id: s._id, name: s.name, domain: s.domain, logoUrl: s.logoUrl, status: s.status, lifetime: !!s.lifetimeAt, held: !!s.claimHold?.on } : null,
        seats: seats.get(k) || {},
        claimsMade: madeM.get(k)?.n || 0,
        claimsGiven: givenM.get(k)?.n || 0,
        creditsCents: balances.get(k) || 0,
        paidUsdCents: paidM.get(k)?.usd || 0,
        payments: paidM.get(k)?.n || 0,
      };
    });

    if (q) rows = rows.filter((r) => r.email.includes(q) || r.startup?.name?.toLowerCase().includes(q) || r.startup?.domain?.includes(q));
    const counts = Object.fromEntries(USER_FILTERS.map((f) => [f, 0]));
    const test = {
      all: () => true,
      online: (r) => r.online,
      verified: (r) => r.verified,
      unverified: (r) => !r.verified,
      no_startup: (r) => !r.startup,
      lifetime: (r) => r.startup?.lifetime,
      paying: (r) => r.payments > 0,
      held: (r) => !!r.startup?.held,
      banned: (r) => r.status === "banned",
      inactive: (r) => !r.lastActiveAt || now - new Date(r.lastActiveAt) > 14 * DAY,
    };
    for (const r of rows) for (const f of USER_FILTERS) if (test[f](r)) counts[f]++;
    rows = rows.filter(test[filter]);

    const by = {
      newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      active: (a, b) => new Date(b.lastActiveAt || 0) - new Date(a.lastActiveAt || 0),
      time: (a, b) => b.activeSeconds - a.activeSeconds,
      claims: (a, b) => b.claimsMade + b.claimsGiven - (a.claimsMade + a.claimsGiven),
      credits: (a, b) => b.creditsCents - a.creditsCents,
    };
    rows.sort(by[sort]);
    const total = rows.length;
    return res.json({ rows: rows.slice((page - 1) * per, page * per), total, page, pages: Math.max(1, Math.ceil(total / per)), counts });
  } catch (err) {
    console.error("[admin] users error:", err);
    return res.status(500).json({ error: "Failed to load users" });
  }
});

async function loadUser(req, res) {
  if (!isId(req.params.id)) {
    res.status(404).json({ error: "User not found" });
    return null;
  }
  const u = await User.findById(req.params.id).select("-passwordHash").lean();
  if (!u) res.status(404).json({ error: "User not found" });
  return u;
}

router.get("/users/:id", async (req, res) => {
  try {
    const u = await loadUser(req, res);
    if (!u) return;
    const sid = u.startupId;
    const s = sid ? await Startup.findById(sid).lean() : null;
    const [seatRows, made, given, open, credits, wallet, paid, mails, wants, linksSent, block] = await Promise.all([
      sid ? Seat.aggregate([{ $match: { startupId: sid } }, { $group: { _id: "$status", n: { $sum: 1 } } }]) : [],
      sid ? Claim.countDocuments({ claimer: sid }) : 0,
      sid ? Claim.countDocuments({ giver: sid }) : 0,
      openClaimsFor(sid),
      sid ? creditBalance(sid) : 0,
      sid ? getWalletBalance(sid) : 0,
      sid ? Payment.aggregate([{ $match: { startupId: sid, status: "success" } }, { $group: { _id: "$currency", amount: { $sum: "$amount" }, usd: { $sum: "$usdCents" }, n: { $sum: 1 } } }]) : [],
      MailLog.countDocuments({ to: u.email }),
      sid ? Want.countDocuments({ by: sid }) : 0,
      UserEvent.countDocuments({ user: u._id, kind: "link_sent" }),
      sid ? claimBlock(sid) : null,
    ]);
    return res.json({
      user: {
        _id: u._id,
        email: u.email,
        role: u.role,
        status: u.status,
        bannedAt: u.bannedAt,
        banReason: u.banReason,
        verified: !!u.workEmailVerifiedAt,
        createdAt: u.createdAt,
        emailVerifiedAt: u.emailVerifiedAt,
        lastActiveAt: u.lastActiveAt || u.lastSignInAt || null,
        lastSignInAt: u.lastSignInAt,
        online: !!u.lastActiveAt && Date.now() - new Date(u.lastActiveAt) < ONLINE_MS,
        signIns: u.signIns || 0,
        visits: u.visitCount || 0,
        activeSeconds: u.activeSeconds || 0,
        client: u.client || null,
      },
      startup: s
        ? {
            _id: s._id,
            name: s.name,
            domain: s.domain,
            website: s.website,
            logoUrl: s.logoUrl,
            tagline: s.tagline,
            category: s.category,
            status: s.status,
            verified: s.verified,
            lifetimeAt: s.lifetimeAt,
            lifetimeBy: s.lifetimePaymentId === "granted_by_admin" ? "admin" : s.lifetimeAt ? "payment" : "",
            plans: (s.plans || []).filter((p) => Number(p.monthlyPrice) > 0).map((p) => ({ name: p.name, monthlyPrice: p.monthlyPrice, currency: p.currency, manual: !!p.manual })),
            quality: s.quality,
            stats: s.stats,
            createdAt: s.createdAt,
            claimHold: s.claimHold?.on ? s.claimHold : null,
            claimBlock: block,
          }
        : null,
      stats: {
        seats: Object.fromEntries(seatRows.map((r) => [r._id, r.n])),
        claimsMade: made,
        claimsGiven: given,
        openClaims: open,
        creditsCents: credits,
        walletCents: wallet,
        paid: paid.map((p) => ({ currency: p._id, amount: p.amount, usdCents: p.usd, n: p.n })),
        emails: mails,
        wants,
        linksSent,
      },
    });
  } catch (err) {
    console.error("[admin] user error:", err);
    return res.status(500).json({ error: "Failed to load the user" });
  }
});

const money = (amount, currency) => (currency === "INR" ? `₹${Number(amount).toLocaleString("en-IN")}` : `$${Number(amount).toFixed(Number.isInteger(Number(amount)) ? 0 : 2)}`);
const dollars = (c) => `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toFixed(c % 100 ? 2 : 0)}`;

/**
 * GET /api/admin/users/:id/timeline: everything this founder did and everything that happened
 * to their account, newest first. Each item: { at, kind, group, text, tone?, link? }.
 */
router.get("/users/:id/timeline", async (req, res) => {
  try {
    const u = await loadUser(req, res);
    if (!u) return;
    const sid = u.startupId;
    const items = [];
    const push = (at, kind, group, text, extra = {}) => at && items.push({ at, kind, group, text, ...extra });

    push(u.createdAt, "sign_up", "account", "Created an account");
    if (u.workEmailVerifiedAt) push(u.workEmailVerifiedAt, "verified", "account", "Verified their work email");

    const [events, seats, claimsMade, claimsGiven, payments, credits, mails, wants, visits, startup] = await Promise.all([
      UserEvent.find({ $or: [{ user: u._id }, ...(sid ? [{ startup: sid }] : [])] }).sort({ at: -1 }).limit(500).lean(),
      sid ? Seat.find({ startupId: sid }).select("plan months valueCents status createdAt reviewedAt withdrawnAt rejectReason hint").lean() : [],
      sid ? Claim.find({ claimer: sid }).populate("giver", "name").lean() : [],
      sid ? Claim.find({ giver: sid }).populate("claimer", "name").lean() : [],
      sid ? Payment.find({ startupId: sid }).lean() : [],
      sid ? CreditTxn.find({ startupId: sid, type: { $in: ["earn", "spend", "adjust"] } }).lean() : [],
      MailLog.find({ to: u.email }).sort({ sentAt: -1 }).limit(200).lean(),
      sid ? Want.find({ by: sid }).populate("startupId", "name").lean() : [],
      UserVisit.find({ user: u._id }).sort({ startedAt: -1 }).limit(100).lean(),
      sid ? Startup.findById(sid).select("name domain createdAt scannedAt").lean() : null,
    ]);

    if (startup) push(startup.createdAt, "startup", "account", `Added ${startup.name} (${startup.domain})`);

    const EVENT_GROUP = { sign_in: "account", sign_in_failed: "account", sign_out: "account", link_sent: "account", password_reset: "account", profile_edit: "account", admin_action: "admin" };
    const EVENT_TEXT = {
      sign_in: "Signed in",
      sign_in_failed: "Wrong password at sign-in",
      sign_out: "Signed out",
      link_sent: "Asked for a sign-in link",
      password_reset: "Set a new password",
      profile_edit: "Edited their profile",
    };
    for (const e of events) {
      const where = e.meta?.browser ? ` · ${[e.meta.browser, e.meta.os, e.meta.country].filter(Boolean).join(", ")}` : "";
      push(e.at, e.kind, EVENT_GROUP[e.kind] || "account", e.kind === "admin_action" ? `${e.text} · by ${e.meta?.by || "admin"}` : `${e.text || EVENT_TEXT[e.kind] || e.kind}${where}`, {
        tone: e.kind === "sign_in_failed" ? "warn" : e.kind === "admin_action" ? "admin" : undefined,
      });
    }

    // Seats: submissions grouped by the minute they were sent together.
    const batches = new Map();
    for (const s of seats) {
      const k = new Date(s.createdAt).toISOString().slice(0, 16);
      batches.set(k, [...(batches.get(k) || []), s]);
      if (s.reviewedAt && ["approved", "claimed", "rejected"].includes(s.status)) {
        push(s.reviewedAt, s.status === "rejected" ? "seat_rejected" : "seat_approved", "seats", `Seat ${s.status === "rejected" ? "not accepted" : "approved"}: ${s.plan?.name} · ${s.months} mo (••${s.hint})${s.status === "rejected" && s.rejectReason ? ` · ${s.rejectReason}` : ""}`, { tone: s.status === "rejected" ? "bad" : "ok" });
      }
      if (s.withdrawnAt) push(s.withdrawnAt, "seat_cancel", "seats", `Cancelled a seat: ${s.plan?.name} · ${s.months} mo`);
    }
    for (const list of batches.values()) {
      const kinds = [...new Set(list.map((s) => `${s.plan?.name} · ${s.months} mo`))].join(", ");
      push(list[0].createdAt, "seat_submit", "seats", `Offered ${list.length} seat${list.length === 1 ? "" : "s"}: ${kinds} (${dollars(list.reduce((a, s) => a + s.valueCents, 0))} in all)`);
    }

    const STATE_TEXT = { disputed: "reported the code", done: "completed", refunded: "refunded", code_replaced: "new code sent", lapse_reported: "reported the seat stopped working", lapse_restored: "access restored", lapse_refunded: "unused months refunded", lapse_dismissed: "stopped-working report dismissed" };
    for (const c of claimsMade) {
      const what = `${c.months} mo ${c.giver?.name || "a startup"} ${c.plan?.name || ""}`.trim();
      const fee = c.feeReason === "first" ? " · first claim free" : c.feeReason === "lifetime" ? " · Lifetime, no fee" : c.feeReason === "paid" ? ` · ${dollars(c.feeCents)} fee` : "";
      push(c.createdAt, "claim", "claims", `Claimed ${what} for ${dollars(c.valueCents)} credits${fee}`, { link: `/claims/${c._id}` });
      for (const h of (c.history || []).slice(1)) push(h.at, `claim_${h.state}`, "claims", `Their claim of ${what}: ${STATE_TEXT[h.state] || h.state}`, { tone: h.state === "disputed" ? "warn" : h.state === "refunded" ? "bad" : h.state === "done" ? "ok" : undefined });
    }
    for (const c of claimsGiven) {
      const what = `${c.months} mo ${c.plan?.name || ""}`.trim();
      push(c.createdAt, "claimed_from", "claims", `${c.claimer?.name || "A founder"} claimed their seat (${what})`, { link: `/claims/${c._id}` });
      for (const h of (c.history || []).slice(1)) push(h.at, `given_${h.state}`, "claims", `${c.claimer?.name || "A founder"}'s claim of their seat: ${STATE_TEXT[h.state] || h.state}`, { tone: h.state === "disputed" ? "warn" : h.state === "refunded" ? "bad" : undefined });
    }

    const PAY_TEXT = { initiated: "Opened checkout", abandoned: "Closed checkout without paying", failed: "Payment failed", success: "Paid" };
    for (const p of payments) {
      const what = p.kind === "lifetime" ? "Lifetime" : "claim fee";
      push(p.createdAt, "pay_open", "payments", `${PAY_TEXT.initiated}: ${what}, ${money(p.amount, p.currency)}${p.country ? ` (${p.country})` : ""}`);
      if (p.status === "success") push(p.paidAt, p.kind === "lifetime" ? "lifetime" : "pay_success", "payments", `${PAY_TEXT.success} ${money(p.amount, p.currency)} for ${what}`, { tone: "ok" });
      else if (p.status !== "initiated") push(p.updatedAt, `pay_${p.status}`, "payments", `${PAY_TEXT[p.status]}: ${what}, ${money(p.amount, p.currency)}${p.failureReason ? ` · ${p.failureReason}` : ""}`, { tone: p.status === "failed" ? "bad" : "warn" });
    }

    for (const t of credits) push(t.at, `credit_${t.type}`, "credits", `${t.type === "earn" ? "Earned" : t.type === "spend" ? "Spent" : "Adjusted"} ${dollars(Math.abs(t.amount))} credits${t.description ? ` · ${t.description}` : ""}`, { tone: t.type === "earn" ? "ok" : undefined });
    for (const w of wants) push(w.createdAt, "want", "claims", `Asked for ${w.startupId?.name || "a startup"} ("I want this")`);
    for (const ml of mails) push(ml.sentAt, "email", "emails", `Email sent: ${String(ml.template).replace(/_/g, " ")}`);
    for (const v of visits) {
      const pages = Object.entries(v.pages || {}).sort((a, b) => (b[1]?.s || 0) - (a[1]?.s || 0)).slice(0, 4).map(([k, x]) => `${k} ${Math.round((x?.s || 0) / 60)}m`).join(", ");
      push(v.startedAt, "visit", "visits", `Visit: ${Math.max(1, Math.round((v.activeSeconds || 0) / 60))} min, ${v.views} screen${v.views === 1 ? "" : "s"}${pages ? ` (${pages})` : ""} · ${[v.browser, v.os, v.device, v.country].filter(Boolean).join(", ")}`);
    }

    items.sort((a, b) => new Date(b.at) - new Date(a.at));
    return res.json({ items: items.slice(0, 600) });
  } catch (err) {
    console.error("[admin] timeline error:", err);
    return res.status(500).json({ error: "Failed to load the timeline" });
  }
});

/** GET /api/admin/users/:id/records: seats, claims, payments, credit and cash ledgers, emails, visits. */
router.get("/users/:id/records", async (req, res) => {
  try {
    const u = await loadUser(req, res);
    if (!u) return;
    const sid = u.startupId;
    const [seats, claims, payments, credits, wallet, mails, visits] = await Promise.all([
      sid ? Seat.find({ startupId: sid }).sort({ createdAt: -1 }).select("plan months valueCents status hint redeemUrl createdAt reviewedAt rejectReason claimId").lean() : [],
      sid ? Claim.find({ $or: [{ claimer: sid }, { giver: sid }] }).sort({ createdAt: -1 }).populate("claimer", "name domain").populate("giver", "name domain").lean() : [],
      sid ? Payment.find({ startupId: sid }).sort({ createdAt: -1 }).lean() : [],
      sid ? CreditTxn.find({ startupId: sid }).sort({ at: -1 }).limit(300).lean() : [],
      sid ? WalletTxn.find({ startupId: sid }).sort({ at: -1 }).limit(300).lean() : [],
      MailLog.find({ to: u.email }).sort({ sentAt: -1 }).limit(200).lean(),
      UserVisit.find({ user: u._id }).sort({ startedAt: -1 }).limit(100).lean(),
    ]);
    return res.json({
      seats,
      claims: claims.map((c) => ({
        _id: c._id,
        role: String(c.claimer?._id) === String(sid) ? "claimer" : "giver",
        claimer: c.claimer,
        giver: c.giver,
        plan: c.plan,
        months: c.months,
        valueCents: c.valueCents,
        feeCents: c.feeCents,
        feeReason: c.feeReason,
        state: c.state,
        report: c.report?.at ? c.report : null,
        createdAt: c.createdAt,
        settledAt: c.settledAt,
      })),
      payments,
      credits,
      wallet,
      mails,
      visits,
    });
  } catch (err) {
    console.error("[admin] records error:", err);
    return res.status(500).json({ error: "Failed to load records" });
  }
});

/* ───────────── Controls ───────────── */

const ACTIONS = ["ban", "unban", "signout", "pause", "activate", "grant_lifetime", "revoke_lifetime", "adjust_credits", "hold_claims", "lift_claims_hold", "delete"];

/** POST /api/admin/users/:id/action { action, reason?, blockEmail?, blockDomain?, amountDollars?, note?, confirm? } */
router.post("/users/:id/action", async (req, res) => {
  try {
    const u = await loadUser(req, res);
    if (!u) return;
    const action = String(req.body?.action || "");
    if (!ACTIONS.includes(action)) return res.status(400).json({ error: "Unknown action." });
    if (String(u._id) === String(req.user._id) && ["ban", "delete", "signout"].includes(action)) return res.status(400).json({ error: "You can't do that to your own admin account." });
    if (u.role === "admin" && ["ban", "delete"].includes(action)) return res.status(400).json({ error: "Admin accounts can't be banned or deleted here." });
    const startup = u.startupId ? await Startup.findById(u.startupId).lean() : null;
    const needStartup = ["pause", "activate", "grant_lifetime", "revoke_lifetime", "adjust_credits", "hold_claims", "lift_claims_hold"];
    if (needStartup.includes(action) && !startup) return res.status(400).json({ error: "This account has no startup." });

    if (action === "ban") await banAccount(req.user, u, { reason: String(req.body?.reason || ""), blockEmail: !!req.body?.blockEmail, blockDomain: !!req.body?.blockDomain });
    else if (action === "unban") await unbanAccount(req.user, u);
    else if (action === "signout") await signOutEverywhere(req.user, u);
    else if (action === "pause") await setStartupStatus(req.user, startup, "paused");
    else if (action === "activate") await setStartupStatus(req.user, startup, "active");
    else if (action === "grant_lifetime") await setLifetime(req.user, startup, true);
    else if (action === "revoke_lifetime") await setLifetime(req.user, startup, false);
    else if (action === "adjust_credits") {
      const cents = Math.round(Number(req.body?.amountDollars) * 100);
      if (!cents || Math.abs(cents) > 100000) return res.status(400).json({ error: "Enter an amount between −$1,000 and $1,000 (not zero)." });
      const note = String(req.body?.note || "Adjustment by SoloSaaS").slice(0, 200);
      await addCredit({ startupId: startup._id, type: "adjust", amount: cents, description: note });
      logEvent({ user: u._id, startup: startup._id, kind: "admin_action", text: `Adjusted credits by ${dollars(cents)}: ${note}`, meta: { by: req.user.email } });
    } else if (action === "hold_claims") {
      const reason = String(req.body?.reason || "").trim().slice(0, 300) || "Paused by SoloSaaS while we look into a report.";
      await holdClaims(startup._id, reason, { by: `admin (${req.user.email})` });
      logEvent({ user: u._id, startup: startup._id, kind: "admin_action", text: `Paused claiming: ${reason}`, meta: { by: req.user.email } });
    } else if (action === "lift_claims_hold") {
      await Startup.updateOne({ _id: startup._id }, { $set: { "claimHold.on": false, "claimHold.liftedAt": new Date(), "claimHold.liftedBy": req.user.email } });
      logEvent({ user: u._id, startup: startup._id, kind: "admin_action", text: "Lifted the pause on claiming", meta: { by: req.user.email } });
    } else if (action === "delete") {
      if (String(req.body?.confirm || "").trim().toLowerCase() !== u.email) return res.status(400).json({ error: "Type the account's email to confirm." });
      const r = await deleteAccount(req.user, { user: u });
      if (!r.ok) return res.status(409).json({ error: r.error });
      return res.json({ ok: true, deleted: true, startup: r.startup });
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error("[admin] user action error:", err);
    return res.status(500).json({ error: "That didn't work. Try again." });
  }
});

/** POST /api/admin/startups/:id/action { action: pause|activate|grant_lifetime|revoke_lifetime|delete, confirm? } */
router.post("/startups/:id/action", async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Startup not found" });
    const s = await Startup.findById(req.params.id).lean();
    if (!s) return res.status(404).json({ error: "Startup not found" });
    const owner = await User.findOne({ startupId: s._id }).lean();
    if (owner?.role === "admin" && req.body?.action === "delete") return res.status(400).json({ error: "This startup belongs to an admin account." });
    const action = String(req.body?.action || "");
    if (action === "pause") await setStartupStatus(req.user, s, "paused");
    else if (action === "activate") await setStartupStatus(req.user, s, "active");
    else if (action === "grant_lifetime") await setLifetime(req.user, s, true);
    else if (action === "revoke_lifetime") await setLifetime(req.user, s, false);
    else if (action === "delete") {
      if (String(req.body?.confirm || "").trim().toLowerCase() !== s.domain) return res.status(400).json({ error: "Type the startup's domain to confirm." });
      const r = await deleteAccount(req.user, { user: owner || null, startup: s });
      if (!r.ok) return res.status(409).json({ error: r.error });
      return res.json({ ok: true, deleted: true, startup: r.startup });
    } else return res.status(400).json({ error: "Unknown action." });
    return res.json({ ok: true });
  } catch (err) {
    console.error("[admin] startup action error:", err);
    return res.status(500).json({ error: "That didn't work. Try again." });
  }
});

/** POST /api/admin/claims/:id/settle | /refund: decide a claim by hand. */
router.post("/claims/:id/:decision(settle|refund)", async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Claim not found" });
    const claim = await Claim.findById(req.params.id).lean();
    if (!claim) return res.status(404).json({ error: "Claim not found" });
    const by = `admin (${req.user.email})`;
    let done = null;
    if (req.params.decision === "settle") done = await settleClaim(claim._id, by);
    else {
      // refundClaim only takes disputed claims; an active one is marked disputed first.
      if (claim.state === "active") await Claim.updateOne({ _id: claim._id, state: "active" }, { $set: { state: "disputed" }, $push: { history: { state: "disputed", at: new Date(), by } } });
      done = await refundClaim(claim._id, by);
    }
    if (!done) return res.status(400).json({ error: "This claim is already closed." });
    logEvent({ user: null, startup: claim.claimer, kind: "admin_action", text: `${req.params.decision === "settle" ? "Completed" : "Refunded"} a claim by hand (${claim.months} mo ${claim.plan?.name || ""})`, ref: String(claim._id), meta: { by: req.user.email } });
    return res.json({ ok: true, state: done.state });
  } catch (err) {
    console.error("[admin] claim decision error:", err);
    return res.status(500).json({ error: "That didn't work. Try again." });
  }
});

/** GET /api/admin/lapses?status=open|restored|refunded|dismissed|all: seats reported as stopped working. */
router.get("/lapses", async (req, res) => {
  try {
    const st = req.query.status;
    const q = { "lapse.status": ["open", "restored", "refunded", "dismissed"].includes(st) ? st : st === "all" ? { $ne: "" } : { $in: ["open", "restored"] } };
    const rows = await Claim.find(q).populate("claimer", "name domain logoUrl ownerId").populate("giver", "name domain logoUrl ownerId stats status").sort({ "lapse.at": -1 }).limit(200).lean();
    const now = new Date();
    return res.json(
      rows.map((c) => ({
        _id: c._id,
        claimer: c.claimer,
        giver: c.giver,
        plan: c.plan,
        months: c.months,
        valueCents: c.valueCents,
        createdAt: c.createdAt,
        termEndsAt: termEndsAt(c),
        lapse: c.lapse,
        overdue: !!(c.lapse?.status === "open" && c.lapse.restoreBy && c.lapse.restoreBy < now),
        unusedMonths: c.lapse?.status === "refunded" ? c.lapse.unusedMonths : unusedMonths(c, c.lapse?.at || now),
        refundCents: c.lapse?.status === "refunded" ? c.lapse.refundCents : lapseRefundCents(c, c.lapse?.at || now),
      }))
    );
  } catch (err) {
    console.error("[admin] lapses error:", err);
    return res.status(500).json({ error: "Failed to load reports" });
  }
});

/** POST /api/admin/claims/:id/lapse { action: refund | dismiss, note }: decide a stopped-working report. */
router.post("/claims/:id/lapse", async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Claim not found" });
    const by = `admin (${req.user.email})`;
    const action = req.body?.action;
    let done = null;
    if (action === "refund") done = await refundLapse(req.params.id, by);
    else if (action === "dismiss") done = await dismissLapse(req.params.id, by, req.body?.note);
    else return res.status(400).json({ error: "Unknown action." });
    if (!done) return res.status(400).json({ error: "This report is already closed." });
    logEvent({ user: null, startup: done.claimer, kind: "admin_action", text: `${action === "refund" ? "Refunded unused months" : "Dismissed a stopped-working report"} (${done.months} mo ${done.plan?.name || ""})`, ref: String(done._id), meta: { by: req.user.email } });
    return res.json({ ok: true, status: done.lapse.status });
  } catch (err) {
    console.error("[admin] lapse decision error:", err);
    return res.status(500).json({ error: "That didn't work. Try again." });
  }
});

/* ───────────── Payments, scans, emails, activity ───────────── */

router.get("/payments", async (req, res) => {
  try {
    const q = {};
    if (["initiated", "success", "failed", "abandoned"].includes(req.query.status)) q.status = req.query.status;
    if (["fee", "lifetime"].includes(req.query.kind)) q.kind = req.query.kind;
    const [rows, byStatus, revenue] = await Promise.all([
      Payment.find(q).sort({ createdAt: -1 }).limit(500).populate("startupId", "name domain logoUrl").lean(),
      Payment.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      Payment.aggregate([{ $match: { status: "success" } }, { $group: { _id: { c: "$currency", k: "$kind" }, amount: { $sum: "$amount" }, usd: { $sum: "$usdCents" }, n: { $sum: 1 } } }]),
    ]);
    const owners = await User.find({ startupId: { $in: rows.map((r) => r.startupId?._id).filter(Boolean) } }).select("email startupId").lean();
    const ownerOf = new Map(owners.map((o) => [String(o.startupId), o]));
    return res.json({
      rows: rows.map((p) => ({ ...p, startup: p.startupId, owner: ownerOf.get(String(p.startupId?._id)) || null, startupId: undefined })),
      byStatus: Object.fromEntries(byStatus.map((r) => [r._id, r.n])),
      revenue: revenue.map((r) => ({ currency: r._id.c, kind: r._id.k, amount: r.amount, usdCents: r.usd, n: r.n })),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load payments" });
  }
});

router.get("/scans", async (req, res) => {
  try {
    const scans = await Scan.find({}).sort({ createdAt: -1 }).limit(300).select("domain status error ip createdAt updatedAt").lean();
    const domains = [...new Set(scans.map((s) => s.domain))];
    const joined = await Startup.find({ domain: { $in: domains }, ownerId: { $ne: null } }).select("domain").lean();
    const signedUp = new Set(joined.map((s) => s.domain));
    const today = await Scan.countDocuments({ createdAt: { $gte: new Date(Date.now() - DAY) } });
    return res.json({
      cap: Number(process.env.SCAN_DAILY_CAP || 300),
      today,
      rows: scans.map((s) => ({ ...s, signedUp: signedUp.has(s.domain), seconds: s.updatedAt && s.createdAt ? Math.round((new Date(s.updatedAt) - new Date(s.createdAt)) / 1000) : null })),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load scans" });
  }
});

router.get("/emails", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 100);
    const rows = await MailLog.find(q ? { to: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") } } : {}).sort({ sentAt: -1 }).limit(300).lean();
    const byTemplate = await MailLog.aggregate([{ $match: { sentAt: { $gte: new Date(Date.now() - 30 * DAY) } } }, { $group: { _id: "$template", n: { $sum: 1 } } }, { $sort: { n: -1 } }]);
    return res.json({ rows, byTemplate: byTemplate.map((r) => ({ key: r._id, n: r.n })) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load emails" });
  }
});

/**
 * GET /api/admin/activity: the platform-wide feed, newest first. Put together from logged events
 * and the records of sign-ups, seats, claims, payments and scans.
 */
router.get("/activity", async (req, res) => {
  try {
    const n = 80;
    const [events, users, seats, claims, payments, scans] = await Promise.all([
      UserEvent.find({}).sort({ at: -1 }).limit(n).populate("user", "email").lean(),
      User.find({}).sort({ createdAt: -1 }).limit(n).select("email createdAt").lean(),
      Seat.aggregate([{ $sort: { createdAt: -1 } }, { $limit: 300 }, { $group: { _id: { s: "$startupId", m: { $dateToString: { format: "%Y-%m-%dT%H:%M", date: "$createdAt" } } }, n: { $sum: 1 }, at: { $first: "$createdAt" } } }, { $sort: { at: -1 } }, { $limit: n }]),
      Claim.find({}).sort({ updatedAt: -1 }).limit(n).populate("claimer", "name").populate("giver", "name").lean(),
      Payment.find({}).sort({ updatedAt: -1 }).limit(n).populate("startupId", "name").lean(),
      Scan.find({}).sort({ createdAt: -1 }).limit(n).select("domain status createdAt").lean(),
    ]);
    const seatStartups = await Startup.find({ _id: { $in: seats.map((s) => s._id.s) } }).select("name").lean();
    const sName = new Map(seatStartups.map((s) => [String(s._id), s.name]));
    const owners = await User.find({ startupId: { $in: [...seats.map((s) => s._id.s), ...claims.map((c) => c.claimer?._id), ...payments.map((p) => p.startupId?._id)].filter(Boolean) } }).select("startupId").lean();
    const userOf = new Map(owners.map((o) => [String(o.startupId), String(o._id)]));

    const items = [];
    const push = (at, group, text, extra = {}) => at && items.push({ at, group, text, ...extra });
    for (const e of events) push(e.at, e.kind === "admin_action" ? "admin" : "account", `${e.user?.email || ""} ${e.kind === "admin_action" ? `${e.text} · by ${e.meta?.by || "admin"}` : e.text || e.kind.replace(/_/g, " ")}`.trim(), { userId: e.user?._id, tone: e.kind === "sign_in_failed" ? "warn" : e.kind === "admin_action" ? "admin" : undefined });
    for (const u of users) push(u.createdAt, "account", `${u.email} created an account`, { userId: u._id });
    for (const s of seats) push(s.at, "seats", `${sName.get(String(s._id.s)) || "A startup"} offered ${s.n} seat${s.n === 1 ? "" : "s"}`, { userId: userOf.get(String(s._id.s)) });
    for (const c of claims) push(c.updatedAt, "claims", `${c.claimer?.name || "A founder"} ${c.state === "active" ? "claimed" : c.state === "disputed" ? "reported a code from" : c.state === "done" ? "completed a claim from" : "was refunded by"} ${c.giver?.name || "a startup"} (${c.months} mo ${c.plan?.name || ""})`, { userId: userOf.get(String(c.claimer?._id)), tone: c.state === "disputed" ? "warn" : c.state === "refunded" ? "bad" : undefined });
    for (const p of payments) push(p.updatedAt, "payments", `${p.startupId?.name || "A founder"} ${p.status === "success" ? "paid" : p.status === "initiated" ? "opened checkout for" : p.status === "abandoned" ? "closed checkout for" : "failed to pay"} ${money(p.amount, p.currency)} (${p.kind === "lifetime" ? "Lifetime" : "claim fee"})`, { userId: userOf.get(String(p.startupId?._id)), tone: p.status === "success" ? "ok" : p.status === "failed" ? "bad" : undefined });
    for (const s of scans) push(s.createdAt, "scans", `Website checked: ${s.domain}${s.status === "failed" ? " (failed)" : ""}`);
    items.sort((a, b) => new Date(b.at) - new Date(a.at));
    return res.json({ items: items.slice(0, 200) });
  } catch (err) {
    console.error("[admin] activity error:", err);
    return res.status(500).json({ error: "Failed to load activity" });
  }
});

export default router;
