import express from "express";
import User from "../models/User.js";
import Startup from "../models/Startup.js";
import Trade from "../models/Trade.js";
import WalletTxn from "../models/WalletTxn.js";
import Ban from "../models/Ban.js";
import { requireAuth } from "./auth.js";
import { normalizeDomain } from "../services/emailAuth.js";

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

export default router;
