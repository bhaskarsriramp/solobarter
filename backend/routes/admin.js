import express from "express";
import User from "../models/User.js";
import Startup from "../models/Startup.js";
import Trade from "../models/Trade.js";
import WalletTxn from "../models/WalletTxn.js";
import Ban from "../models/Ban.js";
import { requireAuth } from "./auth.js";
import { normalizeDomain } from "../services/emailAuth.js";
import config from "../config.js";
import Seat from "../models/Seat.js";
import Claim from "../models/Claim.js";
import CreditTxn from "../models/CreditTxn.js";
import { decryptCode } from "../services/crypto.js";
import { addCredit, creditBalance } from "../services/credits.js";
import { notifySeatsReviewed } from "../services/seatEmails.js";
import Want from "../models/Want.js";

const router = express.Router();

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

/**
 * GET /api/admin/stats: High-level overview
 */
router.get("/stats", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [userCount, startupCount, tradeCount, totalFees] = await Promise.all([
      User.countDocuments(),
      Startup.countDocuments(),
      Trade.countDocuments(),
      WalletTxn.aggregate([
        { $match: { type: "fee_capture" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const tradesByState = await Trade.aggregate([
      { $group: { _id: "$state", count: { $sum: 1 } } },
    ]);

    return res.json({
      userCount,
      startupCount,
      tradeCount,
      totalFeesCents: Math.abs(totalFees[0]?.total || 0),
      tradesByState,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch admin stats" });
  }
});

/**
 * GET /api/admin/disputes: Active disputes
 */
router.get("/disputes", requireAuth, requireAdmin, async (req, res) => {
  try {
    const disputes = await Trade.find({ state: "disputed" })
      .populate("fromStartup")
      .populate("toStartup")
      .sort({ "deadlines.cureBy": 1 })
      .lean();
    return res.json(disputes);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch disputes" });
  }
});

/**
 * POST /api/admin/ban: Ban a domain or email
 */
router.post("/ban", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { kind, value, reason } = req.body;
    if (!kind || !value) {
      return res.status(400).json({ error: "kind and value required" });
    }

    const cleanVal = kind === "domain" ? normalizeDomain(value) : value.toLowerCase().trim();
    const ban = await Ban.create({
      kind,
      value: cleanVal,
      reason: reason || "Admin action",
    });

    if (kind === "domain") {
      await Startup.updateMany({ domain: cleanVal }, { status: "banned" });
    }

    return res.json({ ok: true, ban });
  } catch (err) {
    return res.status(500).json({ error: "Failed to ban" });
  }
});

/* ───────────── Credit Pool ───────────── */

/**
 * GET /api/admin/seats?status=pending: seats to review, grouped by startup.
 * Admins see the decrypted code so they can check it in the startup's billing tool without redeeming it.
 */
router.get("/seats", requireAuth, requireAdmin, async (req, res) => {
  try {
    const status = ["pending", "approved", "rejected", "claimed", "withdrawn"].includes(req.query.status) ? req.query.status : "pending";
    const seats = await Seat.find({ status }).sort({ createdAt: 1 }).limit(500).populate("startupId", "name domain logoUrl website quality stats plans").lean();
    return res.json(
      seats.map((s) => ({
        _id: s._id,
        startup: s.startupId,
        plan: s.plan,
        planManual: !!(s.startupId?.plans || []).find((p) => p.name === s.plan?.name && p.manual),
        months: s.months,
        valueCents: s.valueCents,
        code: decryptCode(s),
        redeemUrl: s.redeemUrl,
        status: s.status,
        rejectReason: s.rejectReason,
        createdAt: s.createdAt,
        reviewedAt: s.reviewedAt,
        withdrawnAt: s.withdrawnAt,
      }))
    );
  } catch (err) {
    return res.status(500).json({ error: "Failed to load seats" });
  }
});

/** POST /api/admin/seats/review { approve: [ids], reject: [ids], reason } */
router.post("/seats/review", requireAuth, requireAdmin, async (req, res) => {
  try {
    const approve = Array.isArray(req.body.approve) ? req.body.approve : [];
    const reject = Array.isArray(req.body.reject) ? req.body.reject : [];
    const reason = String(req.body.reason || "").slice(0, 200);
    const now = new Date();

    // Group per startup before updating, so each founder gets one email listing every seat.
    const rejectReason = reason || "Code couldn't be verified";
    const touched = await Seat.find({ _id: { $in: [...approve, ...reject] }, status: "pending" }).select("_id startupId plan months valueCents hint").lean();
    const approveSet = new Set(approve.map(String));
    const perStartup = new Map();
    for (const s of touched) {
      const k = String(s.startupId);
      const e = perStartup.get(k) || { approved: [], rejected: [] };
      approveSet.has(String(s._id)) ? e.approved.push(s) : e.rejected.push({ ...s, rejectReason });
      perStartup.set(k, e);
    }

    await Seat.updateMany({ _id: { $in: approve }, status: "pending" }, { $set: { status: "approved", reviewedAt: now, rejectReason: "" } });
    await Seat.updateMany({ _id: { $in: reject }, status: "pending" }, { $set: { status: "rejected", reviewedAt: now, rejectReason } });

    const startups = await Startup.find({ _id: { $in: [...perStartup.keys()] } }).select("name").lean();
    for (const s of startups) {
      const e = perStartup.get(String(s._id));
      notifySeatsReviewed({ startup: s, approved: e.approved, rejected: e.rejected });
    }
    return res.json({ ok: true, approved: approve.length, rejected: reject.length });
  } catch (err) {
    console.error("[admin] seats/review error:", err);
    return res.status(500).json({ error: "Failed to review seats" });
  }
});

/**
 * GET /api/admin/pool: pool health. The key number is how many founders who earned
 * credits spent some within 30 days of first earning.
 */
router.get("/pool", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [seatCounts, claimCounts, earners, paused, inCirculation] = await Promise.all([
      Seat.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      Claim.aggregate([{ $group: { _id: "$state", n: { $sum: 1 } } }]),
      CreditTxn.aggregate([{ $match: { type: "earn" } }, { $group: { _id: "$startupId", firstEarn: { $min: "$at" } } }]),
      CreditTxn.aggregate([{ $group: { _id: "$startupId", bal: { $sum: "$amount" } } }, { $match: { bal: { $gte: config.pool.ceilingCents } } }, { $count: "n" }]),
      CreditTxn.aggregate([{ $group: { _id: "$startupId", bal: { $sum: "$amount" } } }, { $match: { bal: { $gt: 0 } } }, { $group: { _id: null, total: { $sum: "$bal" } } }]),
    ]);

    let spentWithin30 = 0;
    let earnersOld = 0; // founders who first earned 30+ days ago (fair to judge)
    const cutoff = new Date(Date.now() - 30 * 86400000);
    for (const e of earners) {
      if (e.firstEarn > cutoff) continue;
      earnersOld++;
      const spent = await CreditTxn.exists({ startupId: e._id, type: "spend", at: { $gte: e.firstEarn, $lte: new Date(e.firstEarn.getTime() + 30 * 86400000) } });
      if (spent) spentWithin30++;
    }

    const toObj = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
    return res.json({
      enabled: config.pool.enabled,
      floorCents: config.pool.floorCents,
      ceilingCents: config.pool.ceilingCents,
      seats: toObj(seatCounts),
      claims: toObj(claimCounts),
      earners: earners.length,
      spendRate30: earnersOld ? Math.round((spentWithin30 / earnersOld) * 100) : null,
      spendRateBase: earnersOld,
      pausedSellers: paused[0]?.n || 0,
      creditsInCirculationCents: inCirculation[0]?.total || 0,
    });
  } catch (err) {
    console.error("[admin] pool error:", err);
    return res.status(500).json({ error: "Failed to load pool stats" });
  }
});

/**
 * GET /api/admin/startups: every startup with what the admin needs at a glance: owner,
 * verification, website score, seats by status, credits, claims both ways and wants.
 */
router.get("/startups", requireAuth, requireAdmin, async (req, res) => {
  try {
    const startups = await Startup.find({}).sort({ createdAt: -1 }).limit(1000)
      .select("name domain website logoUrl verified status quality stats plans createdAt lifetimeAt").lean();
    const ids = startups.map((s) => s._id);
    const [owners, seatRows, balRows, givenRows, takenRows, wantRows] = await Promise.all([
      User.find({ startupId: { $in: ids } }).select("email role startupId createdAt").lean(),
      Seat.aggregate([{ $match: { startupId: { $in: ids } } }, { $group: { _id: { s: "$startupId", st: "$status" }, n: { $sum: 1 } } }]),
      CreditTxn.aggregate([{ $match: { startupId: { $in: ids } } }, { $group: { _id: "$startupId", c: { $sum: "$amount" } } }]),
      Claim.aggregate([{ $match: { giver: { $in: ids } } }, { $group: { _id: "$giver", n: { $sum: 1 } } }]),
      Claim.aggregate([{ $match: { claimer: { $in: ids } } }, { $group: { _id: "$claimer", n: { $sum: 1 } } }]),
      Want.aggregate([{ $match: { startupId: { $in: ids } } }, { $group: { _id: "$startupId", n: { $sum: 1 } } }]),
    ]);
    const byId = (rows) => new Map(rows.map((r) => [String(r._id), r]));
    const owner = new Map(owners.map((u) => [String(u.startupId), u]));
    const seats = new Map();
    for (const r of seatRows) {
      const k = String(r._id.s);
      seats.set(k, { ...(seats.get(k) || {}), [r._id.st]: r.n });
    }
    const bal = byId(balRows), given = byId(givenRows), taken = byId(takenRows), wants = byId(wantRows);
    return res.json(
      startups.map((s) => {
        const k = String(s._id);
        return {
          _id: s._id,
          name: s.name,
          domain: s.domain,
          website: s.website,
          logoUrl: s.logoUrl,
          verified: s.verified,
          status: s.status,
          quality: s.quality,
          plans: (s.plans || []).filter((p) => Number(p.monthlyPrice) > 0).map((p) => ({ name: p.name, monthlyPrice: p.monthlyPrice, currency: p.currency, manual: !!p.manual })),
          reported: s.stats?.reported || 0,
          owner: owner.get(k) ? { _id: owner.get(k)._id, email: owner.get(k).email, role: owner.get(k).role } : null,
          lifetime: !!s.lifetimeAt,
          seats: seats.get(k) || {},
          creditsCents: bal.get(k)?.c || 0,
          claimsGiven: given.get(k)?.n || 0,
          claimsMade: taken.get(k)?.n || 0,
          wants: wants.get(k)?.n || 0,
          joinedAt: s.createdAt,
        };
      })
    );
  } catch (err) {
    console.error("[admin] startups error:", err);
    return res.status(500).json({ error: "Failed to load startups" });
  }
});

/** GET /api/admin/claims?state=: recent claims across the platform. */
router.get("/claims", requireAuth, requireAdmin, async (req, res) => {
  try {
    const q = ["active", "disputed", "done", "refunded"].includes(req.query.state) ? { state: req.query.state } : {};
    const claims = await Claim.find(q).sort({ createdAt: -1 }).limit(300)
      .populate("claimer", "name domain").populate("giver", "name domain").lean();
    return res.json(
      claims.map((c) => ({
        _id: c._id,
        claimer: c.claimer,
        giver: c.giver,
        plan: c.plan,
        months: c.months,
        valueCents: c.valueCents,
        state: c.state,
        report: c.report?.at ? c.report : null,
        reportBy: c.reportBy,
        cureBy: c.cureBy,
        createdAt: c.createdAt,
        settledAt: c.settledAt,
      }))
    );
  } catch (err) {
    return res.status(500).json({ error: "Failed to load claims" });
  }
});

/** POST /api/admin/credits/adjust { domain, amountDollars, note }: manual correction for support. */
router.post("/credits/adjust", requireAuth, requireAdmin, async (req, res) => {
  try {
    const startup = await Startup.findOne({ domain: normalizeDomain(req.body.domain || "") }).lean();
    if (!startup) return res.status(404).json({ error: "No startup with that domain." });
    const cents = Math.round(Number(req.body.amountDollars) * 100);
    if (!cents) return res.status(400).json({ error: "Enter a non-zero amount." });
    await addCredit({ startupId: startup._id, type: "adjust", amount: cents, description: String(req.body.note || "Adjustment by SoloSaaS").slice(0, 200) });
    return res.json({ ok: true, balanceCents: await creditBalance(startup._id) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to adjust credits" });
  }
});

export default router;
