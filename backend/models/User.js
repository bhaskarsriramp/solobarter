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
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
