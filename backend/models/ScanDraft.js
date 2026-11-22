import mongoose from "mongoose";
const { Schema } = mongoose;

const ScanDraftSchema = new Schema(
  {
    scanId: { type: String, required: true, index: true },
    // Private to the visitor who started it: edits and sign-up use this, never the shared scanId.
    draftId: { type: String, index: true, unique: true, sparse: true },
    browserKey: { type: String, default: "" },
    domain: { type: String, required: true },
    profileData: { type: Schema.Types.Mixed, default: null }, // filled in when the scan finishes
    email: { type: String, default: "" },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

ScanDraftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.ScanDraft || mongoose.model("ScanDraft", ScanDraftSchema);
