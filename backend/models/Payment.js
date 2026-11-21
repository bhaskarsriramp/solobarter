import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * One Razorpay payment: a claim fee or the Lifetime deal.
 *
 * Written as "initiated" when the order is made, BEFORE the buyer sees the Razorpay window, so a
 * payment that fails, is abandoned, or succeeds while our confirm call times out still leaves a
 * row we can look up. Flipped to "success" only after the signature checks out, and only once.
 */
const PaymentSchema = new Schema(
  {
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    kind: { type: String, enum: ["fee", "lifetime"], required: true },
    currency: { type: String, enum: ["USD", "INR"], required: true },
    amount: { type: Number, required: true }, // whole units charged: dollars or rupees
    usdCents: { type: Number, required: true }, // what it is worth on SoloSaaS (fees land in the wallet in cents)
    country: { type: String, default: "" },
    // For a claim fee: the seat being claimed, so the claim can be made right after the payment.
    claim: {
      giverId: { type: Schema.Types.ObjectId, ref: "Startup", default: null },
      planName: { type: String, default: "" },
      months: { type: Number, default: null },
    },
    claimId: { type: Schema.Types.ObjectId, ref: "Claim", default: null },
    rzpOrderId: { type: String, required: true, unique: true },
    rzpPaymentId: { type: String, default: "" },
    status: { type: String, enum: ["initiated", "success", "failed", "abandoned"], default: "initiated", index: true },
    failureReason: { type: String, default: "" },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PaymentSchema.index({ kind: 1, status: 1 });

export default mongoose.models.Payment || mongoose.model("Payment", PaymentSchema);
