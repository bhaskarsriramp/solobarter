import express from "express";
import Match from "../models/Match.js";
import Startup from "../models/Startup.js";
import Trade from "../models/Trade.js";
import { requireAuth } from "./auth.js";
import { rescoreStartupMatches } from "../services/match.js";
import { swapPlans, durationsFor } from "../services/plans.js";
import { enrollment, poolInfoFor } from "../services/credits.js";
import Want from "../models/Want.js";
import Claim from "../models/Claim.js";
import { termEndsAt } from "../services/claims.js";
import { hiddenStartupIds } from "../services/hidden.js";
import { isSampleDomain } from "../services/samples.js";

/**
 * Attach Credit Pool info to each card, shaped by who is looking.
 *
 * - A founder who hasn't got an approved seat yet sees every startup that has joined, locked:
 *   seat counts only. Plans, lengths, features and prices are removed here on the server, so
 *   the blur on the card can't be read around. Cards with live seats come first.
 * - An enrolled founder sees startups with claimable seats, plus (where comingSoon is asked
 *   for) startups that haven't offered seats yet, with how many founders want them.
 * - A startup the viewer has a claim from (still within its plan length) shows as "Claimed",
 *   in every list, even with no seats left, and goes to the end of the list.
 * Startups paused at the credit ceiling are left out for everyone.
 */
async function withPool(cards, viewer, { comingSoon = false } = {}) {
  const ids = cards.map((c) => c.partner._id);
  const [info, wantRows, mine, myClaims] = await Promise.all([
    poolInfoFor(ids),
    Want.aggregate([{ $match: { startupId: { $in: ids } } }, { $group: { _id: "$startupId", n: { $sum: 1 } } }]),
    viewer.id ? Want.find({ by: viewer.id, startupId: { $in: ids } }).select("startupId").lean() : [],
    viewer.id
      ? Claim.find({ claimer: viewer.id, giver: { $in: ids }, state: { $in: ["active", "disputed", "done"] }, "lapse.status": { $ne: "refunded" } })
          .select("giver state plan months createdAt")
          .sort({ createdAt: -1 })
          .lean()
      : [],
  ]);
  const wants = new Map(wantRows.map((r) => [String(r._id), r.n]));
  const wantedByMe = new Set(mine.map((w) => String(w.startupId)));
  // The newest claim per startup, while its plan is still running (after that the card is claimable again).
  const claimedFrom = new Map();
  const now = Date.now();
  for (const cl of myClaims) {
    const g = String(cl.giver);
    if (claimedFrom.has(g)) continue;
    const endsAt = termEndsAt(cl);
    if (cl.state === "done" && endsAt.getTime() < now) continue;
    claimedFrom.set(g, { claimId: cl._id, state: cl.state, planName: cl.plan?.name || "", months: cl.months, endsAt });
  }

  const out = [];
  for (const c of cards) {
    const id = String(c.partner._id);
    const p = info.get(id) || { seatsLeft: 0, offers: [], fromCents: null, paused: false };
    if (p.paused) continue;
    const soon = p.seatsLeft === 0;

    if (!viewer.enrolled) {
      c.partner.pool = { locked: true }; // nothing about the seats, not even how many
      c._soon = soon;
      delete c.partner.features;
      delete c.partner.planFeatures;
      delete c.partner.fromPrice;
      delete c.partner.planCount;
      // No website either until they unlock: some listings are samples.
      delete c.partner.domain;
      delete c.partner.website;
      out.push(c);
      continue;
    }
    const claimed = claimedFrom.get(id);
    if (claimed) {
      c.partner.pool = { claimed, seatsLeft: p.seatsLeft, offers: [] };
      out.push(c);
      continue;
    }
    if (soon && !comingSoon) continue;
    c.partner.pool = soon ? { comingSoon: true, seatsLeft: 0, offers: [], wantCount: wants.get(id) || 0, wantedByMe: wantedByMe.has(id) } : p;
    out.push(c);
  }
  // Claimable first, "coming soon" next, already claimed last (stable, so each list keeps its own order otherwise).
  out.sort((a, b) => late(a) - late(b));
  for (const c of out) delete c._soon;
  return out;
}

/** Claimable first (0), "coming soon" next (1), already claimed last (2). */
const late = (c) => (c.partner.pool?.claimed ? 2 : Number(c._soon ?? c.partner.pool?.seatsLeft === 0));

/** Who is browsing: can they see seat details yet? */
async function viewerOf(startupId) {
  if (!startupId) return { id: null, enrolled: false };
  const s = await Startup.findById(startupId).select("verified").lean();
  const e = await enrollment(startupId);
  return { id: startupId, enrolled: !!s?.verified && e.enrolled };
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
    // Sample startups never show a website (their names are made up).
    domain: isSampleDomain(s.domain) ? "" : s.domain,
    website: isSampleDomain(s.domain) ? "" : s.website || `https://${s.domain}`,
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

    return res.json(await withPool(cards, await viewerOf(startupId)));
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

    const cards = await withPool(list.map((s) => discoverCard(me, s)), await viewerOf(me._id), { comingSoon: true });
    // Browse all: A to Z within each group, so claimed startups still come after the ones you can claim.
    const all = [...cards].sort((a, b) => late(a) - late(b) || a.partner.name.localeCompare(b.partner.name));
    return res.json({ recent: cards.slice(0, 24), all });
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
