import crypto from "crypto";
import express from "express";
import config from "../config.js";
import Claim from "../models/Claim.js";
import CreditTxn from "../models/CreditTxn.js";
import Seat from "../models/Seat.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { encryptCode, decryptCode } from "../services/crypto.js";
import { swapPlans } from "../services/plans.js";
import { getWalletBalance, recordLedgerTxn } from "../services/fees.js";
import { addCredit, creditBalance, enrollment, isPaused, offersFor, poolSummary, seatValueCents } from "../services/credits.js";
import { CURE_HOURS, REPORT_HOURS, LAPSE_RESTORE_HOURS, canReportLapse, claimBlock, hoursFromNow, lapseRefundCents, settleClaim, termEndsAt, unusedMonths } from "../services/claims.js";
import { notifyCodeReplaced, notifyCodeReported, notifyLapseReported, notifyLapseRestored, notifySeatClaimed } from "../services/poolEmails.js";
import { logEvent } from "../models/UserEvent.js";
import { isHiddenStartup } from "../services/hidden.js";
import { hideSampleSite } from "../services/samples.js";
import { claimFee, isFirstClaim, lifetimeOffer, lifetimeUsage, priceIn } from "../services/billing.js";
import { detectCountry, currencyFor } from "../services/geo.js";
import { notifySeatsSubmitted } from "../services/seatEmails.js";
import Want from "../models/Want.js";
import { notifyWanted } from "../services/poolEmails.js";

const router = express.Router();

export const MAX_MONTHS = 12;
const MAX_CODES_PER_BATCH = 100;

