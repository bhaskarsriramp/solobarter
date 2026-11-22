import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * Sessions ended by "Sign out". A session token is valid for 30 days on its own, so signing out
 * records its id here until it would have expired anyway; requireAuth refuses it from then on.
 */
const RevokedTokenSchema = new Schema({
  jti: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

RevokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RevokedToken || mongoose.model("RevokedToken", RevokedTokenSchema);
