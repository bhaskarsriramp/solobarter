import mongoose from "mongoose";
const { Schema } = mongoose;

const StartupSchema = new Schema(
  {
    domain: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    verified: { type: Boolean, default: false }, // true when owner email domain matches startup domain
    seeded: { type: Boolean, default: false },
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    tagline: { type: String, default: "" },
    description: { type: String, default: "" },
    logoUrl: { type: String, default: "" },
    favicon: { type: String, default: "" },
    screenshots: [{ type: String }],
    audience: { type: String, default: "" },
    icp: [{ type: String }],
    category: { type: String, default: "SaaS" },
    offers: [{ type: String }],
    needs: [{ type: String }],
    chosenNeeds: [{ type: String }],
    stack: [
      {
        name: { type: String },
        category: { type: String },
        confidence: { type: Number, default: 1 },
        source: { type: String, default: "detection" },
      },
    ],
    plans: [
      {
        name: { type: String },
        monthlyPrice: { type: Number, default: 0 },
        yearlyPrice: { type: Number, default: 0 },
        currency: { type: String, default: "USD" },
        features: [{ type: String }],
      },
    ],
    proPrice: {
      monthly: { type: Number, default: 29 },
      currency: { type: String, default: "USD" },
    },
    socials: {
      linkedin: { type: String, default: "" },
      github: { type: String, default: "" },
      website: { type: String, default: "" },
    },
    contactEmail: { type: String, default: "" },
    freeSwapsLeft: { type: Number, default: 1 },
    passUntil: { type: Date, default: null },
    stats: {
      completed: { type: Number, default: 0 },
      valid: { type: Number, default: 0 },
      reported: { type: Number, default: 0 },
    },
    scannedAt: { type: Date, default: null },
    status: { type: String, enum: ["active", "paused", "banned"], default: "active" },
  },
  { timestamps: true }
);

StartupSchema.index({ domain: 1 });
StartupSchema.index({ offers: 1 });
StartupSchema.index({ needs: 1 });
StartupSchema.index({ status: 1 });

export default mongoose.models.Startup || mongoose.model("Startup", StartupSchema);
