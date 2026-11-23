import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * The founders' waitlist, used while SoloSaaS fills up before launch.
 *
 * Flow: work email → 6-digit code → we read their website (only now, so TinyFish is only spent
 * on verified founders) → they're on the list with a position. At 100, an admin presses Launch:
 * each founder gets an account and a startup card, and an email with a sign-in link.
 */
const WaitlistEntrySchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    domain: { type: String, required: true, index: true },
    position: { type: Number, required: true, index: true },
    key: { type: String, required: true, unique: true }, // secret for the founder's own status page
    status: { type: String, enum: ["reading", "joined", "failed", "removed"], default: "reading", index: true },
    scanId: { type: Schema.Types.ObjectId, ref: "Scan", default: null },
    profile: { type: Schema.Types.Mixed, default: null }, // what we read from the site
    error: { type: String, default: "" },
    ip: { type: String, default: "" },
    country: { type: String, default: "" },
    // Launch
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", default: null },
    launchedAt: { type: Date, default: null },
    launchError: { type: String, default: "" },
  },
  { timestamps: true }
);

/** A 6-digit code sent to a work email. Only a hash is stored; it lasts 10 minutes and allows 5 tries. */
const WaitlistOtpSchema = new Schema(
  {
    email: { type: String, required: true, index: true },
    codeHash: { type: String, required: true },
    tries: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    ip: { type: String, default: "" },
  },
  { timestamps: true }
);
WaitlistOtpSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2 * 24 * 3600 });

const WaitlistSettingsSchema = new Schema(
  {
    key: { type: String, default: "main", unique: true },
    on: { type: Boolean, default: true }, // landing page shows the waitlist instead of sign-up
    liveAt: { type: Date, default: null }, // "SoloSaaS goes live in N days"
    goal: { type: Number, default: 100 },
    seq: { type: Number, default: 0 }, // last position handed out
    launchedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const WaitlistEntry = mongoose.models.WaitlistEntry || mongoose.model("WaitlistEntry", WaitlistEntrySchema);
export const WaitlistOtp = mongoose.models.WaitlistOtp || mongoose.model("WaitlistOtp", WaitlistOtpSchema);
export const WaitlistSettings = mongoose.models.WaitlistSettings || mongoose.model("WaitlistSettings", WaitlistSettingsSchema);

export async function waitlistSettings() {
  return (
    (await WaitlistSettings.findOne({ key: "main" }).lean()) ||
    (await WaitlistSettings.findOneAndUpdate(
      { key: "main" },
      { $setOnInsert: { key: "main", liveAt: new Date(Date.now() + 5 * 24 * 3600 * 1000) } },
      { upsert: true, new: true }
    ).lean())
  );
}
