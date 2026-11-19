import mongoose from "mongoose";
const { Schema } = mongoose;

const BanSchema = new Schema(
  {
    kind: { type: String, enum: ["domain", "email"], required: true },
    value: { type: String, required: true, lowercase: true, trim: true, unique: true },
    reason: { type: String, default: "" },
    tradeId: { type: Schema.Types.ObjectId, ref: "Trade", default: null },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.models.Ban || mongoose.model("Ban", BanSchema);
