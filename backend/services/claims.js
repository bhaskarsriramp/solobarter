import Claim from "../models/Claim.js";
import Seat from "../models/Seat.js";
import Startup from "../models/Startup.js";
import { addCredit, countCompleted, creditBalance, isPaused } from "./credits.js";
import { recordLedgerTxn } from "./fees.js";
import { notifyCreditsEarned, notifyRefunded, notifyLapseRefunded } from "./poolEmails.js";

export const REPORT_HOURS = 24;
export const CURE_HOURS = 24;
export const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

/**
 * Settle a claim: the claimer's hold becomes a spend and the giver earns the credits.
 * Safe to call twice (only one caller can move the claim out of active/disputed).
 */
export async function settleClaim(claimId, by = "system", { confirmed = false } = {}) {
  const now = new Date();
  const claim = await Claim.findOneAndUpdate(
    { _id: claimId, state: { $in: ["active", "disputed"] } },
    { $set: { state: "done", settledAt: now }, $push: { history: { state: "done", at: now, by } } },
    { new: true }
  );
  if (!claim) return null;

  const [claimer, giver] = await Promise.all([Startup.findById(claim.claimer).lean(), Startup.findById(claim.giver).lean()]);
  const what = `${claim.months} mo ${giver?.name || "seat"} ${claim.plan?.name || ""}`.trim();
  await addCredit({ startupId: claim.claimer, type: "release", amount: claim.valueCents, claimId: claim._id, description: `Hold released: ${what}` });
  await addCredit({ startupId: claim.claimer, type: "spend", amount: -claim.valueCents, claimId: claim._id, description: `Claimed ${what}` });
  await addCredit({ startupId: claim.giver, type: "earn", amount: claim.valueCents, claimId: claim._id, description: `${claimer?.name || "A founder"} claimed ${what}` });
  await countCompleted(claim);

  if (giver) {
    const balanceCents = await creditBalance(giver._id);
    notifyCreditsEarned(claim, giver, { paused: isPaused(balanceCents), confirmed, claimerName: claimer?.name || "", balanceCents });
  }
  return claim;
}

/**
 * Refund a disputed claim whose code was never fixed: the claimer's hold is released,
 * any cash fee is returned, and the bad seat is marked rejected.
 */
export async function refundClaim(claimId, by = "system") {
  const now = new Date();
  const claim = await Claim.findOneAndUpdate(
    { _id: claimId, state: "disputed" },
    { $set: { state: "refunded", settledAt: now }, $push: { history: { state: "refunded", at: now, by } } },
    { new: true }
  );
  if (!claim) return null;

  const giver = await Startup.findById(claim.giver).lean();
  await addCredit({
    startupId: claim.claimer,
    type: "release",
    amount: claim.valueCents,
    claimId: claim._id,
    description: `Refund: ${giver?.name || "seat"} code didn't work`,
  });
  if (claim.feeCents > 0 && !claim.feeWaived) {
    await recordLedgerTxn({ startupId: claim.claimer, type: "refund", amount: claim.feeCents, description: "Fee refund: code didn't work" });
  }
  await Seat.updateOne({ _id: claim.seat }, { $set: { status: "rejected", rejectReason: "Reported as not working" } });
  await Startup.updateOne({ _id: claim.giver }, { $inc: { "stats.reported": 1 } });
  await holdClaims(claim.giver, "A code you gave didn't work and no working code was sent in time.", { by, claimId: claim._id });

  const claimer = await Startup.findById(claim.claimer).lean();
  if (claimer && giver) notifyRefunded(claim, claimer, giver);
  return claim;
}

/* ───────────── Claiming paused for founders with unresolved reports ───────────── */

/**
 * Why this founder can't claim right now, or null if they can.
 *  - "reported": someone reported a code or seat they gave, and it's inside its fix window.
 *    Lifts by itself once they send a working code / restore access (or the window ends).
 *  - "hold": a report was never fixed, or SoloSaaS paused them. Only an admin lifts it.
 */
export async function claimBlock(startupId) {
  const [me, open] = await Promise.all([
    Startup.findById(startupId).select("claimHold").lean(),
    Claim.find({ giver: startupId, $or: [{ state: "disputed" }, { state: "done", "lapse.status": "open" }] })
      .populate("claimer", "name")
      .select("claimer state plan months cureBy lapse")
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean(),
  ]);
  if (me?.claimHold?.on) return { kind: "hold", reason: me.claimHold.reason || "", at: me.claimHold.at };
  if (open.length) {
    return {
      kind: "reported",
      claims: open.map((c) => ({
        _id: c._id,
        claimer: c.claimer?.name || "A founder",
        what: c.state === "disputed" ? "code" : "seat",
        plan: c.plan?.name || "",
        months: c.months,
        fixBy: c.state === "disputed" ? c.cureBy : c.lapse?.restoreBy || null,
      })),
    };
  }
  return null;
}

