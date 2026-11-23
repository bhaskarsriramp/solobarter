/**
 * Payments with Razorpay: a claim fee, or the Lifetime deal.
 *
 * Same flow as the Clipo backend (routes/billing.js):
 *   POST /api/billing/order    we price it, create a Razorpay order and record it as "initiated"
 *                              BEFORE the buyer sees the Razorpay window
 *   (the founder pays in the Razorpay window)
 *   POST /api/billing/verify   we check Razorpay's signature, then grant: a claim fee lands in the
 *                              wallet and the claim is made at once; Lifetime is switched on
 *   POST /api/billing/abandoned  the window was closed without paying (bookkeeping only)
 *
 * The amount never comes from the browser. Rupees in India, dollars elsewhere (services/geo.js).
 * Keys come from RZP_KEY_ID / RZP_KEY_SECRET in ~/.bashrc on the VM; without them, buying is off.
 */
import crypto from "crypto";
import express from "express";
import Razorpay from "razorpay";
import config from "../config.js";
import Payment from "../models/Payment.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { claimSeat } from "./pool.js";
import { recordLedgerTxn } from "../services/fees.js";
import { LIFETIME, inrOf, isLifetime, lifetimeStock } from "../services/billing.js";
import { detectCountry, currencyFor } from "../services/geo.js";
import { limit, HOUR } from "../services/rateLimit.js";
import { sendLifetimeInvoice } from "../services/invoiceEmail.js";

const router = express.Router();

const KEY_ID = String(process.env.RZP_KEY_ID || "").trim();
const KEY_SECRET = String(process.env.RZP_KEY_SECRET || "").trim();

let _rz = null;
function razorpay() {
  if (!KEY_ID || !KEY_SECRET) return null;
  if (!_rz) _rz = new Razorpay({ key_id: KEY_ID, key_secret: KEY_SECRET });
  return _rz;
}

/** For tests only: a stand-in for Razorpay's orders. */
export function _useRazorpay(rz) {
  _rz = rz;
}

export const billingReady = () => config.paymentsEnabled && !!KEY_ID && !!KEY_SECRET;

async function context(req, res, next) {
  if (!req.user.startupId) return res.status(400).json({ error: "Add your startup first." });
  const me = await Startup.findById(req.user.startupId);
  if (!me || me.status !== "active") return res.status(403).json({ error: "This startup is paused." });
  req.startup = me;
  next();
}

router.use(requireAuth, context);

const money = (amount, currency) => (currency === "INR" ? `₹${Number(amount).toLocaleString("en-IN")}` : `$${Number(amount).toFixed(Number.isInteger(amount) ? 0 : 2)}`);

/**
 * POST /api/billing/order
 *   { kind: "fee", giverId, planName, months }   the fee for one claim
 *   { kind: "lifetime" }                          the Lifetime deal
 */
router.post("/order", limit({ name: "pay-order", max: 30, windowMs: HOUR, key: (req) => String(req.startup?._id || req.ip), message: "Too many payment attempts." }), async (req, res) => {
  try {
    const rz = razorpay();
    if (!rz || !config.paymentsEnabled) return res.status(503).json({ error: "Payments aren't switched on yet." });
    const me = req.startup;
    const country = detectCountry(req, req.body?.country_hint);
    const currency = currencyFor(country);
    const kind = req.body?.kind;

    let usdCents;
    let amount;
    let label;
    let claim = null;
    if (kind === "lifetime") {
      if (isLifetime(me)) return res.status(409).json({ error: "You already have Lifetime." });
      if ((await lifetimeStock()).left <= 0) return res.status(409).json({ error: "The Lifetime deal has sold out." });
      usdCents = LIFETIME.usd * 100;
      amount = currency === "INR" ? LIFETIME.inr : LIFETIME.usd;
      label = "SoloSaaS Lifetime";
    } else if (kind === "fee") {
      const want = { giverId: req.body.giverId, planName: String(req.body.planName || ""), months: Number(req.body.months) };
      // Run every check now, so nobody pays for a claim that can't go through.
      const check = await claimSeat(me, want, { dryRun: true });
      if (check.status === 200) return res.status(409).json({ error: "No fee is due for this claim. Close this and claim again." });
      if (check.body.code !== "fee") return res.status(check.status).json(check.body);
      usdCents = check.body.feeCents;
      amount = currency === "INR" ? inrOf(usdCents) : usdCents / 100;
      label = "Claim fee";
      claim = want;
    } else {
      return res.status(400).json({ error: "Unknown purchase." });
    }

    let order;
    try {
      order = await rz.orders.create({
        // Razorpay counts in paise or cents.
        amount: Math.round(amount * 100),
        currency,
        receipt: `ss_${String(me._id).slice(-8)}_${Date.now().toString(36)}`,
        notes: { app: "solosaas", startupId: String(me._id), kind, country },
      });
    } catch (err) {
      const why = String(err?.error?.description || err?.message || "");
      console.error(`[billing] Razorpay refused a ${currency} order (${country || "unknown country"}): ${why}`);
      return res.status(502).json({
        error: currency === "USD" ? "Card payments from your country aren't available just yet. Please try again later." : "Couldn't start the payment. Please try again.",
      });
    }

    await Payment.create({
      startupId: me._id,
      userId: req.user._id || null,
      kind,
      currency,
      amount,
      usdCents,
      country,
      claim: claim || undefined,
      rzpOrderId: order.id,
      status: "initiated",
    });

    return res.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: KEY_ID, label, price: money(amount, currency) });
  } catch (err) {
    console.error("[billing] order failed:", err);
    return res.status(500).json({ error: "Couldn't start the payment. Please try again." });
  }
});

