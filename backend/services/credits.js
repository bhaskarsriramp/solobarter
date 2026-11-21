import mongoose from "mongoose";
import config from "../config.js";
import CreditTxn from "../models/CreditTxn.js";
import Seat from "../models/Seat.js";
import Startup from "../models/Startup.js";

const oid = (id) => new mongoose.Types.ObjectId(String(id));

/** Credit balance in cents (sum of the ledger; holds count as already spent). */
export async function creditBalance(startupId) {
  if (!startupId) return 0;
  const [row] = await CreditTxn.aggregate([{ $match: { startupId: oid(startupId) } }, { $group: { _id: null, total: { $sum: "$amount" } } }]);
  return row?.total || 0;
}

/** Balances for many startups at once: Map(id -> cents). */
export async function creditBalances(ids) {
  if (!ids.length) return new Map();
  const rows = await CreditTxn.aggregate([
    { $match: { startupId: { $in: ids.map(oid) } } },
    { $group: { _id: "$startupId", total: { $sum: "$amount" } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.total]));
}

export async function addCredit({ startupId, type, amount, claimId = null, description = "" }) {
  return CreditTxn.create({ startupId, type, amount, claimId, description, at: new Date() });
}

/** A seller stops accepting claims once their balance reaches the ceiling. */
export const isPaused = (balanceCents) => balanceCents >= config.pool.ceilingCents;

/** Value of a seat in cents. */
export const seatValueCents = (monthlyPrice, months) => Math.round(Number(monthlyPrice) * months * 100);

/**
 * Cash fee the claimer pays SoloSaaS: 10% of the value, $3 minimum, $19 maximum (in cents).
 * Free with an active Founding Pass.
 */
export function claimFeeCents(valueCents, startup) {
  if (startup?.passUntil && new Date(startup.passUntil) > new Date()) return 0;
  const fee = Math.round((valueCents * 0.1) / 100) * 100;
  return Math.max(300, Math.min(1900, fee));
}

/**
 * Claimable offers per startup: approved seats grouped by plan + length.
 * Returns Map(startupId -> { seatsLeft, offers: [{ planName, monthlyPrice, currency, months, valueCents, seatsLeft }] }).
 */
export async function offersFor(ids) {
  if (!ids.length) return new Map();
  const rows = await Seat.aggregate([
    { $match: { startupId: { $in: ids.map(oid) }, status: "approved" } },
    {
      $group: {
        _id: { s: "$startupId", plan: "$plan.name", months: "$months" },
        monthlyPrice: { $first: "$plan.monthlyPrice" },
        currency: { $first: "$plan.currency" },
        valueCents: { $first: "$valueCents" },
        seatsLeft: { $sum: 1 },
      },
    },
  ]);
  const out = new Map();
  for (const r of rows) {
    const key = String(r._id.s);
    const entry = out.get(key) || { seatsLeft: 0, offers: [] };
    entry.seatsLeft += r.seatsLeft;
    entry.offers.push({
      planName: r._id.plan,
      months: r._id.months,
      monthlyPrice: r.monthlyPrice,
      currency: r.currency || "USD",
      valueCents: r.valueCents,
      seatsLeft: r.seatsLeft,
    });
    out.set(key, entry);
  }
  for (const e of out.values()) e.offers.sort((a, b) => a.valueCents - b.valueCents);
  return out;
}

/**
 * Pool details to attach to startup cards: seats left, cheapest offer, paused.
 * Returns Map(startupId -> { seatsLeft, offers, fromCents, paused }).
 */
export async function poolInfoFor(ids) {
  const [offers, balances] = await Promise.all([offersFor(ids), creditBalances(ids)]);
  const out = new Map();
  for (const id of ids.map(String)) {
    const o = offers.get(id) || { seatsLeft: 0, offers: [] };
    const paused = isPaused(balances.get(id) || 0);
    out.set(id, { seatsLeft: paused ? 0 : o.seatsLeft, offers: paused ? [] : o.offers, fromCents: o.offers[0]?.valueCents || null, paused });
  }
  return out;
}

/** Where a founder stands in the pool: can they claim yet? */
export async function enrollment(startupId) {
  const counts = await Seat.aggregate([{ $match: { startupId: oid(startupId) } }, { $group: { _id: "$status", n: { $sum: 1 } } }]);
  const by = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  const approved = by.approved || 0;
  const given = by.claimed || 0;
  const pending = by.pending || 0;
  return {
    // A founder may claim once at least one of their seats has passed review.
    enrolled: approved + given > 0,
    approved,
    pending,
    rejected: by.rejected || 0,
    given,
  };
}

export async function poolSummary(startupId) {
  const [balanceCents, enroll] = await Promise.all([creditBalance(startupId), enrollment(startupId)]);
  return {
    enabled: config.pool.enabled,
    balanceCents,
    floorCents: config.pool.floorCents,
    ceilingCents: config.pool.ceilingCents,
    paused: isPaused(balanceCents),
    ...enroll,
  };
}

/** Bump completed-swap stats on both startups. */
export async function countCompleted(claim) {
  await Startup.updateMany({ _id: { $in: [claim.claimer, claim.giver] } }, { $inc: { "stats.completed": 1, "stats.valid": 1 } });
}
