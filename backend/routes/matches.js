import express from "express";
import Match from "../models/Match.js";
import Startup from "../models/Startup.js";
import Trade from "../models/Trade.js";
import { requireAuth } from "./auth.js";
import { rescoreStartupMatches } from "../services/match.js";
import { swapPlans, durationsFor } from "../services/plans.js";
import { poolInfoFor } from "../services/credits.js";
import { hiddenStartupIds } from "../services/hidden.js";

/**
 * Attach Credit Pool info (seats left, cheapest offer, paused) to each card's partner, and
 * keep only startups with at least one seat that can be claimed right now: a startup with no
 * live seats (or paused at the credit ceiling) is no use to the founder browsing.
 */
async function withPool(cards) {
  const info = await poolInfoFor(cards.map((c) => c.partner._id));
  for (const c of cards) c.partner.pool = info.get(String(c.partner._id)) || { seatsLeft: 0, offers: [], fromCents: null, paused: false };
  return cards.filter((c) => c.partner.pool.seatsLeft > 0);
}

const router = express.Router();

const lc = (a) => (a || []).map((x) => String(x).toLowerCase());

/** What each side brings the other: overlap of one side's offers with the other's needs. */
function fit(me, partner) {
  const myNeeds = new Set(lc([...(me.chosenNeeds || []), ...(me.needs || [])]));
  const theirNeeds = new Set(lc([...(partner.chosenNeeds || []), ...(partner.needs || [])]));
  return {
    theyGiveYou: (partner.offers || []).filter((o) => myNeeds.has(String(o).toLowerCase())),
    youGiveThem: (me.offers || []).filter((o) => theirNeeds.has(String(o).toLowerCase())),
  };
}

function publicProfile(s) {
  return {
    _id: s._id,
    name: s.name,
    domain: s.domain,
    website: s.website || `https://${s.domain}`,
    logoUrl: s.logoUrl,
    tagline: s.tagline,
    description: s.description,
    category: s.category,
    audience: s.audience,
    offers: s.offers,
    needs: [...new Set([...(s.chosenNeeds || []), ...(s.needs || [])])],
    verified: s.verified,
    freeTrialDays: s.freeTrialDays || null,
    stats: s.stats,
    // For the card's "You get" box: each paid plan's top features, and the product's own
    // features as a fallback when a plan lists none.
    features: (s.features || []).filter(Boolean).slice(0, 3),
    planFeatures: Object.fromEntries(swapPlans(s).map((p) => [p.name, p.features.slice(0, 3)])),
  };
}

/**
 * GET /api/matches/with/:startupId: both sides' real plans, for the propose page
 */
router.get("/with/:startupId", requireAuth, async (req, res) => {
  try {
    const myId = req.user.startupId;
    if (!myId) return res.status(400).json({ error: "Add your startup first." });
    if (String(myId) === String(req.params.startupId)) return res.status(400).json({ error: "That's your own startup." });
    const [me, partner] = await Promise.all([Startup.findById(myId).lean(), Startup.findById(req.params.startupId).lean().catch(() => null)]);
    if (!me || !partner) return res.status(404).json({ error: "Startup not found." });

    const open = await Trade.findOne({
      $or: [
        { fromStartup: myId, toStartup: partner._id },
        { fromStartup: partner._id, toStartup: myId },
      ],
      state: { $in: ["invited", "accepted", "fee_cleared", "codes_in", "revealed", "disputed"] },
    })
      .select("_id")
      .lean();

    return res.json({
      me: { ...publicProfile(me), plans: swapPlans(me), durations: durationsFor(me) },
      partner: { ...publicProfile(partner), plans: swapPlans(partner), durations: durationsFor(partner) },
      ...fit(me, partner),
      openTradeId: open?._id || null,
    });
  } catch (err) {
    console.error("[matches] /with error:", err);
    return res.status(500).json({ error: "Failed to load this startup" });
  }
});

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

    const hidden = new Set((await hiddenStartupIds()).map(String));
    const cards = matches
      .filter((m) => m.a && m.b)
      // Never show an admin's startup (e.g. SoloSaaS) as a partner.
      .filter((m) => !hidden.has(String(m.a._id.toString() === startupId.toString() ? m.b._id : m.a._id)))
      .map((m) => {
        const isA = m.a._id.toString() === startupId.toString();
        const partner = isA ? m.b : m.a;
        const plans = swapPlans(partner);
        return {
          matchId: m._id,
          score: m.score, // used for ordering only; not shown
          ...fit(myStartup, partner),
          partner: {
            ...publicProfile(partner),
            planCount: plans.length,
            fromPrice: plans[0] ? { monthly: plans[0].monthlyPrice, currency: plans[0].currency } : null,
          },
        };
      });

    return res.json(await withPool(cards));
  } catch (err) {
    console.error("[matches] / error:", err);
    return res.status(500).json({ error: "Failed to load matches" });
  }
});

/** Card shape shared by Recently added / Browse all (same as a match card, minus the match). */
function discoverCard(me, s) {
  const plans = swapPlans(s);
  return {
    matchId: `s-${s._id}`,
    ...fit(me, s),
    partner: {
      ...publicProfile(s),
      planCount: plans.length,
      fromPrice: plans[0] ? { monthly: plans[0].monthlyPrice, currency: plans[0].currency } : null,
    },
  };
}

/**
 * GET /api/matches/discover: newest startups and the full directory (for category browsing)
 */
router.get("/discover", requireAuth, async (req, res) => {
  try {
    const myId = req.user.startupId;
    const me = myId ? await Startup.findById(myId).lean() : null;
    if (!me) return res.json({ recent: [], all: [] });

    const hidden = await hiddenStartupIds();
    const list = await Startup.find({ status: "active", _id: { $nin: [me._id, ...hidden] } })
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();

    const cards = await withPool(list.map((s) => discoverCard(me, s)));
    return res.json({ recent: cards.slice(0, 24), all: [...cards].sort((a, b) => a.partner.name.localeCompare(b.partner.name)) });
  } catch (err) {
    console.error("[matches] /discover error:", err);
    return res.status(500).json({ error: "Failed to load startups" });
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
