import express from "express";
import config from "../config.js";
import WalletTxn from "../models/WalletTxn.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { getWalletBalance, recordLedgerTxn } from "../services/fees.js";

const router = express.Router();

/**
 * GET /api/wallet: Current balance and transaction ledger
 */
router.get("/", requireAuth, async (req, res) => {
  try {
    const startupId = req.user.startupId;
    if (!startupId) {
      return res.json({ balance: 0, ledger: [] });
    }

    const startup = await Startup.findById(startupId);
    const balance = await getWalletBalance(startupId);
    const ledger = await WalletTxn.find({ startupId })
      .sort({ at: -1 })
      .limit(50)
      .lean();

    return res.json({
      balance, // in cents
      freeSwapsLeft: startup?.freeSwapsLeft || 0,
      hasFoundingPass: !!(startup?.passUntil && new Date(startup.passUntil) > new Date()),
      passUntil: startup?.passUntil,
      paymentsEnabled: config.paymentsEnabled,
      ledger,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch wallet info" });
  }
});

/**
 * POST /api/wallet/topup: Top up credits ($20 or $50)
 */
router.post("/topup", requireAuth, async (req, res) => {
  // No payment provider is connected yet: never add credit without a payment.
  if (!config.paymentsEnabled) {
    return res.status(503).json({ error: "Top-ups open soon." });
  }
  try {
    const startupId = req.user.startupId;
    const { amountDollars } = req.body;
    const validAmounts = [20, 50];

    if (!validAmounts.includes(Number(amountDollars))) {
      return res.status(400).json({ error: "Select $20 or $50 top-up" });
    }

    const cents = Number(amountDollars) * 100;
    const txn = await recordLedgerTxn({
      startupId,
      type: "topup",
      amount: cents,
      description: `Wallet top-up ($${amountDollars})`,
    });

    const newBalance = await getWalletBalance(startupId);

    return res.json({ ok: true, balance: newBalance, txn });
  } catch (err) {
    return res.status(500).json({ error: "Failed to top up wallet" });
  }
});

/**
 * POST /api/wallet/founding-pass: Purchase Founding Pass ($69)
 */
router.post("/founding-pass", requireAuth, async (req, res) => {
  if (!config.paymentsEnabled) {
    return res.status(503).json({ error: "The Founding Pass opens soon." });
  }
  try {
    const startupId = req.user.startupId;
    const passExpires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year (or lifetime for first 200)

    await Startup.findByIdAndUpdate(startupId, {
      passUntil: passExpires,
    });

    await recordLedgerTxn({
      startupId,
      type: "topup",
      amount: 6900,
      description: "Founding Pass purchase ($69)",
    });

    return res.json({ ok: true, passUntil: passExpires });
  } catch (err) {
    return res.status(500).json({ error: "Failed to purchase pass" });
  }
});

export default router;