/**
 * POST /api/billing/verify { orderId, paymentId, signature }
 * Razorpay signs `order_id|payment_id` with our secret; only Razorpay can produce a match.
 * The grant happens once: only the call that flips the row from "initiated" grants.
 */
router.post("/verify", async (req, res) => {
  try {
    const { orderId, paymentId, signature } = req.body || {};
    if (!orderId || !paymentId || !signature) return res.status(400).json({ error: "Missing payment details." });
    if (!KEY_SECRET) return res.status(503).json({ error: "Payments aren't switched on yet." });
    const me = req.startup;

    const expected = crypto.createHmac("sha256", KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
    const given = String(signature);
    const ok = given.length === expected.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given));
    if (!ok) {
      await Payment.updateOne({ rzpOrderId: orderId, startupId: me._id, status: "initiated" }, { $set: { status: "failed", failureReason: "signature mismatch" } }).catch(() => {});
      console.error(`[billing] SIGNATURE MISMATCH order=${orderId} startup=${me._id}`);
      return res.status(400).json({ error: "We couldn't verify that payment." });
    }

    const pay = await Payment.findOneAndUpdate(
      { rzpOrderId: orderId, startupId: me._id, status: "initiated" },
      { $set: { status: "success", rzpPaymentId: paymentId, paidAt: new Date() } },
      { new: true }
    );
    if (!pay) {
      const existing = await Payment.findOne({ rzpOrderId: orderId, startupId: me._id }).lean();
      if (existing?.status === "success") return res.json({ ok: true, already: true, kind: existing.kind, claimId: existing.claimId || null });
      return res.status(404).json({ error: "We couldn't find that order." });
    }
    const paid = money(pay.amount, pay.currency);

    if (pay.kind === "lifetime") {
      await Startup.updateOne({ _id: me._id }, { $set: { lifetimeAt: new Date(), lifetimePaymentId: paymentId } });
      const number = await Payment.countDocuments({ kind: "lifetime", status: "success", paidAt: { $lte: pay.paidAt } });
      console.log(`[billing] Lifetime #${number} startup=${me._id} ${me.name} ${paid}`);
      // The invoice, once: only the call that flipped the payment to "success" gets here.
      // Not awaited, so a slow mail server never delays the buyer's confirmation.
      sendLifetimeInvoice({
        number,
        total: LIFETIME.total,
        monthlyClaims: LIFETIME.monthlyClaims,
        startupName: me.name,
        email: req.user.email,
        country: pay.country,
        amount: pay.amount,
        currency: pay.currency,
        paymentId,
        orderId,
        paidAt: pay.paidAt,
      });
      return res.json({ ok: true, kind: "lifetime", number });
    }

    // A claim fee: into the wallet, then claim the seat with it.
    await recordLedgerTxn({ startupId: me._id, type: "topup", amount: pay.usdCents, currency: pay.currency, providerRef: paymentId, description: `Claim fee paid (${paid})` });
    const result = await claimSeat(me, { giverId: pay.claim.giverId, planName: pay.claim.planName, months: pay.claim.months });
    if (result.status === 200) {
      await Payment.updateOne({ _id: pay._id }, { $set: { claimId: result.body.claimId } });
      console.log(`[billing] claim fee startup=${me._id} ${me.name} ${paid} claim=${result.body.claimId}`);
      return res.json({ ok: true, kind: "fee", claimId: result.body.claimId });
    }
    // Paid, but the seat went in the meantime: the fee stays in the wallet for the next claim.
    console.warn(`[billing] fee paid but claim failed startup=${me._id}: ${result.body.error}`);
    return res.json({
      ok: true,
      kind: "fee",
      claimId: result.body.claimId || null,
      notice: `${result.body.error || "The claim didn't go through."} Your ${paid} is saved and will pay the fee on your next claim.`,
    });
  } catch (err) {
    console.error("[billing] verify failed:", err);
    return res.status(500).json({ error: "Something went wrong confirming that payment." });
  }
});

/** POST /api/billing/abandoned { orderId }: the Razorpay window was closed without paying. */
router.post("/abandoned", async (req, res) => {
  await Payment.updateOne({ rzpOrderId: String(req.body?.orderId || ""), startupId: req.startup._id, status: "initiated" }, { $set: { status: "abandoned" } }).catch(() => {});
  return res.json({ ok: true });
});

export default router;
