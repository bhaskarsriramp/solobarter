import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * A founder claiming one seat of another startup with credits.
 *
 *   active   → code revealed to the claimer; 48h to report a problem
 *   disputed → claimer reported the code; giver has 24h to send a working one
 *   done     → settled: claimer paid, giver earned
 *   refunded → code never worked; the claimer's credits came back
 */
const ClaimSchema = new Schema(
  {
    claimer: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true },
    giver: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true },
    seat: { type: Schema.Types.ObjectId, ref: "Seat", required: true },
    plan: {
      name: { type: String, default: "" },
      monthlyPrice: { type: Number, default: null },
      currency: { type: String, default: "USD" },
    },
    months: { type: Number, required: true },
    valueCents: { type: Number, required: true },
    feeCents: { type: Number, default: 0 }, // cash fee the claimer pays SoloSaaS
    feeWaived: { type: Boolean, default: false }, // payments not connected yet, or Founding Pass
    // Why the fee was or wasn't charged: first (first claim free), lifetime (Lifetime member), paid, off (payments switched off).
    feeReason: { type: String, default: "" },
    state: { type: String, enum: ["active", "disputed", "done", "refunded"], default: "active", index: true },
    reportBy: { type: Date, default: null },
    cureBy: { type: Date, default: null },
    report: {
      reason: { type: String, default: "" },
      note: { type: String, default: "" },
      at: { type: Date, default: null },
    },
    replacedAt: { type: Date, default: null },
    settledAt: { type: Date, default: null },
    history: [
      {
        _id: false,
        state: { type: String, required: true },
        at: { type: Date, default: Date.now },
        by: { type: String, default: "system" },
      },
    ],
  },
  { timestamps: true }
);

ClaimSchema.index({ state: 1, reportBy: 1 });
ClaimSchema.index({ state: 1, cureBy: 1 });

export default mongoose.models.Claim || mongoose.model("Claim", ClaimSchema);