/** Pause claiming for a founder whose reported code or seat was never fixed. Admins lift it. */
export async function holdClaims(startupId, reason, { by = "system", claimId = null } = {}) {
  await Startup.updateOne({ _id: startupId }, { $set: { claimHold: { on: true, reason, at: new Date(), by, claimId } } });
}

/* ───────────── Seat stopped working later in the plan ───────────── */

export const LAPSE_RESTORE_HOURS = 72; // the giver's time to restore access
export const LAPSE_GRACE_DAYS = 7; // reports still accepted this long after the plan should have ended
const DAY_MS = 24 * 3600 * 1000;
const MONTH_MS = 30 * DAY_MS;

/** When the claimed plan should end (claimed + months, a month counted as 30 days). */
export const termEndsAt = (claim) => new Date(new Date(claim.createdAt).getTime() + claim.months * MONTH_MS);

/** Months the claimer didn't get to use if access stopped at `at`. The month it stopped in counts as unused. */
export function unusedMonths(claim, at = new Date()) {
  const used = Math.floor((new Date(at).getTime() - new Date(claim.createdAt).getTime()) / MONTH_MS);
  return Math.max(0, Math.min(claim.months, claim.months - Math.max(0, used)));
}

/** Credits for those months, a share of what the claimer paid. */
export const lapseRefundCents = (claim, at = new Date()) => Math.round((claim.valueCents * unusedMonths(claim, at)) / claim.months);

/** Whether the claimer can report now: the claim is done, the plan hasn't ended (plus a grace week), and nothing is pending. */
export function canReportLapse(claim, now = new Date()) {
  if (claim.state !== "done") return false;
  if (["open", "refunded", "dismissed"].includes(claim.lapse?.status)) return false;
  if (now.getTime() > termEndsAt(claim).getTime() + LAPSE_GRACE_DAYS * DAY_MS) return false;
  return unusedMonths(claim, now) > 0;
}

/**
 * Refund the unused months of a seat that stopped working: the claimer gets those credits back and the
 * giver gives back what they earned for them. Safe to call twice (only one caller moves it out of open/restored).
 */
export async function refundLapse(claimId, by = "system") {
  const now = new Date();
  const current = await Claim.findOne({ _id: claimId, state: "done", "lapse.status": { $in: ["open", "restored"] } }).lean();
  if (!current) return null;
  const months = unusedMonths(current, current.lapse.at || now);
  const cents = lapseRefundCents(current, current.lapse.at || now);
  const claim = await Claim.findOneAndUpdate(
    { _id: claimId, "lapse.status": { $in: ["open", "restored"] } },
    {
      $set: { "lapse.status": "refunded", "lapse.resolvedAt": now, "lapse.resolvedBy": by, "lapse.unusedMonths": months, "lapse.refundCents": cents },
      $push: { history: { state: "lapse_refunded", at: now, by } },
    },
    { new: true }
  );
  if (!claim) return null;

  const giver = await Startup.findById(claim.giver).lean();
  const what = `${months} unused ${months === 1 ? "month" : "months"} of ${giver?.name || "a seat"}`;
  if (cents > 0) {
    await addCredit({ startupId: claim.claimer, type: "refund", amount: cents, claimId: claim._id, description: `Refund: ${what} stopped working` });
    await addCredit({ startupId: claim.giver, type: "clawback", amount: -cents, claimId: claim._id, description: `Taken back: ${what} stopped working` });
  }
  await Startup.updateOne({ _id: claim.giver }, { $inc: { "stats.lapsed": 1 } });
  await holdClaims(claim.giver, "A seat you gave stopped working before its plan ended and access wasn't restored.", { by, claimId: claim._id });
  const claimer = await Startup.findById(claim.claimer).lean();
  if (claimer && giver) notifyLapseRefunded(claim, claimer, giver);
  return claim;
}

/** SoloSaaS looked and found the seat still works: close the report without moving credits. */
export async function dismissLapse(claimId, by, note = "") {
  const now = new Date();
  return Claim.findOneAndUpdate(
    { _id: claimId, "lapse.status": { $in: ["open", "restored"] } },
    {
      $set: { "lapse.status": "dismissed", "lapse.resolvedAt": now, "lapse.resolvedBy": by, ...(note ? { "lapse.restoreNote": String(note).slice(0, 500) } : {}) },
      $push: { history: { state: "lapse_dismissed", at: now, by } },
    },
    { new: true }
  );
}
