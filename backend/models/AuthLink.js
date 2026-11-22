import mongoose from "mongoose";
const { Schema } = mongoose;

const AuthLinkSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    purpose: {
      type: String,
      enum: ["signup", "reset", "add_email"],
      required: true,
    },
    scanId: { type: String, default: null },
    draftId: { type: String, default: null },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    ip: { type: String, default: "" },
  },
  { timestamps: true }
);

AuthLinkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });
AuthLinkSchema.index({ ip: 1, createdAt: -1 });
AuthLinkSchema.index({ email: 1, createdAt: -1 });

export default mongoose.models.AuthLink || mongoose.model("AuthLink", AuthLinkSchema);
