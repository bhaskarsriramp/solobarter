import mongoose from "mongoose";
const { Schema } = mongoose;

const MatchSchema = new Schema(
  {
    a: { type: Schema.Types.ObjectId, ref: "Startup", required: true },
    b: { type: Schema.Types.ObjectId, ref: "Startup", required: true },
    score: { type: Number, required: true },
    fitAB: { type: Number, default: 0 },
    fitBA: { type: Number, default: 0 },
    why: { type: String, default: "" },
    chips: [{ type: String }],
    emailedAt: { type: Date, default: null },
    dismissedBy: [{ type: Schema.Types.ObjectId, ref: "Startup" }],
  },
  { timestamps: true }
);

MatchSchema.index({ a: 1, b: 1 }, { unique: true });
MatchSchema.index({ a: 1, score: -1 });
MatchSchema.index({ b: 1, score: -1 });

export default mongoose.models.Match || mongoose.model("Match", MatchSchema);
