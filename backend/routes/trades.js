import express from "express";
import Trade from "../models/Trade.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { encryptCode, decryptCode } from "../services/crypto.js";
import { calculateSwapFee, recordLedgerTxn } from "../services/fees.js";
import { sendEmail } from "../services/mail.js";

const router = express.Router();

/**
 * GET /api/trades: List trades for user's startup
 */
router.get("/", requireAuth, async (req, res) => {
  try {
    const startupId = req.user.startupId;
    if (!startupId) return res.json([]);

    const trades = await Trade.find({
      $or: [{ fromStartup: startupId }, { toStartup: startupId }],
    })
      .populate("fromStartup", "name domain logoUrl proPrice verified")
      .populate("toStartup", "name domain logoUrl proPrice verified")
      .sort({ updatedAt: -1 })
      .lean();

    return res.json(trades);
  } catch (err) {
    return res.status(500).json({ error: "Failed to load trades" });
  }
});

/**
 * POST /api/trades: Propose new swap
 */
router.post("/", requireAuth, async (req, res) => {
  try {
    const fromId = req.user.startupId;
    const { toStartupId, pitch } = req.body;
    if (!fromId || !toStartupId) {
      return res.status(400).json({ error: "Partner startup required" });
    }
    if (fromId.toString() === toStartupId.toString()) {
      return res.status(400).json({ error: "Cannot trade with your own startup" });
    }

    const fromStartup = await Startup.findById(fromId);
    const toStartup = await Startup.findById(toStartupId);
    if (!fromStartup || !toStartup) {
      return res.status(404).json({ error: "Startup not found" });
    }

    const valFrom = (fromStartup.proPrice?.monthly || 29) * 3;
    const valTo = (toStartup.proPrice?.monthly || 29) * 3;

    const feeFrom = calculateSwapFee(toStartup.proPrice?.monthly || 29, fromStartup);
    const feeTo = calculateSwapFee(fromStartup.proPrice?.monthly || 29, toStartup);

    const inviteDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const trade = await Trade.create({
      fromStartup: fromId,
      toStartup: toStartupId,
      state: "invited",
      terms: {
        daysEach: 90,
        valueFrom: valFrom,
        valueTo: valTo,
        feeFrom,
        feeTo,
        freeFrom: feeFrom === 0,
        freeTo: feeTo === 0,
      },
      pitch: pitch || `Let's swap 90-day Pro plans: ${fromStartup.name} for ${toStartup.name}!`,
      deadlines: {
        inviteBy: inviteDeadline,
      },
      history: [{ state: "invited", at: new Date(), by: fromStartup.name }],
    });

    return res.json(trade);
  } catch (err) {
    console.error("[trades] /post error:", err);
    return res.status(500).json({ error: "Failed to create trade proposal" });
  }
});

/**
 * GET /api/trades/:id: Trade Room state
 */
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id)
      .populate("fromStartup")
      .populate("toStartup");

    if (!trade) {
      return res.status(404).json({ error: "Trade not found" });
    }

    const myStartupId = req.user.startupId?.toString();
    const isFrom = trade.fromStartup._id.toString() === myStartupId;
    const isTo = trade.toStartup._id.toString() === myStartupId;

    if (!isFrom && !isTo && req.user.role !== "admin") {
      return res.status(403).json({ error: "Access denied to this trade room" });
    }

    const myRole = isFrom ? "from" : "to";
    const partnerRole = isFrom ? "to" : "from";

    const json = trade.toObject();

    // Mask encrypted code details unless in revealed or done state
    const isRevealed = ["revealed", "done"].includes(trade.state);

    if (isRevealed) {
      json.partnerCode = decryptCode({
        codeEnc: trade.sides[partnerRole].codeEnc,
        iv: trade.sides[partnerRole].iv,
        tag: trade.sides[partnerRole].tag,
      });
      json.partnerRedeemUrl = trade.sides[partnerRole].redeemUrl;
    } else {
      delete json.sides.from.codeEnc;
      delete json.sides.from.iv;
      delete json.sides.from.tag;
      delete json.sides.to.codeEnc;
      delete json.sides.to.iv;
      delete json.sides.to.tag;
    }

    json.mySubmitted = !!trade.sides[myRole].submittedAt;
    json.partnerSubmitted = !!trade.sides[partnerRole].submittedAt;
    json.myRole = myRole;

    return res.json(json);
  } catch (err) {
    return res.status(500).json({ error: "Failed to load trade" });
  }
});

/**
 * POST /api/trades/:id/accept: Accept trade
 */
