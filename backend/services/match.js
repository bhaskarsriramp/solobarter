import Startup from "../models/Startup.js";
import Match from "../models/Match.js";

/**
 * Calculate bilateral score between two startups A and B
 */
export function calculateFit(startupA, startupB) {
  // Direct offers -> needs intersection
  const aOffers = new Set((startupA.offers || []).map((s) => s.toLowerCase()));
  const bNeeds = new Set(
    [...(startupB.chosenNeeds || []), ...(startupB.needs || [])].map((s) =>
      s.toLowerCase()
    )
  );

  let overlapCount = 0;
  for (const off of aOffers) {
    if (bNeeds.has(off)) overlapCount++;
  }
  const offersFit = Math.min(50, overlapCount * 25);

  // Audience overlap
  let audienceFit = 10;
  const aAudience = (startupA.audience || "").toLowerCase();
  const bAudience = (startupB.audience || "").toLowerCase();
  if (
    aAudience.includes("founder") ||
    aAudience.includes("saas") ||
    bAudience.includes("founder") ||
    bAudience.includes("saas")
  ) {
    audienceFit = 20;
  }

  // Stack fit
  const stackFit = 10;

  // Value balance: (1 - |a.price - b.price| / max(price)) * 15
  const priceA = startupA.proPrice?.monthly || 29;
  const priceB = startupB.proPrice?.monthly || 29;
  const maxPrice = Math.max(priceA, priceB, 1);
  const diff = Math.abs(priceA - priceB);
  const valueFit = Math.max(0, (1 - diff / maxPrice) * 15);

  return Math.round(offersFit + audienceFit + stackFit + valueFit);
}

export function computeBilateralMatch(startupA, startupB) {
  const fitAB = calculateFit(startupA, startupB);
  const fitBA = calculateFit(startupB, startupA);

  const minFit = Math.min(fitAB, fitBA);
  const maxFit = Math.max(fitAB, fitBA);
  const score = Math.round(minFit * 0.8 + maxFit * 0.2);

  // Generate dynamic why line
  const aName = startupA.name;
  const bName = startupB.name;
  const aCategory = startupA.category || "their product";
  const bCategory = startupB.category || "their product";

  const why = `${aName} provides ${aCategory} which fills ${bName}'s roadmap, while ${bName} provides ${bCategory} to accelerate ${aName}.`;

  const chips = [
    ...(startupA.offers || []).slice(0, 2),
    ...(startupB.offers || []).slice(0, 1),
  ];

  return {
    score,
    fitAB,
    fitBA,
    why,
    chips,
  };
}

/**
 * Rescores a startup against all other startups and updates Match collection
 */
export async function rescoreStartupMatches(startupId) {
  const startup = await Startup.findById(startupId);
  if (!startup || startup.status !== "active") return [];

  const candidates = await Startup.find({
    _id: { $ne: startupId },
    status: "active",
  }).lean();

  const results = [];
  for (const other of candidates) {
    // Avoid same domain or self-dealing
    if (other.domain === startup.domain) continue;

    const { score, fitAB, fitBA, why, chips } = computeBilateralMatch(
      startup,
      other
    );

    // Keep pairs ordered (smaller id first)
    const isFirst = startup._id.toString() < other._id.toString();
    const aId = isFirst ? startup._id : other._id;
    const bId = isFirst ? other._id : startup._id;

    const matchDoc = await Match.findOneAndUpdate(
      { a: aId, b: bId },
      {
        score,
        fitAB: isFirst ? fitAB : fitBA,
        fitBA: isFirst ? fitBA : fitAB,
        why,
        chips,
      },
      { upsert: true, new: true }
    );
    results.push(matchDoc);
  }

  return results;
}
