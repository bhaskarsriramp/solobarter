import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * One stretch of a founder using SoloSaaS in one browser tab (ported from Clipo).
 *
 * Written by routes/activity.js from the browser's pings (web/src/activity.js): one when the app
 * opens, one a minute while the tab is in front and in use, one on every change of screen, and
 * one when the tab is hidden or left idle. Time is credited only between pings that are close
 * together, so a laptop closed mid-visit doesn't count as hours in the app. A tab left alone for
 * 30 minutes starts a new visit.
 */
const UserVisitSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  visitId: { type: String, required: true },
  startedAt: { type: Date, required: true },
  lastBeatAt: { type: Date, required: true },
  activeSeconds: { type: Number, default: 0 },
  views: { type: Number, default: 0 },
  entryPage: { type: String, default: "" },
  page: { type: String, default: "" }, // the screen open now; the next ping's time goes to it
  pages: { type: Schema.Types.Mixed, default: () => ({}) }, // { explore: { s, v } }: seconds and opens per screen
  browser: { type: String, default: "" },
  os: { type: String, default: "" },
  device: { type: String, default: "" },
  country: { type: String, default: "" },
});

UserVisitSchema.index({ user: 1, visitId: 1 }, { unique: true });
UserVisitSchema.index({ user: 1, startedAt: -1 });
UserVisitSchema.index({ startedAt: -1 });

export default mongoose.models.UserVisit || mongoose.model("UserVisit", UserVisitSchema);
