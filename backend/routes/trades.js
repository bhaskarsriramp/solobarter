import express from "express";
import Trade from "../models/Trade.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { encryptCode, decryptCode } from "../services/crypto.js";
import { calculateSwapFee, recordLedgerTxn } from "../services/fees.js";
import { sendEmail } from "../services/mail.js";
import { proposalEmail } from "../services/proposalEmail.js";
import User from "../models/User.js";
import config from "../config.js";
import { swapPlans, planValue, durationsFor } from "../services/plans.js";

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
      .select("-sides.from.codeEnc -sides.from.iv -sides.from.tag -sides.to.codeEnc -sides.to.iv -sides.to.tag")
      .populate("fromStartup", "name domain logoUrl proPrice verified")
      .populate("toStartup", "name domain logoUrl proPrice verified")
      .sort({ updatedAt: -1 })
      .lean();

    const me = startupId.toString();
    return res.json(
      trades.map((t) => {
        const myRole = t.fromStartup?._id?.toString() === me ? "from" : "to";
        const partnerRole = myRole === "from" ? "to" : "from";
        return {
          ...t,
          myRole,
          mySubmitted: !!t.sides?.[myRole]?.submittedAt,
          partnerSubmitted: !!t.sides?.[partnerRole]?.submittedAt,
          reportedByMe: !!t.report?.by && t.report.by.toString() === me,
        };
      })
    );
  } catch (err) {
    return res.status(500).json({ error: "Failed to load trades" });
  }
});

async function notifyProposal({ trade, fromStartup, toStartup, give, get, giveMonths, getMonths }) {
  const users = await User.find({ startupId: toStartup._id, emailVerifiedAt: { $ne: null } }).select("email").lean();
  if (!users.length) return;
  const lc = (a) => (a || []).map((x) => String(x).toLowerCase());
  const theirNeeds = new Set(lc([...(toStartup.chosenNeeds || []), ...(toStartup.needs || [])]));
  const mail = proposalEmail({
    to: { name: toStartup.name },
    from: { name: fromStartup.name, tagline: fromStartup.tagline },
    get: { plan: give.name, months: giveMonths, monthlyPrice: give.monthlyPrice, currency: give.currency, features: give.features },
    give: { plan: get.name, months: getMonths, monthlyPrice: get.monthlyPrice, currency: get.currency },
    helpsWith: (fromStartup.offers || []).filter((o) => theirNeeds.has(String(o).toLowerCase())),
    link: `${(config.appUrl || "https://solosaas.co").replace(/\/$/, "")}/proposals/${trade._id}`,
    respondBy: trade.deadlines.inviteBy,
  });
  for (const u of users) {
    await sendEmail({ to: u.email, ...mail, template: "proposal", ref: String(trade._id), sender: "proposals" });
  }
}

/**
 * POST /api/trades: Propose new swap
 */
router.post("/", requireAuth, (req, res) =>
  res.status(410).json({ error: "Swaps have moved to the Credit Pool. Claim a seat from Explore instead." })
);

