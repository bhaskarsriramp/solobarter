import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * Something a founder (or an admin) did, for the admin panel's timelines and activity feed.
 *
 * Much of the story is already on record elsewhere (seats, claims, payments, credits) and the
 * admin panel reads those directly. These are the moments that leave no other trace: sign-ins
 * (and failed ones), sign-outs, sign-in links, password resets, opening and closing checkout,
 * profile edits, and every admin action taken on an account.
 *
 * Append-only and written fire-and-forget: a missing row never fails the request it describes.
 */
export const EVENT_KINDS = [
  "sign_up",
  "sign_in",
  "sign_in_failed",
  "sign_out",
  "link_sent",
  "password_reset",
  "seat_submit",
  "seat_cancel",
  "claim",
  "claim_confirm",
  "claim_report",
  "code_replaced",
  "seat_lapse",
  "want",
  "pay_open",
  "pay_success",
  "pay_closed",
  "lifetime",
  "profile_edit",
  "admin_action",
];

const UserEventSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  startup: { type: Schema.Types.ObjectId, ref: "Startup", default: null, index: true },
  kind: { type: String, enum: EVENT_KINDS, required: true },
  text: { type: String, default: "" }, // a short description ("Claimed 3 mo Cal.com Teams")
  ref: { type: String, default: "" }, // a claim, payment or seat id it is about
  meta: { type: Schema.Types.Mixed, default: undefined }, // browser, os, device, country, ip; or admin details
  at: { type: Date, default: Date.now },
});

UserEventSchema.index({ user: 1, at: -1 });
UserEventSchema.index({ kind: 1, at: -1 });
UserEventSchema.index({ at: -1 });

const UserEvent = mongoose.models.UserEvent || mongoose.model("UserEvent", UserEventSchema);
export default UserEvent;

/** Record one, never throwing. */
export function logEvent(row) {
  if (!row?.kind) return Promise.resolve();
  return UserEvent.create({ ...row, text: String(row.text || "").slice(0, 300), at: new Date() }).catch((err) =>
    console.warn(`[events] ${row.kind} not recorded: ${err.message}`)
  );
}
