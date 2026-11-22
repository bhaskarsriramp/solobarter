/**
 * Admin controls on a founder's account and startup. Every action is recorded as an
 * "admin_action" event (with the admin's email) on the account it touched.
 *
 *   ban / unban          the account is suspended and signed out everywhere; its startup is hidden
 *                        and can't claim. Optionally the email and the website are blocked from
 *                        signing up again.
 *   signOutEverywhere    every session ends (sessionVersion moves on)
 *   pauseStartup /
 *   activateStartup      hide a startup and stop its claims without touching the account
 *   grantLifetime /
 *   revokeLifetime       Lifetime without a payment (support, partners), or take it away
 *   deleteAccount        removes the person. If their startup ever had claims with other founders,
 *                        the startup record stays (marked deleted, no owner, seats withdrawn,
 *                        credits zeroed) so those founders' claim history still makes sense;
 *                        otherwise the startup and everything about it is removed too.
 *                        Payments are always kept: they are financial records.
 */
import AuthLink from "../models/AuthLink.js";
import Ban from "../models/Ban.js";
import Claim from "../models/Claim.js";
import CreditTxn from "../models/CreditTxn.js";
import Match from "../models/Match.js";
import Seat from "../models/Seat.js";
import Startup from "../models/Startup.js";
import User from "../models/User.js";
import UserEvent, { logEvent } from "../models/UserEvent.js";
import UserVisit from "../models/UserVisit.js";
import WalletTxn from "../models/WalletTxn.js";
import Want from "../models/Want.js";
import { addCredit, creditBalance } from "./credits.js";

const audit = (admin, target, text, extra = {}) =>
  logEvent({ user: target.userId || null, startup: target.startupId || null, kind: "admin_action", text, meta: { by: admin?.email || "admin", ...extra } });

const OPEN = ["active", "disputed"];

export async function banAccount(admin, user, { reason = "", blockEmail = false, blockDomain = false } = {}) {
  await User.updateOne({ _id: user._id }, { $set: { status: "banned", bannedAt: new Date(), banReason: String(reason).slice(0, 200) }, $inc: { sessionVersion: 1 } });
  let domain = "";
  if (user.startupId) {
    const s = await Startup.findByIdAndUpdate(user.startupId, { $set: { status: "banned" } }, { new: true }).lean();
    domain = s?.domain || "";
  }
  if (blockEmail) await Ban.updateOne({ value: user.email }, { $setOnInsert: { kind: "email", value: user.email, reason: reason || "Banned by admin" } }, { upsert: true });
  if (blockDomain && domain) await Ban.updateOne({ value: domain }, { $setOnInsert: { kind: "domain", value: domain, reason: reason || "Banned by admin" } }, { upsert: true });
  audit(admin, { userId: user._id, startupId: user.startupId }, `Banned ${user.email}${reason ? `: ${reason}` : ""}${blockEmail ? " · email blocked" : ""}${blockDomain && domain ? ` · ${domain} blocked` : ""}`);
}

export async function unbanAccount(admin, user) {
  await User.updateOne({ _id: user._id }, { $set: { status: "active", bannedAt: null, banReason: "" } });
  let domain = "";
  if (user.startupId) {
    const s = await Startup.findOneAndUpdate({ _id: user.startupId, status: "banned" }, { $set: { status: "active" } }, { new: true }).lean();
    domain = s?.domain || "";
  }
  await Ban.deleteMany({ value: { $in: [user.email, domain].filter(Boolean) } });
  audit(admin, { userId: user._id, startupId: user.startupId }, `Unbanned ${user.email}`);
}

export async function signOutEverywhere(admin, user) {
  await User.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } });
  audit(admin, { userId: user._id, startupId: user.startupId }, `Signed ${user.email} out on every device`);
}

export async function setStartupStatus(admin, startup, status) {
  await Startup.updateOne({ _id: startup._id }, { $set: { status } });
  const owner = await User.findOne({ startupId: startup._id }).select("_id").lean();
  audit(admin, { userId: owner?._id, startupId: startup._id }, `${status === "paused" ? "Paused" : "Activated"} ${startup.name} (${startup.domain})`);
}

export async function setLifetime(admin, startup, on) {
  await Startup.updateOne({ _id: startup._id }, { $set: on ? { lifetimeAt: new Date(), lifetimePaymentId: "granted_by_admin" } : { lifetimeAt: null, lifetimePaymentId: "" } });
  const owner = await User.findOne({ startupId: startup._id }).select("_id").lean();
  audit(admin, { userId: owner?._id, startupId: startup._id }, `${on ? "Granted" : "Removed"} Lifetime for ${startup.name}`);
}

/** What stands in the way of deleting: claims still being checked or disputed. */
export async function openClaimsFor(startupId) {
  if (!startupId) return 0;
  return Claim.countDocuments({ $or: [{ claimer: startupId }, { giver: startupId }], state: { $in: OPEN } });
}

/**
 * Delete a founder's account (and their startup, as far as other founders' history allows).
 * Pass a user, or a startup with no owner (e.g. a sample startup). Refuses while claims are open.
 */
export async function deleteAccount(admin, { user = null, startup = null }) {
  const startupId = startup?._id || user?.startupId || null;
  const s = startupId ? await Startup.findById(startupId).lean() : null;
  const open = await openClaimsFor(startupId);
  if (open) return { ok: false, error: `${open} claim${open === 1 ? " is" : "s are"} still open. Settle or refund ${open === 1 ? "it" : "them"} first.` };

  let startupResult = "none";
  if (s) {
    const hadClaims = await Claim.exists({ $or: [{ claimer: s._id }, { giver: s._id }] });
    if (hadClaims) {
      // Keep the record other founders' claims point to; remove everything else.
      await Seat.deleteMany({ startupId: s._id, status: { $ne: "claimed" } });
      const bal = await creditBalance(s._id);
      if (bal) await addCredit({ startupId: s._id, type: "adjust", amount: -bal, description: "Account deleted: balance cleared" });
      await Promise.all([
        Want.deleteMany({ $or: [{ startupId: s._id }, { by: s._id }] }),
        Match.deleteMany({ $or: [{ a: s._id }, { b: s._id }] }),
        Startup.updateOne({ _id: s._id }, { $set: { status: "deleted", ownerId: null, verified: false, lifetimeAt: null } }),
      ]);
      startupResult = "kept_for_history";
    } else {
      await Promise.all([
        Seat.deleteMany({ startupId: s._id }),
        CreditTxn.deleteMany({ startupId: s._id }),
        WalletTxn.deleteMany({ startupId: s._id }),
        Want.deleteMany({ $or: [{ startupId: s._id }, { by: s._id }] }),
        Match.deleteMany({ $or: [{ a: s._id }, { b: s._id }] }),
        Startup.deleteOne({ _id: s._id }),
      ]);
      startupResult = "deleted";
    }
  }

  if (user) {
    await Promise.all([
      AuthLink.deleteMany({ email: user.email }),
      UserVisit.deleteMany({ user: user._id }),
      UserEvent.deleteMany({ user: user._id, kind: { $ne: "admin_action" } }),
      User.deleteOne({ _id: user._id }),
    ]);
  }

  // The audit row outlives the account: who deleted what, and when.
  logEvent({
    user: null,
    startup: startupResult === "kept_for_history" ? s._id : null,
    kind: "admin_action",
    text: `Deleted ${user ? `account ${user.email}` : "startup"}${s ? ` · ${s.name} (${s.domain}) ${startupResult === "deleted" ? "removed" : "kept for claim history"}` : ""}`,
    meta: { by: admin?.email || "admin" },
  });
  return { ok: true, startup: startupResult };
}
