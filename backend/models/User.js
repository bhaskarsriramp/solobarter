import mongoose from "mongoose";
const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    emailVerifiedAt: { type: Date, default: null },
    workEmailVerifiedAt: { type: Date, default: null },
    startupId: { type: Schema.Types.ObjectId, ref: "Startup", default: null },
    role: { type: String, enum: ["founder", "admin"], default: "founder" },
    sessionVersion: { type: Number, default: 1 },
    status: { type: String, enum: ["active", "paused", "banned"], default: "active" },
    bannedAt: { type: Date, default: null },
    banReason: { type: String, default: "" },
    // For the admin panel (routes/activity.js, routes/auth.js). Never used for decisions.
    lastActiveAt: { type: Date, default: null },
    lastSignInAt: { type: Date, default: null },
    signIns: { type: Number, default: 0 },
    visitCount: { type: Number, default: 0 },
    activeSeconds: { type: Number, default: 0 },
    client: {
      browser: { type: String, default: "" },
      browserVersion: { type: String, default: "" },
      os: { type: String, default: "" },
      device: { type: String, default: "" },
      country: { type: String, default: "" },
      ip: { type: String, default: "" },
      at: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
