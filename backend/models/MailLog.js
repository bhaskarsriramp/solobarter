import mongoose from "mongoose";
const { Schema } = mongoose;

const MailLogSchema = new Schema(
  {
    to: { type: String, required: true, lowercase: true, trim: true },
    template: { type: String, required: true },
    ref: { type: String, default: "" },
    providerId: { type: String, default: "" },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

MailLogSchema.index({ to: 1, template: 1, sentAt: -1 });

export default mongoose.models.MailLog || mongoose.model("MailLog", MailLogSchema);
