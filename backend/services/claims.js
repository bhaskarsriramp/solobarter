import Claim from "../models/Claim.js";
import Seat from "../models/Seat.js";
import Startup from "../models/Startup.js";
import { addCredit, countCompleted, creditBalance, isPaused } from "./credits.js";
import { recordLedgerTxn } from "./fees.js";
import { notifyCreditsEarned, notifyRefunded } from "./poolEmails.js";

export const REPORT_HOURS = 48;
export const CURE_HOURS = 24;
export const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

/**
 * Settle a claim: the claimer's hold becomes a spend and the giver earns the credits.
 * Safe to call twice (only one caller can move the claim out of active/disputed).
 */
export async function settleClaim(claimId, by = "system") {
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
    const paused = isPaused(await creditBalance(giver._id));
    notifyCreditsEarned(claim, giver, paused);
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

  const claimer = await Startup.findById(claim.claimer).lean();
  if (claimer && giver) notifyRefunded(claim, claimer, giver);
  return claim;
}
