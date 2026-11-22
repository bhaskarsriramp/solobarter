import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * Founder outreach (admin only): mailboxes we send from, the founders we write to, the
 * opt-out list shared by every mailbox, and one settings document.
 */

/** A mailbox on one of our domains. The app password is stored encrypted (services/crypto.js). */
const mailboxSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fromName: { type: String, default: "" },
    smtpHost: { type: String, required: true },
    smtpPort: { type: Number, default: 465 },
    imapHost: { type: String, default: "" },
    imapPort: { type: Number, default: 993 },
    pass: { codeEnc: String, iv: String, tag: String },
    active: { type: Boolean, default: true },
    // When this mailbox started sending; the automatic daily cap grows with its age.
    startedAt: { type: Date, default: () => new Date() },
    // 0 = automatic warm-up cap, otherwise a fixed number per 24 hours.
    dailyCap: { type: Number, default: 0 },
    pausedReason: { type: String, default: "" },
    lastError: { type: String, default: "" },
    lastErrorAt: { type: Date, default: null },
    imapLastUid: { type: Number, default: 0 },
    imapCheckedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const leadSchema = new Schema(
  {
    website: { type: String, required: true },
    domain: { type: String, required: true, lowercase: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    status: {
      type: String,
      enum: ["new", "researching", "research_failed", "draft", "approved", "scheduled", "sending", "sent", "replied", "bounced", "optout", "failed", "skipped"],
      default: "new",
      index: true,
    },
    research: { type: Schema.Types.Mixed, default: null },
    subject: { type: String, default: "" },
    body: { type: String, default: "" },
    followUp: {
      enabled: { type: Boolean, default: true },
      body: { type: String, default: "" },
      status: { type: String, enum: ["none", "pending", "sending", "sent", "cancelled"], default: "none" },
      dueAt: { type: Date, default: null },
      sentAt: { type: Date, default: null },
      messageId: { type: String, default: "" },
    },
    mailbox: { type: Schema.Types.ObjectId, ref: "OutreachMailbox", default: null },
    fromEmail: { type: String, default: "" },
    scheduledAt: { type: Date, default: null },
    sentAt: { type: Date, default: null, index: true },
    messageId: { type: String, default: "", index: true },
    reply: {
      kind: { type: String, default: "" }, // reply | optout | bounce | auto
      at: { type: Date, default: null },
      from: { type: String, default: "" },
      subject: { type: String, default: "" },
      snippet: { type: String, default: "" },
    },
    error: { type: String, default: "" },
    tries: { type: Number, default: 0 },
    addedBy: { type: String, default: "" },
  },
  { timestamps: true }
);
leadSchema.index({ status: 1, scheduledAt: 1 });
leadSchema.index({ "followUp.status": 1, "followUp.dueAt": 1 });

const optoutSchema = new Schema(
  {
    email: { type: String, default: "", lowercase: true, index: true },
    domain: { type: String, default: "", lowercase: true, index: true },
    reason: { type: String, default: "" },
  },
  { timestamps: true }
);

export const DEFAULT_GUIDANCE = `Write a short, personal cold email from one founder to another.

About SoloSaaS (solosaas.co): founders list seats of their paid plan (as coupon codes) for 1 to 12 months. When another founder claims a seat, the giver earns credits worth the plan's price, and spends them to get other founders' paid plans free. Listing is free and only verified founders can join.

Rules:
- Under 110 words. Plain text, short paragraphs, no bullet lists.
- Open with one specific, true detail about their product from the research. Never invent facts.
- Explain SoloSaaS in one or two sentences, in terms of what they get: new users on their paid plan, and paid tools for themselves without paying.
- End with one easy question they can answer in a line (for example whether they'd list a few seats of their plan).
- No links, no images, no hype words, no "I hope this finds you well".
- Subject: under 6 words, lowercase is fine, no clickbait, no emojis.`;

export const DEFAULT_FOLLOWUP = `A two or three sentence follow-up in the same thread. Friendly, no guilt. Add one new reason to reply (for example: listing is free and they choose how many seats and how long). End with a yes/no question.`;

const settingsSchema = new Schema(
  {
    key: { type: String, default: "main", unique: true },
    guidance: { type: String, default: DEFAULT_GUIDANCE },
    followUpGuidance: { type: String, default: DEFAULT_FOLLOWUP },
    followUpEnabled: { type: Boolean, default: true },
    followUpDays: { type: Number, default: 4 },
    signature: { type: String, default: "{name}\nFounder, SoloSaaS" },
    optoutLine: { type: String, default: "Not for you? Reply \"no\" and I won't email again." },
    postalAddress: { type: String, default: "" },
  },
  { timestamps: true }
);

export const OutreachMailbox = mongoose.model("OutreachMailbox", mailboxSchema);
export const OutreachLead = mongoose.model("OutreachLead", leadSchema);
export const OutreachOptout = mongoose.model("OutreachOptout", optoutSchema);
export const OutreachSettings = mongoose.model("OutreachSettings", settingsSchema);

export async function outreachSettings() {
  return (await OutreachSettings.findOne({ key: "main" }).lean()) || (await OutreachSettings.create({ key: "main" })).toObject();
}