export const codeHash = (code) => crypto.createHmac("sha256", config.codeVaultKey).update(String(code).trim()).digest("hex");
const cleanUrl = (u) => {
  const s = String(u || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s.slice(0, 500) : `https://${s}`.slice(0, 500);
};

/** Every pool route needs the pool switched on and a startup on the account. */
async function poolContext(req, res, next) {
  if (!config.pool.enabled) return res.status(503).json({ error: "The Credit Pool is switched off." });
  if (!req.user.startupId) return res.status(400).json({ error: "Add your startup first." });
  const me = await Startup.findById(req.user.startupId);
  if (!me) return res.status(404).json({ error: "Startup not found." });
  if (me.status !== "active") return res.status(403).json({ error: "This startup is paused." });
  req.startup = me;
  next();
}

router.use(requireAuth, poolContext);

const seatView = (s) => ({
  _id: s._id,
  plan: s.plan,
  months: s.months,
  valueCents: s.valueCents,
  hint: s.hint,
  redeemUrl: s.redeemUrl,
  status: s.status,
  rejectReason: s.rejectReason,
  claimId: s.claimId,
  createdAt: s.createdAt,
  reviewedAt: s.reviewedAt,
});

/** GET /api/pool/me: balance, limits, enrollment and my plans (for the seat form). */
router.get("/me", async (req, res) => {
  try {
    const summary = await poolSummary(req.startup._id);
    const planManual = (req.startup.plans || []).some((p) => p.manual);
    const wantCount = await Want.countDocuments({ startupId: req.startup._id });
    return res.json({ ...summary, lifetime: !!req.startup.lifetimeAt, verified: !!req.startup.verified, plans: swapPlans(req.startup), planManual, wantCount, maxMonths: MAX_MONTHS });
  } catch (err) {
    console.error("[pool] /me error:", err);
    return res.status(500).json({ error: "Failed to load your pool status" });
  }
});

/** GET /api/pool/credits: credit ledger. */
router.get("/credits", async (req, res) => {
  try {
    const ledger = await CreditTxn.find({ startupId: req.startup._id }).sort({ at: -1, _id: -1 }).limit(100).lean();
    const summary = await poolSummary(req.startup._id);
    return res.json({ ...summary, ledger });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load credits" });
  }
});

/** GET /api/pool/seats: my seats (codes are never sent back, only a hint). */
router.get("/seats", async (req, res) => {
  try {
    const seats = await Seat.find({ startupId: req.startup._id, status: { $ne: "withdrawn" } }).sort({ createdAt: -1 }).lean();
    return res.json(seats.map(seatView));
  } catch (err) {
    return res.status(500).json({ error: "Failed to load seats" });
  }
});

/**
 * POST /api/pool/seats: offer seats. Each seat is one code with its own plan and length:
 *   { seats: [{ planName, months, code }], redeemUrl }
 * (The older { planName, months, codes } shape is still accepted.)
 * New seats wait for review before anyone can claim them.
 */
router.post("/seats", async (req, res) => {
  try {
    const me = req.startup;
    if (!me.verified) return res.status(403).json({ error: "Verify your work email to offer seats." });

    const items = Array.isArray(req.body.seats)
      ? req.body.seats.map((x) => ({ planName: x?.planName, months: Number(x?.months), code: String(x?.code || "").trim() }))
      : (Array.isArray(req.body.codes) ? req.body.codes : [req.body.codes || ""])
          .flatMap((c) => String(c).split(/[\r\n,]+/))
          .map((c) => c.trim())
          .filter((c, i, all) => all.indexOf(c) === i) // older shape: repeated codes are just dropped
          .map((c) => ({ planName: req.body.planName, months: Number(req.body.months), code: c }));
    const seats = items.filter((x) => x.code);
    if (!seats.length) return res.status(400).json({ error: "Add at least one code or invite link." });
    if (seats.length > MAX_CODES_PER_BATCH) return res.status(400).json({ error: `Add up to ${MAX_CODES_PER_BATCH} seats at a time.` });

    const plans = swapPlans(me);
    for (const x of seats) {
      x.plan = plans.find((p) => p.name === x.planName);
      if (!x.plan) return res.status(400).json({ error: "Pick one of your paid plans for each seat." });
      if (!Number.isInteger(x.months) || x.months < 1 || x.months > MAX_MONTHS) {
        return res.status(400).json({ error: `Pick a length from 1 to ${MAX_MONTHS} months for each seat.` });
      }
      if (x.code.length > 500) return res.status(400).json({ error: "One of the codes is too long." });
    }

    const hashes = seats.map((x) => codeHash(x.code));
    if (new Set(hashes).size !== hashes.length) return res.status(400).json({ error: "The same code is in the list twice." });
    const dupes = await Seat.countDocuments({ startupId: me._id, codeHash: { $in: hashes }, status: { $ne: "withdrawn" } });
    if (dupes) return res.status(409).json({ error: `${dupes} of these ${dupes === 1 ? "code is" : "codes are"} already in your seats.` });

    const redeemUrl = cleanUrl(req.body.redeemUrl);
    const docs = seats.map((x, i) => ({
      startupId: me._id,
      plan: { name: x.plan.name, monthlyPrice: x.plan.monthlyPrice, currency: x.plan.currency },
      months: x.months,
      valueCents: seatValueCents(x.plan.monthlyPrice, x.months),
      ...encryptCode(x.code),
      codeHash: hashes[i],
      hint: x.code.slice(-4),
      redeemUrl,
      status: "pending",
    }));
    const created = await Seat.insertMany(docs);

    const manualNames = new Set((me.plans || []).filter((p) => p.manual).map((p) => p.name));
    const pendingTotal = await Seat.countDocuments({ startupId: me._id, status: "pending" });
    notifySeatsSubmitted({ startup: me, seats: created, manualPlan: created.some((x) => manualNames.has(x.plan.name)), pendingTotal });

    return res.json({ ok: true, added: created.length, seats: created.map(seatView) });
  } catch (err) {
    console.error("[pool] /seats error:", err);
    return res.status(500).json({ error: "Failed to add seats" });
  }
});

/**
 * POST /api/pool/plan { name, monthlyPrice, currency }: for founders whose paid plan we
 * couldn't read from their website. Saved as a founder-entered plan; the admin confirms the
 * price while reviewing the first seats.
 */
router.post("/plan", async (req, res) => {
  try {
    const me = req.startup;
    if (!me.verified) return res.status(403).json({ error: "Verify your work email first." });
    if (swapPlans(me).length) return res.status(400).json({ error: "Your plans were read from your website already." });
    const name = String(req.body.name || "").trim().slice(0, 40);
    const monthlyPrice = Math.round(Number(req.body.monthlyPrice) * 100) / 100;
    const currency = ["USD", "INR", "EUR", "GBP"].includes(req.body.currency) ? req.body.currency : "USD";
    if (!name) return res.status(400).json({ error: "Give the plan a name, like Pro." });
    if (!(monthlyPrice >= 1 && monthlyPrice <= 1000)) return res.status(400).json({ error: "Enter the monthly price, between 1 and 1000." });
    me.plans = [...(me.plans || []).filter((p) => !(Number(p.monthlyPrice) > 0)), { name, monthlyPrice, currency, period: "month", manual: true, features: [] }];
    await me.save();
    return res.json({ ok: true, plans: swapPlans(me) });
  } catch (err) {
    console.error("[pool] /plan error:", err);
    return res.status(500).json({ error: "Failed to save the plan" });
  }
});

/**
 * POST /api/pool/want/:startupId: "I want this" on a startup with no seats yet.
 * Only founders who offer seats themselves can ask. The owner is emailed with the count.
 */
router.post("/want/:startupId", async (req, res) => {
  try {
    const me = req.startup;
    if (!me.verified || !(await enrollment(me._id)).enrolled) return res.status(403).json({ error: "Offer a seat first.", code: "not_enrolled" });
    if (String(req.params.startupId) === String(me._id)) return res.status(400).json({ error: "That's your own startup." });
    const target = await Startup.findOne({ _id: req.params.startupId, status: "active" }).catch(() => null);
    if (!target || (await isHiddenStartup(target._id))) return res.status(404).json({ error: "Startup not found." });

    const r = await Want.updateOne({ startupId: target._id, by: me._id }, { $setOnInsert: { startupId: target._id, by: me._id } }, { upsert: true });
    const wantCount = await Want.countDocuments({ startupId: target._id });
    if (r.upsertedCount) notifyWanted(target, me, wantCount);
    return res.json({ ok: true, wantCount, wantedByMe: true });
  } catch (err) {
    console.error("[pool] /want error:", err);
    return res.status(500).json({ error: "Failed to save" });
  }
});

/** DELETE /api/pool/want/:startupId: take it back. */
router.delete("/want/:startupId", async (req, res) => {
  try {
    await Want.deleteOne({ startupId: req.params.startupId, by: req.startup._id }).catch(() => {});
    const wantCount = await Want.countDocuments({ startupId: req.params.startupId }).catch(() => 0);
    return res.json({ ok: true, wantCount, wantedByMe: false });
  } catch (err) {
    return res.status(500).json({ error: "Failed to save" });
  }
});

/**
 * Cancelling seats. Seats can't be edited once submitted; a founder can only cancel them.
 * Cancelled seats leave the marketplace at once but are kept (status "withdrawn") so the
 * admin can see the history. Claimed seats can't be cancelled: they must be honoured.
 */
const CANCELLABLE = ["pending", "approved", "rejected"];

async function afterCancel(startupId) {
  const e = await enrollment(startupId);
  return { ok: true, live: e.approved, enrolled: e.enrolled };
}

/** DELETE /api/pool/seats/:id: cancel one seat nobody has claimed. */
router.delete("/seats/:id", async (req, res) => {
  try {
    const seat = await Seat.findOneAndUpdate(
      { _id: req.params.id, startupId: req.startup._id, status: { $in: CANCELLABLE } },
      { $set: { status: "withdrawn", withdrawnAt: new Date() } },
      { new: true }
    );
    if (!seat) return res.status(404).json({ error: "That seat can't be cancelled." });
    return res.json(await afterCancel(req.startup._id));
  } catch (err) {
    return res.status(500).json({ error: "Failed to cancel seat" });
  }
});

/** POST /api/pool/seats/cancel-all: cancel every seat nobody has claimed (delists the startup's seats). */
router.post("/seats/cancel-all", async (req, res) => {
  try {
    const r = await Seat.updateMany({ startupId: req.startup._id, status: { $in: CANCELLABLE } }, { $set: { status: "withdrawn", withdrawnAt: new Date() } });
    return res.json({ ...(await afterCancel(req.startup._id)), cancelled: r.modifiedCount });
  } catch (err) {
    return res.status(500).json({ error: "Failed to cancel seats" });
  }
});

/** GET /api/pool/offers/:startupId: what can be claimed from a startup, plus what it would cost me. */
router.get("/offers/:startupId", async (req, res) => {
  try {
    if (!req.startup.verified || !(await enrollment(req.startup._id)).enrolled) {
      return res.status(403).json({ error: "Offer a seat to see seats and prices.", code: "not_enrolled" });
    }
    const giver = await Startup.findOne({ _id: req.params.startupId, status: "active" }).lean().catch(() => null);
    if (!giver || (await isHiddenStartup(giver._id))) return res.status(404).json({ error: "Startup not found." });
    const me = req.startup;
    const currency = currencyFor(detectCountry(req, req.query.country_hint));
    const [offers, giverBalance, summary, first, usage, walletCents, lifetime, blocked] = await Promise.all([
      offersFor([giver._id]),
      creditBalance(giver._id),
      poolSummary(me._id),
      isFirstClaim(me._id),
      lifetimeUsage(me),
      getWalletBalance(me._id),
      lifetimeOffer(currency),
      claimBlock(me._id),
    ]);
    const paused = isPaused(giverBalance);
    const list = paused ? [] : offers.get(String(giver._id))?.offers || [];
    const on = config.paymentsEnabled;
    const priced = await Promise.all(
      list.map(async (o) => {
        const fee = on ? await claimFee(me, o.valueCents, { first, usage }) : { listCents: 0, dueCents: 0, reason: "off" };
        return { ...o, fee: { ...fee, list: priceIn(fee.listCents, currency), due: priceIn(fee.dueCents, currency), currency } };
      })
    );
    return res.json({
      giver: hideSampleSite({ _id: giver._id, name: giver.name, domain: giver.domain, logoUrl: giver.logoUrl, tagline: giver.tagline }),
      paused,
      offers: priced,
      me: summary,
      billing: { on, currency, first, walletCents, usage, lifetime: on ? lifetime : null },
      blocked,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load offers" });
  }
});

/**
 * Claim one seat for a founder: the checks, the fee, taking the seat and holding the credits.
 * Shared by POST /claim and by the payment confirmation (routes/billing.js), which claims right
 * after a fee is paid. Returns { status, body }.
 *
 * With { dryRun: true } it stops before taking a seat and answers what the claim would cost:
 * used before a Razorpay order is made, so nobody pays for a claim that can't go through.
 */
export async function claimSeat(me, { giverId, planName, months: rawMonths }, { dryRun = false } = {}) {
  const months = Number(rawMonths);
  let seat = null;
  let claim = null;
  try {
    if (!me.verified) return { status: 403, body: { error: "Verify your work email to claim tools." } };
    if (String(giverId) === String(me._id)) return { status: 400, body: { error: "That's your own startup." } };

    const enroll = await enrollment(me._id);
    if (!enroll.enrolled) {
      return {
        status: 403,
        body: {
          error: enroll.pending ? "Your seats are being reviewed. You can claim as soon as one is approved." : "Offer at least one seat of your product before claiming.",
          code: "not_enrolled",
        },
      };
    }

    const blocked = await claimBlock(me._id);
    if (blocked) {
      return {
        status: 423,
        body: {
          error:
            blocked.kind === "hold"
              ? "Claiming is paused on your account. Contact SoloSaaS to sort it out."
              : "One of your codes was reported as not working. Fix it first, then you can claim again.",
          code: "claims_blocked",
          blocked,
        },
      };
    }

    const giver = await Startup.findOne({ _id: giverId, status: "active" }).catch(() => null);
    if (!giver || (await isHiddenStartup(giver._id))) return { status: 404, body: { error: "Startup not found." } };
    if (isPaused(await creditBalance(giver._id))) return { status: 409, body: { error: `${giver.name} isn't taking claims right now.` } };

    const open = await Claim.findOne({ claimer: me._id, giver: giver._id, state: { $in: ["active", "disputed"] } }).select("_id").lean();
    if (open) return { status: 409, body: { error: `You already have an open claim with ${giver.name}.`, claimId: open._id } };

    // Peek at the price first so the floor check happens before a seat is taken.
    const sample = await Seat.findOne({ startupId: giver._id, status: "approved", "plan.name": planName, months }).select("valueCents").lean();
    if (!sample) return { status: 409, body: { error: "That seat was just claimed. Pick another." } };
    const balance = await creditBalance(me._id);
    if (balance - sample.valueCents < config.pool.floorCents) {
      return {
        status: 402,
        body: {
          error: `This would take you below ${(config.pool.floorCents / 100).toFixed(0)} credits. Earn credits when founders claim your seats, then try again.`,
          code: "below_floor",
        },
      };
    }

    // Cash fee (claimer only): free on the first claim and for Lifetime members under their
    // monthly limit; otherwise paid from the wallet, which a Razorpay payment tops up.
    const fee = config.paymentsEnabled ? await claimFee(me, sample.valueCents) : { listCents: 0, dueCents: 0, reason: "off" };
    const feeWaived = fee.dueCents === 0;
    if (!feeWaived && (await getWalletBalance(me._id)) < fee.dueCents) {
      return { status: 402, body: { error: "Pay the claim fee to claim this seat.", code: "fee", feeCents: fee.dueCents } };
    }
    if (dryRun) return { status: 200, body: { ok: true, valueCents: sample.valueCents, fee } };

    // Take one seat atomically so two founders can never get the same code.
    seat = await Seat.findOneAndUpdate(
      { startupId: giver._id, status: "approved", "plan.name": planName, months },
      { $set: { status: "claimed" } },
      { new: true, sort: { createdAt: 1 } }
    );
    if (!seat) return { status: 409, body: { error: "That seat was just claimed. Pick another." } };

    const now = new Date();
    claim = await Claim.create({
      claimer: me._id,
      giver: giver._id,
      seat: seat._id,
      plan: seat.plan,
      months: seat.months,
      valueCents: seat.valueCents,
      feeCents: fee.listCents,
      feeWaived,
      feeReason: fee.reason,
      state: "active",
      reportBy: hoursFromNow(REPORT_HOURS),
      history: [{ state: "active", at: now, by: me.name }],
    });
    seat.claimId = claim._id;
    await seat.save();
    await addCredit({ startupId: me._id, type: "hold", amount: -seat.valueCents, claimId: claim._id, description: `On hold: ${seat.months} mo ${giver.name} ${seat.plan.name}` });

    // Two claims at the same moment could both pass the floor check; undo this one if so.
    if ((await creditBalance(me._id)) < config.pool.floorCents) {
      await addCredit({ startupId: me._id, type: "release", amount: seat.valueCents, claimId: claim._id, description: "Claim undone (over limit)" });
      await Claim.deleteOne({ _id: claim._id });
      await Seat.updateOne({ _id: seat._id }, { $set: { status: "approved", claimId: null } });
      return { status: 402, body: { error: "You've reached your credit limit.", code: "below_floor" } };
    }

    if (!feeWaived) {
      await recordLedgerTxn({ startupId: me._id, type: "fee_capture", amount: -fee.dueCents, description: `Claim fee: ${giver.name}` });
    }

    notifySeatClaimed(claim, me, giver);
    return { status: 200, body: { ok: true, claimId: claim._id } };
  } catch (err) {
    console.error("[pool] claim error:", err);
    // Put the seat back if the claim didn't get created.
    if (seat && !claim) await Seat.updateOne({ _id: seat._id, status: "claimed" }, { $set: { status: "approved", claimId: null } }).catch(() => {});
    return { status: 500, body: { error: "Failed to claim this seat" } };
  }
}

/**
 * POST /api/pool/claim: claim one seat. Body { giverId, planName, months }.
 * The code is revealed straight away; the claimer has 24h to report a problem.
 */
router.post("/claim", async (req, res) => {
  const { status, body } = await claimSeat(req.startup, req.body || {});
  return res.status(status).json(body);
});

const partnerView = (s) => (s ? hideSampleSite({ _id: s._id, name: s.name, domain: s.domain, logoUrl: s.logoUrl, tagline: s.tagline }) : null);

/** GET /api/pool/claims: claims I made and claims on my seats. */
router.get("/claims", async (req, res) => {
  try {
    const myId = String(req.startup._id);
    const claims = await Claim.find({ $or: [{ claimer: myId }, { giver: myId }] })
      .populate("claimer", "name domain logoUrl tagline")
      .populate("giver", "name domain logoUrl tagline")
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    return res.json(
      claims.map((c) => ({
        _id: c._id,
        role: String(c.claimer?._id) === myId ? "claimer" : "giver",
        claimer: partnerView(c.claimer),
        giver: partnerView(c.giver),
        plan: c.plan,
        months: c.months,
        valueCents: c.valueCents,
        state: c.state,
        reportBy: c.reportBy,
        cureBy: c.cureBy,
        lapse: c.lapse?.status || "",
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }))
    );
  } catch (err) {
    return res.status(500).json({ error: "Failed to load claims" });
  }
});

async function loadClaim(req, res) {
  const claim = await Claim.findById(req.params.id).catch(() => null);
  const myId = String(req.startup._id);
  if (!claim || ![String(claim.claimer), String(claim.giver)].includes(myId)) {
    res.status(404).json({ error: "Claim not found." });
    return null;
  }
  return { claim, role: String(claim.claimer) === myId ? "claimer" : "giver" };
}

/** GET /api/pool/claims/:id: the claim; the claimer also gets the code. */
router.get("/claims/:id", async (req, res) => {
  try {
    const found = await loadClaim(req, res);
    if (!found) return;
    const { claim, role } = found;
    const [seat, claimer, giver] = await Promise.all([
      Seat.findById(claim.seat).lean(),
      Startup.findById(claim.claimer).select("name domain logoUrl tagline website").lean(),
      Startup.findById(claim.giver).select("name domain logoUrl tagline website").lean(),
    ]);
    const showCode = role === "claimer" && ["active", "disputed", "done"].includes(claim.state);
    return res.json({
      _id: claim._id,
      role,
      state: claim.state,
      plan: claim.plan,
      months: claim.months,
      valueCents: claim.valueCents,
      feeCents: claim.feeCents,
      feeWaived: claim.feeWaived,
      reportBy: claim.reportBy,
      cureBy: claim.cureBy,
      report: claim.report,
      replacedAt: claim.replacedAt,
      settledAt: claim.settledAt,
      lapse: claim.lapse?.status
        ? {
            status: claim.lapse.status,
            reason: claim.lapse.reason,
            note: claim.lapse.note,
            at: claim.lapse.at,
            restoreBy: claim.lapse.restoreBy,
            restoredAt: claim.lapse.restoredAt,
            restoreNote: claim.lapse.restoreNote,
            unusedMonths: claim.lapse.status === "refunded" ? claim.lapse.unusedMonths : unusedMonths(claim, claim.lapse.at || new Date()),
            refundCents: claim.lapse.status === "refunded" ? claim.lapse.refundCents : lapseRefundCents(claim, claim.lapse.at || new Date()),
          }
        : null,
      termEndsAt: termEndsAt(claim),
      canReportLapse: role === "claimer" && canReportLapse(claim),
      lapseIfNow: role === "claimer" ? { unusedMonths: unusedMonths(claim), refundCents: lapseRefundCents(claim) } : undefined,
      history: claim.history,
      createdAt: claim.createdAt,
      claimer: hideSampleSite({ ...partnerView(claimer), domain: claimer?.domain, website: claimer?.website || "" }),
      giver: hideSampleSite({ ...partnerView(giver), domain: giver?.domain, website: giver?.website || "" }),
      code: showCode && seat ? decryptCode(seat) : null,
      hint: role === "giver" ? seat?.hint || "" : undefined,
      redeemUrl: seat?.redeemUrl || "",
    });
  } catch (err) {
    console.error("[pool] /claims/:id error:", err);
    return res.status(500).json({ error: "Failed to load claim" });
  }
});

/** POST /api/pool/claims/:id/works: the claimer confirms the code works → settle now. */
router.post("/claims/:id/works", async (req, res) => {
  try {
    const found = await loadClaim(req, res);
    if (!found) return;
    if (found.role !== "claimer") return res.status(403).json({ error: "Only the founder who claimed can confirm." });
    const done = await settleClaim(found.claim._id, req.startup.name, { confirmed: true });
    if (!done) return res.status(400).json({ error: "This claim is already closed." });
    return res.json({ ok: true, state: done.state });
  } catch (err) {
    console.error("[pool] /works error:", err);
    return res.status(500).json({ error: "Failed to confirm" });
  }
});

/** POST /api/pool/claims/:id/report: the code didn't work. The giver gets 24h to send a new one. */
router.post("/claims/:id/report", async (req, res) => {
  try {
    const found = await loadClaim(req, res);
    if (!found) return;
    const { claim, role } = found;
    if (role !== "claimer") return res.status(403).json({ error: "Only the founder who claimed can report." });
    if (claim.state !== "active") return res.status(400).json({ error: "This claim can't be reported now." });
    if (claim.reportBy && claim.reportBy < new Date()) return res.status(400).json({ error: "The 24-hour window to report has closed." });

    claim.state = "disputed";
    claim.report = { reason: String(req.body.reason || "Code didn't work").slice(0, 120), note: String(req.body.note || "").slice(0, 500), at: new Date() };
    claim.cureBy = hoursFromNow(CURE_HOURS);
    claim.history.push({ state: "disputed", at: new Date(), by: req.startup.name });
    await claim.save();

    const giver = await Startup.findById(claim.giver).lean();
    notifyCodeReported(claim, req.startup, giver);
    return res.json({ ok: true, state: claim.state });
  } catch (err) {
    return res.status(500).json({ error: "Failed to report" });
  }
});

/** POST /api/pool/claims/:id/replace: the giver sends a working code during a dispute. */
router.post("/claims/:id/replace", async (req, res) => {
  try {
    const found = await loadClaim(req, res);
    if (!found) return;
    const { claim, role } = found;
    if (role !== "giver") return res.status(403).json({ error: "Only the startup that gave the seat can send a new code." });
    if (claim.state !== "disputed") return res.status(400).json({ error: "This claim doesn't need a new code." });
    const code = String(req.body.code || "").trim();
    if (!code || code.length > 500) return res.status(400).json({ error: "Paste the new code or invite link." });

    const update = { ...encryptCode(code), codeHash: codeHash(code), hint: code.slice(-4) };
    if (req.body.redeemUrl !== undefined) update.redeemUrl = cleanUrl(req.body.redeemUrl);
    await Seat.updateOne({ _id: claim.seat }, { $set: update });

    claim.state = "active";
    claim.replacedAt = new Date();
    claim.cureBy = null;
    claim.reportBy = hoursFromNow(REPORT_HOURS);
    claim.history.push({ state: "code_replaced", at: new Date(), by: req.startup.name });
    await claim.save();

    const claimer = await Startup.findById(claim.claimer).lean();
    notifyCodeReplaced(claim, claimer, req.startup);
    return res.json({ ok: true, state: claim.state });
  } catch (err) {
    return res.status(500).json({ error: "Failed to send the new code" });
  }
});

/** POST /api/pool/claims/:id/lapse: the seat stopped working before the plan ended. The giver gets 3 days to restore it. */
router.post("/claims/:id/lapse", async (req, res) => {
  try {
    const found = await loadClaim(req, res);
    if (!found) return;
    const { claim, role } = found;
    if (role !== "claimer") return res.status(403).json({ error: "Only the founder who claimed can report this." });
    if (!canReportLapse(claim)) {
      return res.status(400).json({ error: claim.state !== "done" ? "Use Report a problem on this claim instead." : "This seat can't be reported now." });
    }
    const now = new Date();
    claim.lapse = {
      ...(claim.lapse?.toObject?.() || {}),
      status: "open",
      reason: String(req.body.reason || "Access stopped working").slice(0, 120),
      note: String(req.body.note || "").slice(0, 500),
      at: now,
      reports: (claim.lapse?.reports || 0) + 1,
      // A second report after the giver said it was restored goes to SoloSaaS to decide; no new 3-day timer.
      restoreBy: claim.lapse?.status === "restored" ? null : hoursFromNow(LAPSE_RESTORE_HOURS),
    };
    claim.history.push({ state: "lapse_reported", at: now, by: req.startup.name });
    await claim.save();

    const giver = await Startup.findById(claim.giver).lean();
    if (giver) notifyLapseReported(claim, req.startup, giver);
    logEvent({ user: req.user?._id || null, startup: req.startup._id, kind: "seat_lapse", text: `Reported their ${giver?.name || ""} seat stopped working (${claim.lapse.reason})`, ref: String(claim._id) });
    return res.json({ ok: true });
  } catch (err) {
    console.error("[pool] /lapse error:", err);
    return res.status(500).json({ error: "Failed to send the report" });
  }
});

/** POST /api/pool/claims/:id/lapse-restore: the giver restored access, optionally with a new code. */
router.post("/claims/:id/lapse-restore", async (req, res) => {
  try {
    const found = await loadClaim(req, res);
    if (!found) return;
    const { claim, role } = found;
    if (role !== "giver") return res.status(403).json({ error: "Only the startup that gave the seat can restore it." });
    if (claim.lapse?.status !== "open") return res.status(400).json({ error: "There's nothing to restore on this claim." });
    const code = String(req.body.code || "").trim();
    if (code.length > 500) return res.status(400).json({ error: "That code is too long." });
    if (code) {
      const update = { ...encryptCode(code), codeHash: codeHash(code), hint: code.slice(-4) };
      if (req.body.redeemUrl) update.redeemUrl = cleanUrl(req.body.redeemUrl);
      await Seat.updateOne({ _id: claim.seat }, { $set: update });
      claim.replacedAt = new Date();
    }
    const now = new Date();
    claim.lapse.status = "restored";
    claim.lapse.restoredAt = now;
    claim.lapse.restoreBy = null;
    claim.lapse.restoreNote = (String(req.body.note || "").trim() || (code ? "We sent you a new code." : "")).slice(0, 500);
    claim.history.push({ state: "lapse_restored", at: now, by: req.startup.name });
    await claim.save();

    const claimer = await Startup.findById(claim.claimer).lean();
    if (claimer) notifyLapseRestored(claim, claimer, req.startup);
    return res.json({ ok: true });
  } catch (err) {
    console.error("[pool] /lapse-restore error:", err);
    return res.status(500).json({ error: "Failed to save" });
  }
});

export default router;