router.post("/:id/accept", requireAuth, async (req, res) => {
  try {
    const myId = req.user.startupId?.toString();
    const trade = await Trade.findOne({
      _id: req.params.id,
      toStartup: myId,
      state: "invited",
    });

    if (!trade) {
      return res.status(404).json({ error: "Trade proposal not found" });
    }

    trade.state = "accepted";
    trade.history.push({ state: "accepted", at: new Date() });
    await trade.save();

    return res.json(trade);
  } catch (err) {
    return res.status(500).json({ error: "Failed to accept trade" });
  }
});

/**
 * POST /api/trades/:id/code: Submit blind coupon code
 */
router.post("/:id/code", requireAuth, async (req, res) => {
  try {
    const { code, redeemUrl, confirmed } = req.body;
    if (!code || !confirmed) {
      return res.status(400).json({ error: "Code and 90-day confirmation are required" });
    }

    const myId = req.user.startupId?.toString();
    const trade = await Trade.findById(req.params.id);
    if (!trade) {
      return res.status(404).json({ error: "Trade not found" });
    }

    const isFrom = trade.fromStartup.toString() === myId;
    const isTo = trade.toStartup.toString() === myId;
    if (!isFrom && !isTo) {
      return res.status(403).json({ error: "Not a participant" });
    }

    const myRole = isFrom ? "from" : "to";
    const partnerRole = isFrom ? "to" : "from";

    // Encrypt code with AES-256-GCM
    const encrypted = encryptCode(code);
    trade.sides[myRole] = {
      codeEnc: encrypted.codeEnc,
      iv: encrypted.iv,
      tag: encrypted.tag,
      redeemUrl: redeemUrl || "",
      confirmed: true,
      submittedAt: new Date(),
    };

    // If other side has not submitted, start 72h countdown
    if (!trade.sides[partnerRole].submittedAt) {
      trade.deadlines.codeBy = new Date(Date.now() + 72 * 60 * 60 * 1000);
      trade.state = "codes_in";
      trade.history.push({ state: "code_submitted_one_side", at: new Date() });
    } else {
      // Both submitted -> Simultaneous dual reveal!
      trade.state = "revealed";
      trade.revealedAt = new Date();
      trade.deadlines.reportBy = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48h report window
      trade.history.push({ state: "revealed", at: new Date() });

      // Record fee holds/capture
      if (trade.terms.feeFrom > 0) {
        await recordLedgerTxn({
          startupId: trade.fromStartup,
          type: "fee_capture",
          amount: -(trade.terms.feeFrom * 100),
          tradeId: trade._id,
          description: "Trade swap fee capture",
        });
      }
      if (trade.terms.feeTo > 0) {
        await recordLedgerTxn({
          startupId: trade.toStartup,
          type: "fee_capture",
          amount: -(trade.terms.feeTo * 100),
          tradeId: trade._id,
          description: "Trade swap fee capture",
        });
      }
    }

    await trade.save();
    return res.json({ ok: true, state: trade.state });
  } catch (err) {
    console.error("[trades] /code error:", err);
    return res.status(500).json({ error: "Failed to submit code" });
  }
});

/**
 * POST /api/trades/:id/report: Report invalid code
 */
router.post("/:id/report", requireAuth, async (req, res) => {
  try {
    const { reason, note } = req.body;
    const myId = req.user.startupId;
    const trade = await Trade.findById(req.params.id);
    if (!trade || trade.state !== "revealed") {
      return res.status(400).json({ error: "Cannot report at this trade stage" });
    }

    trade.state = "disputed";
    trade.report = {
      by: myId,
      reason: reason || "Invalid code",
      note: note || "",
      at: new Date(),
    };
    trade.deadlines.cureBy = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h to cure
    trade.history.push({ state: "disputed", at: new Date() });
    await trade.save();

    return res.json({ ok: true, state: trade.state });
  } catch (err) {
    return res.status(500).json({ error: "Failed to submit dispute" });
  }
});

/**
 * POST /api/trades/:id/works: Reporter confirms replacement code works
 */
router.post("/:id/works", requireAuth, async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id);
    if (!trade || trade.state !== "disputed") {
      return res.status(400).json({ error: "Trade not disputed" });
    }

    trade.state = "done";
    trade.report.curedAt = new Date();
    trade.history.push({ state: "done", at: new Date() });
    await trade.save();

    // Increment valid trades on startups
    await Startup.findByIdAndUpdate(trade.fromStartup, {
      $inc: { "stats.completed": 1, "stats.valid": 1 },
      $set: { freeSwapsLeft: 0 },
    });
    await Startup.findByIdAndUpdate(trade.toStartup, {
      $inc: { "stats.completed": 1, "stats.valid": 1 },
      $set: { freeSwapsLeft: 0 },
    });

    return res.json({ ok: true, state: "done" });
  } catch (err) {
    return res.status(500).json({ error: "Failed to mark resolved" });
  }
});

export default router;