/** The old proposal flow, kept for reference; no longer reachable. */
router.post("/__retired", requireAuth, async (req, res) => {
  try {
    const fromId = req.user.startupId;
    const { toStartupId, givePlan, getPlan } = req.body;
    const giveMonths = Number(req.body.giveMonths) || 3;
    const getMonths = Number(req.body.getMonths) || 3;
    if (!fromId || !toStartupId) {
      return res.status(400).json({ error: "Partner startup required" });
    }
    if (fromId.toString() === toStartupId.toString()) {
      return res.status(400).json({ error: "Cannot trade with your own startup" });
    }

    const fromStartup = await Startup.findById(fromId);
    const toStartup = await Startup.findById(toStartupId).catch(() => null);
    if (!fromStartup || !toStartup) {
      return res.status(404).json({ error: "Startup not found" });
    }
    if (!fromStartup.verified) {
      return res.status(403).json({ error: "Verify your work email to propose swaps." });
    }

    // Only plans that really exist on each site can be offered.
    const give = swapPlans(fromStartup).find((p) => p.name === givePlan);
    const get = swapPlans(toStartup).find((p) => p.name === getPlan);
    if (!give || !get) {
      return res.status(400).json({ error: "Pick one of your plans and one of theirs." });
    }

    const open = await Trade.findOne({
      $or: [
        { fromStartup: fromId, toStartup: toStartupId },
        { fromStartup: toStartupId, toStartup: fromId },
      ],
      state: { $in: ["invited", "accepted", "fee_cleared", "codes_in", "revealed", "disputed"] },
    }).select("_id");
    if (open) {
      return res.status(409).json({ error: `You already have an open swap with ${toStartup.name}.`, tradeId: open._id });
    }

    // Each side's length must be one that startup can give (longer than its own free trial).
    if (!durationsFor(fromStartup).includes(giveMonths) || !durationsFor(toStartup).includes(getMonths)) {
      return res.status(400).json({ error: "Pick one of the lengths shown." });
    }

    const valFrom = planValue(give, giveMonths);
    const valTo = planValue(get, getMonths);

    // Fees are worked out later; nothing is charged at proposal time.
    const feeFrom = calculateSwapFee(get.monthlyPrice, fromStartup);
    const feeTo = calculateSwapFee(give.monthlyPrice, toStartup);

    const inviteDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const trade = await Trade.create({
      fromStartup: fromId,
      toStartup: toStartupId,
      state: "invited",
      terms: {
        daysEach: getMonths * 30,
        monthsFrom: giveMonths,
        monthsTo: getMonths,
        valueFrom: valFrom,
        valueTo: valTo,
        feeFrom,
        feeTo,
        freeFrom: feeFrom === 0,
        freeTo: feeTo === 0,
        planFrom: { name: give.name, monthlyPrice: give.monthlyPrice, currency: give.currency },
        planTo: { name: get.name, monthlyPrice: get.monthlyPrice, currency: get.currency },
      },
      pitch: "",
      deadlines: {
        inviteBy: inviteDeadline,
      },
      history: [{ state: "invited", at: new Date(), by: fromStartup.name }],
    });

    // Tell the other founder (doesn't hold up the response; a mail failure never undoes the proposal).
    notifyProposal({ trade, fromStartup, toStartup, give, get, giveMonths, getMonths }).catch((e) =>
      console.error("[trades] proposal email failed:", e.message)
    );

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
    }
    // Encrypted values never leave the server (the partner code above is the only plain one).
    for (const side of ["from", "to"]) {
      delete json.sides[side].codeEnc;
      delete json.sides[side].iv;
      delete json.sides[side].tag;
    }

    json.mySubmitted = !!trade.sides[myRole].submittedAt;
    json.partnerSubmitted = !!trade.sides[partnerRole].submittedAt;
    json.myRole = myRole;
    json.reportedByMe = !!trade.report?.by && trade.report.by.toString() === myStartupId;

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

    // Replacement code after a report: only the reported side, only while disputed.
    if (trade.state === "disputed") {
      if (!trade.report?.by || trade.report.by.toString() === myId) {
        return res.status(400).json({ error: "Waiting for the other founder to send a new code." });
      }
      const enc = encryptCode(code);
      trade.sides[myRole].codeEnc = enc.codeEnc;
      trade.sides[myRole].iv = enc.iv;
      trade.sides[myRole].tag = enc.tag;
      if (redeemUrl) trade.sides[myRole].redeemUrl = redeemUrl;
      trade.sides[myRole].submittedAt = new Date();
      trade.report.replacedAt = new Date();
      trade.history.push({ state: "code_replaced", at: new Date() });
      await trade.save();
      return res.json({ ok: true, state: trade.state });
    }

    if (!["accepted", "codes_in"].includes(trade.state)) {
      return res.status(400).json({ error: "Codes can only be added after the swap is accepted." });
    }
    if (trade.sides[myRole].submittedAt) {
      return res.status(400).json({ error: "You already added your code." });
    }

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
    const me = myId?.toString();
    if (![trade.fromStartup.toString(), trade.toStartup.toString()].includes(me)) {
      return res.status(403).json({ error: "Not a participant" });
    }
    if (trade.deadlines?.reportBy && trade.deadlines.reportBy < new Date()) {
      return res.status(400).json({ error: "The 48-hour window to report this code has closed." });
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
    if (trade.report?.by?.toString() !== req.user.startupId?.toString()) {
      return res.status(403).json({ error: "Only the founder who reported can confirm." });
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

/**
 * POST /api/trades/:id/decline: the invited startup says no
 */
router.post("/:id/decline", requireAuth, async (req, res) => {
  try {
    const trade = await Trade.findOne({ _id: req.params.id, toStartup: req.user.startupId, state: "invited" });
    if (!trade) return res.status(404).json({ error: "Proposal not found" });
    trade.state = "cancelled";
    trade.history.push({ state: "declined", at: new Date() });
    await trade.save();
    return res.json({ ok: true, state: trade.state });
  } catch (err) {
    return res.status(500).json({ error: "Failed to decline" });
  }
});

/**
 * POST /api/trades/:id/cancel: the proposer withdraws before it's accepted
 */
router.post("/:id/cancel", requireAuth, async (req, res) => {
  try {
    const trade = await Trade.findOne({ _id: req.params.id, fromStartup: req.user.startupId, state: "invited" });
    if (!trade) return res.status(404).json({ error: "Proposal not found" });
    trade.state = "cancelled";
    trade.history.push({ state: "withdrawn", at: new Date() });
    await trade.save();
    return res.json({ ok: true, state: trade.state });
  } catch (err) {
    return res.status(500).json({ error: "Failed to cancel" });
  }
});

export default router;
