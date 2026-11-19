import WalletTxn from "../models/WalletTxn.js";
import Startup from "../models/Startup.js";

/**
 * Calculates swap fee based on monthly price of received plan.
 * fee = clamp(round(receivedMonthlyPrice * 3 * 0.10), 3, 19)
 */
export function calculateSwapFee(monthlyPrice, startup) {
  if (!startup) return 3;

  // Founding pass check
  if (startup.passUntil && new Date(startup.passUntil) > new Date()) {
    return 0;
  }

  // Free swap check
  if (startup.freeSwapsLeft > 0) {
    return 0;
  }

  const baseFee = Math.round(Number(monthlyPrice || 0) * 3 * 0.1);
  return Math.max(3, Math.min(19, baseFee));
}

/**
 * Computes wallet balance from immutable ledger.
 */
export async function getWalletBalance(startupId) {
  if (!startupId) return 0;
  const txns = await WalletTxn.find({ startupId }).lean();
  let balance = 0;
  for (const t of txns) {
    balance += Number(t.amount || 0);
  }
  return balance; // in cents
}

/**
 * Record a ledger entry
 */
export async function recordLedgerTxn({
  startupId,
  type,
  amount, // in cents (can be negative for fee holds)
  currency = "USD",
  tradeId = null,
  providerRef = null,
  description = "",
}) {
  return await WalletTxn.create({
    startupId,
    type,
    amount,
    currency,
    tradeId,
    providerRef,
    description,
    at: new Date(),
  });
}
