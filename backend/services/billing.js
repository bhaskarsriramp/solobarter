/**
 * What a claim costs in cash, and the Lifetime deal.
 *
 *   Claim fee   10% of the seat's value, $5 minimum, $19 maximum. Charged in rupees in India
 *               at a fixed ₹94 per dollar.
 *   First claim free: a founder's first claim (refunded claims don't count) has no fee.
 *   Lifetime    one payment ($49 / ₹4,600), only 100 sold. No claim fees for up to 10 claims a
 *               calendar month (UTC); claims over that pay the usual fee.
 *
 * Every price is worked out here on the server. The browser only says what it wants to buy.
 */
import Claim from "../models/Claim.js";
import Payment from "../models/Payment.js";

export const USD_TO_INR = 94;
export const FEE = { percent: 10, minCents: 500, maxCents: 1900 };
export const LIFETIME = {
  usd: Number(process.env.LIFETIME_USD || 49),
  inr: Number(process.env.LIFETIME_INR || 4600),
  total: Number(process.env.LIFETIME_TOTAL || 100),
  monthlyClaims: Number(process.env.LIFETIME_MONTHLY_CLAIMS || 10),
};

/** The usual fee for a seat, in cents: 10%, $5 to $19. */
export function listFeeCents(valueCents) {
  const fee = Math.round((Number(valueCents || 0) * FEE.percent) / 100 / 100) * 100;
  return Math.max(FEE.minCents, Math.min(FEE.maxCents, fee));
}

/** Cents → whole rupees at the fixed rate. */
export const inrOf = (usdCents) => Math.round((Number(usdCents || 0) * USD_TO_INR) / 100);

/** A price in the buyer's currency, in whole units (dollars may have cents). */
export const priceIn = (usdCents, currency) => (currency === "INR" ? inrOf(usdCents) : Math.round(usdCents) / 100);

const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
const nextMonthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));

export const isLifetime = (startup) => !!startup?.lifetimeAt;

/** A Lifetime member's claims this month: { member, used, limit, resetsAt }. */
export async function lifetimeUsage(startup) {
  if (!isLifetime(startup)) return { member: false, used: 0, limit: LIFETIME.monthlyClaims, resetsAt: nextMonthStart() };
  const used = await Claim.countDocuments({
    claimer: startup._id,
    feeReason: "lifetime",
    state: { $ne: "refunded" },
    createdAt: { $gte: monthStart() },
  });
  return { member: true, used, limit: LIFETIME.monthlyClaims, resetsAt: nextMonthStart() };
}

/** How many Lifetime deals are left. */
export async function lifetimeStock() {
  const sold = await Payment.countDocuments({ kind: "lifetime", status: "success" });
  return { total: LIFETIME.total, sold, left: Math.max(0, LIFETIME.total - sold) };
}

/** True when this founder has never had a claim that stuck (refunded ones don't count). */
export async function isFirstClaim(startupId) {
  return !(await Claim.exists({ claimer: startupId, state: { $ne: "refunded" } }));
}

/**
 * The fee for one claim: { listCents, dueCents, reason }.
 *   reason "first"    first claim, fee waived
 *   reason "lifetime" Lifetime member under the monthly limit, fee waived
 *   reason "paid"     the usual fee is due
 */
export async function claimFee(startup, valueCents, { first, usage } = {}) {
  const listCents = listFeeCents(valueCents);
  if (first ?? (await isFirstClaim(startup._id))) return { listCents, dueCents: 0, reason: "first" };
  const u = usage || (await lifetimeUsage(startup));
  if (u.member && u.used < u.limit) return { listCents, dueCents: 0, reason: "lifetime" };
  return { listCents, dueCents: listCents, reason: "paid" };
}

/** The Lifetime offer as the buyer sees it. */
export async function lifetimeOffer(currency) {
  const stock = await lifetimeStock();
  return {
    price: currency === "INR" ? LIFETIME.inr : LIFETIME.usd,
    currency,
    monthlyClaims: LIFETIME.monthlyClaims,
    ...stock,
    open: stock.left > 0,
  };
}
