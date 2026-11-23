import mongoose from "mongoose";

const { Schema } = mongoose;

/** A personal DM the admin sends by hand (X, LinkedIn…) to a founder they know. We only draft it. */
const personalDmSchema = new Schema(
  {
    name: { type: String, default: "", trim: true }, // the founder's name
    website: { type: String, default: "" },
    domain: { type: String, required: true, lowercase: true, index: true },
    platform: { type: String, enum: ["x", "linkedin", "other"], default: "x" },
    note: { type: String, default: "" }, // anything the admin wants the draft to use ("we met at…")
    status: { type: String, enum: ["reading", "ready", "failed", "sent"], default: "reading", index: true },
    research: { type: Schema.Types.Mixed, default: null },
    draft: { type: String, default: "" },
    error: { type: String, default: "" },
    sentAt: { type: Date, default: null },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("PersonalDm", personalDmSchema);
