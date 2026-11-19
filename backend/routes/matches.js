import express from "express";
import Match from "../models/Match.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { calculateSwapFee } from "../services/fees.js";
import { rescoreStartupMatches } from "../services/match.js";

const router = express.Router();

/**
 * GET /api/matches: Get ranked matches for authenticated founder's startup
 */
router.get("/", requireAuth, async (req, res) => {
  try {
    const startupId = req.user.startupId;
    if (!startupId) {
      return res.json([]);
    }

    const myStartup = await Startup.findById(startupId);
    if (!myStartup) return res.json([]);

    // Check if matches exist, if not run match engine
    let matches = await Match.find({
      $or: [{ a: startupId }, { b: startupId }],
      dismissedBy: { $ne: startupId },
    })
      .populate("a")
      .populate("b")
      .sort({ score: -1 })
      .limit(30)
      .lean();

    if (matches.length === 0) {
      await rescoreStartupMatches(startupId);
      matches = await Match.find({
        $or: [{ a: startupId }, { b: startupId }],
        dismissedBy: { $ne: startupId },
      })
        .populate("a")
        .populate("b")
        .sort({ score: -1 })
        .limit(30)
        .lean();
    }

    const cards = matches.map((m) => {
      const isA = m.a._id.toString() === startupId.toString();
      const partner = isA ? m.b : m.a;
      const myMonthly = myStartup.proPrice?.monthly || 29;
      const partnerMonthly = partner.proPrice?.monthly || 29;

      const myThreeMonthValue = myMonthly * 3;
      const partnerThreeMonthValue = partnerMonthly * 3;
      const myFee = calculateSwapFee(partnerMonthly, myStartup);

      return {
        matchId: m._id,
        score: m.score,
        why: m.why,
        chips: m.chips || [],
        partner: {
          _id: partner._id,
          name: partner.name,
          domain: partner.domain,
          logoUrl: partner.logoUrl,
          tagline: partner.tagline,
          category: partner.category,
          offers: partner.offers,
          needs: partner.needs,
          verified: partner.verified,
          proPrice: partner.proPrice,
          stats: partner.stats,
        },
        tradeValue: {
          youGive: myThreeMonthValue,
          youGet: partnerThreeMonthValue,
          yourFee: myFee,
          isFirstFree: myStartup.freeSwapsLeft > 0,
        },
      };
    });

    return res.json(cards);
  } catch (err) {
    console.error("[matches] / error:", err);
    return res.status(500).json({ error: "Failed to load matches" });
  }
});

/**
 * POST /api/matches/:id/dismiss: Hide match
 */
router.post("/:id/dismiss", requireAuth, async (req, res) => {
  try {
    const startupId = req.user.startupId;
    await Match.findByIdAndUpdate(req.params.id, {
      $addToSet: { dismissedBy: startupId },
    });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to dismiss match" });
  }
});

export default router;
