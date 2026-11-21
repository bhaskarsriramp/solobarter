import express from "express";
import config from "../config.js";
import WalletTxn from "../models/WalletTxn.js";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { getWalletBalance } from "../services/fees.js";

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
 * The old top-up and Founding Pass endpoints added balance without a payment. Claim fees and the
 * Lifetime deal are paid with Razorpay now (routes/billing.js), so these stay closed.
 */
router.post(["/topup", "/founding-pass"], requireAuth, (req, res) => res.status(410).json({ error: "This has moved. Pay from the claim dialog." }));

export default router;
