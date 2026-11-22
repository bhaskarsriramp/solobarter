import mongoose from "mongoose";
const { Schema } = mongoose;

const StartupSchema = new Schema(
  {
    domain: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    verified: { type: Boolean, default: false }, // true when owner email domain matches startup domain
    seeded: { type: Boolean, default: false },
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    website: { type: String, default: "" },
    tagline: { type: String, default: "" },
    description: { type: String, default: "" },
    problem: { type: String, default: "" },
    logoUrl: { type: String, default: "" },
    ogImage: { type: String, default: "" },
    favicon: { type: String, default: "" },
    screenshots: [{ type: String }],
    audience: { type: String, default: "" },
    icp: [{ type: String }],
    category: { type: String, default: "" },
    features: [{ type: String }],
    howItWorks: [{ _id: false, title: String, description: String }],
    integrations: [{ type: String }],
    offers: [{ type: String }],
    needs: [{ type: String }],
    chosenNeeds: [{ type: String }],
    stack: [
      {
        _id: false,
        name: { type: String },
        category: { type: String },
        confidence: { type: Number, default: 1 },
        source: { type: String, default: "detection" },
      },
    ],
    pricingModel: { type: String, default: null },
    hasFreePlan: { type: Boolean, default: null },
    freeTrialDays: { type: Number, default: null },
    plans: [
      {
        _id: false,
        name: { type: String },
        price: { type: String },
        period: { type: String },
        monthlyPrice: { type: Number, default: null },
        currency: { type: String, default: "USD" },
        highlighted: { type: Boolean, default: false },
        manual: { type: Boolean, default: false }, // typed in by the founder because none could be read from the site
        features: [{ type: String }],
      },
    ],
    // The plan swapped on SoloSaaS: cheapest paid monthly plan read from the site.
    proPrice: {
      monthly: { type: Number, default: null },
      currency: { type: String, default: "USD" },
      planName: { type: String, default: "" },
    },
    socials: {
      twitter: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      github: { type: String, default: "" },
      product_hunt: { type: String, default: "" },
      youtube: { type: String, default: "" },
      instagram: { type: String, default: "" },
      discord: { type: String, default: "" },
      website: { type: String, default: "" },
    },
    contactEmail: { type: String, default: "" },
    freeSwapsLeft: { type: Number, default: 0 }, // free swaps were removed; kept for old records
    passUntil: { type: Date, default: null },
    // Lifetime deal (services/billing.js): bought once, no claim fees up to the monthly limit.
    lifetimeAt: { type: Date, default: null },
    // Claiming paused: set automatically when a reported code or seat is never fixed, or by an admin.
    // Only an admin lifts it. (Open reports also pause claiming, but those lift on their own; see services/claims.js.)
    claimHold: {
      on: { type: Boolean, default: false },
      reason: { type: String, default: "" },
      at: { type: Date, default: null },
      by: { type: String, default: "" },
      claimId: { type: Schema.Types.ObjectId, ref: "Claim", default: null },
      liftedAt: { type: Date, default: null },
      liftedBy: { type: String, default: "" },
    },
    lifetimePaymentId: { type: String, default: "" },
    stats: {
      completed: { type: Number, default: 0 },
      valid: { type: Number, default: 0 },
      reported: { type: Number, default: 0 },
      lapsed: { type: Number, default: 0 }, // seats that stopped working before the plan ended
    },
    scannedAt: { type: Date, default: null },
    // How much real product the website showed when scanned (services/siteCheck.js). Admin-only.
    quality: {
      score: { type: Number, default: null },
      level: { type: String, default: "" }, // good | thin
      flags: [{ type: String }],
      checkedAt: { type: Date, default: null },
    },
    // deleted: the founder's account was deleted but claims with other founders keep their history.
    status: { type: String, enum: ["active", "paused", "banned", "deleted"], default: "active" },
  },
  { timestamps: true }
);

StartupSchema.index({ offers: 1 });
StartupSchema.index({ needs: 1 });
StartupSchema.index({ status: 1 });

export default mongoose.models.Startup || mongoose.model("Startup", StartupSchema);
