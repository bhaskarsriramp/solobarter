import mongoose from "mongoose";
const { Schema } = mongoose;

const ScanSchema = new Schema(
  {
    domain: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["queued", "running", "done", "failed"],
      default: "queued",
    },
    steps: [{ type: String }],
    raw: {
      pagesMarkdown: { type: String, default: "" },
      html: { type: String, default: "" },
    },
    result: { type: Schema.Types.Mixed, default: null },
    error: { type: String, default: "" },
    ip: { type: String, default: "" }, // who asked, for the per-visitor scan limit
    cost: {
      fetches: { type: Number, default: 0 },
      tokens: { type: Number, default: 0 },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ScanSchema.index({ domain: 1, createdAt: -1 });
ScanSchema.index({ ip: 1, createdAt: -1 });
ScanSchema.index({ createdAt: -1 });

export default mongoose.models.Scan || mongoose.model("Scan", ScanSchema);
