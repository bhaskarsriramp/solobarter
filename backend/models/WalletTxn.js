import mongoose from "mongoose";
const { Schema } = mongoose;

const WalletTxnSchema = new Schema(
  {
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", required: true, index: true },
    type: {
      type: String,
      enum: ["topup", "fee_hold", "fee_capture", "refund", "credit"],
      required: true,
    },
    amount: { type: Number, required: true }, // in cents (+ for topup/refund/credit, - for fee_hold/capture)
    currency: { type: String, default: "USD" },
    tradeId: { type: Schema.Types.ObjectId, ref: "Trade", default: null },
    providerRef: { type: String, default: null, sparse: true },
    description: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

WalletTxnSchema.index({ startupId: 1, at: -1 });

export default mongoose.models.WalletTxn || mongoose.model("WalletTxn", WalletTxnSchema);
