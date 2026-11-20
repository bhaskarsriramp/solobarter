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
      // Only real prices read from the sites; null when a site shows no monthly plan.
      const myMonthly = myStartup.proPrice?.monthly || null;
      const partnerMonthly = partner.proPrice?.monthly || null;
      const freeSwap = myStartup.freeSwapsLeft > 0 || (myStartup.passUntil && new Date(myStartup.passUntil) > new Date());

      // What each side brings the other (overlap of offers and needs).
      const lc = (a) => (a || []).map((x) => String(x).toLowerCase());
      const myNeeds = new Set(lc([...(myStartup.chosenNeeds || []), ...(myStartup.needs || [])]));
      const theirNeeds = new Set(lc([...(partner.chosenNeeds || []), ...(partner.needs || [])]));
      const theyGiveYou = (partner.offers || []).filter((o) => myNeeds.has(String(o).toLowerCase()));
      const youGiveThem = (myStartup.offers || []).filter((o) => theirNeeds.has(String(o).toLowerCase()));

      return {
        matchId: m._id,
        score: m.score, // used for ordering only; not shown
        theyGiveYou,
        youGiveThem,
        partner: {
          _id: partner._id,
          name: partner.name,
          domain: partner.domain,
          website: partner.website || `https://${partner.domain}`,
          logoUrl: partner.logoUrl,
          tagline: partner.tagline,
          description: partner.description,
          category: partner.category,
          audience: partner.audience,
          offers: partner.offers,
          needs: partner.needs,
          verified: partner.verified,
          proPrice: partner.proPrice,
          stats: partner.stats,
        },
        tradeValue: {
          youGive: myMonthly ? Math.round(myMonthly * 3) : null,
          youGet: partnerMonthly ? Math.round(partnerMonthly * 3) : null,
          yourFee: freeSwap ? 0 : partnerMonthly ? calculateSwapFee(partnerMonthly, myStartup) : null,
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
