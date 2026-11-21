import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * One seat in the Credit Pool = one coupon code (or invite link) a founder offers for
 * their own product. Seats start "pending" until an admin checks the code (without
 * redeeming it); only "approved" seats can be claimed.
 */
const SeatSchema = new Schema(
  {
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true },
    plan: {
      name: { type: String, required: true },
      monthlyPrice: { type: Number, required: true },
      currency: { type: String, default: "USD" },
    },
    months: { type: Number, required: true, min: 1, max: 12 },
    valueCents: { type: Number, required: true }, // monthlyPrice x months, what a claim costs in credits
    // The code is encrypted at rest (AES-256-GCM, services/crypto.js).
    codeEnc: { type: String, required: true },
    iv: { type: String, required: true },
    tag: { type: String, required: true },
    codeHash: { type: String, required: true }, // keyed hash, to spot the same code offered twice
    hint: { type: String, default: "" }, // last 4 characters, shown to the owner as ••••ab12
    redeemUrl: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "claimed", "withdrawn"],
      default: "pending",
      index: true,
    },
    rejectReason: { type: String, default: "" },
    reviewedAt: { type: Date, default: null },
    withdrawnAt: { type: Date, default: null }, // when the founder cancelled it
    claimId: { type: Schema.Types.ObjectId, ref: "Claim", default: null },
  },
  { timestamps: true }
);

SeatSchema.index({ startupId: 1, status: 1, "plan.name": 1, months: 1 });

export default mongoose.models.Seat || mongoose.model("Seat", SeatSchema);
