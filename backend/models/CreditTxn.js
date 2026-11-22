import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * Credit Pool ledger (kept apart from the cash wallet in WalletTxn).
 * A balance is the sum of its entries, in cents. Credits only move between founders:
 *
 *   hold    −value  claimer, when they claim (counts against the floor right away)
 *   release +value  claimer, when a hold ends (settled or refunded)
 *   spend   −value  claimer, when a claim settles
 *   earn    +value  giver,   when a claim settles
 *   adjust  ±       admin correction
 */
const CreditTxnSchema = new Schema(
  {
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true },
    type: { type: String, enum: ["hold", "release", "spend", "earn", "adjust", "refund", "clawback"], required: true },
    amount: { type: Number, required: true }, // cents, signed
    claimId: { type: Schema.Types.ObjectId, ref: "Claim", default: null },
    description: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

CreditTxnSchema.index({ startupId: 1, at: -1 });

export default mongoose.models.CreditTxn || mongoose.model("CreditTxn", CreditTxnSchema);
