import mongoose from "mongoose";
import crypto from "crypto";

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
      yes: { type: Boolean, default: false }, // answered YES to "shall I list it?"
    },
    error: { type: String, default: "" },
    tries: { type: Number, default: 0 },
    retryAfter: { type: Date, default: null }, // waiting for TinyFish keys to rest
    greetingStyle: { type: String, default: "" }, // which greeting template this draft used (max 2 per campaign)
    addedBy: { type: String, default: "" },
    campaign: { type: Schema.Types.ObjectId, ref: "OutreachCampaign", default: null, index: true },
    // Resend: only this mailbox may send it.
    pinMailbox: { type: Schema.Types.ObjectId, ref: "OutreachMailbox", default: null },
    // Earlier sends of this email from other mailboxes (kept so late replies still match).
    earlierSends: [
      {
        _id: false,
        mailbox: { type: Schema.Types.ObjectId, ref: "OutreachMailbox", default: null },
        fromEmail: { type: String, default: "" },
        subject: { type: String, default: "" },
        sentAt: { type: Date, default: null },
        messageId: { type: String, default: "" },
        followUpMessageId: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);
leadSchema.index({ status: 1, scheduledAt: 1 });
leadSchema.index({ "earlierSends.messageId": 1 });
leadSchema.index({ "followUp.status": 1, "followUp.dueAt": 1 });

/** A batch of founders from one place (e.g. "Product Hunt, Nov week 3"). Source is optional and is mentioned in the email. */
const campaignSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    source: { type: String, default: "", trim: true },
    notes: { type: String, default: "" },
    archived: { type: Boolean, default: false },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

const optoutSchema = new Schema(
  {
    email: { type: String, default: "", lowercase: true, index: true },
    domain: { type: String, default: "", lowercase: true, index: true },
    reason: { type: String, default: "" },
  },
  { timestamps: true }
);

// Earlier defaults: settings still holding these word-for-word are moved to the new ones.
const OLD_GUIDANCE_START = "Write a short, personal cold email from one founder to another.\n\nAbout SoloSaaS (solosaas.co): founders list seats";
const OLD_FOLLOWUPS = [
  "Write a short, friendly check-in with one new idea about who could use their product. Ask whether they would like to list on solosaas.co. Never imply they replied.",
  "Write a short, friendly check-in. Ask whether the product is a fit for founder discovery. Do not imply a prior reply.",
  "A two or three sentence follow-up in the same thread. Friendly, no guilt. Add one new reason to reply (for example: listing is free and they choose how many seats and how long). End with a yes/no question.",
  `Two or three short sentences in the same thread, friendly, no guilt and no "just bumping". Add one new angle you didn't use in the first email (for example: they can start with a single seat for one month, or a founder in their space might be the first to try it). End with: "It's at solosaas.co if you want a look."`,
];

export const DEFAULT_GUIDANCE = `Write a very short, friendly and professional email from one founder to another, asking permission to list their product. Under 90 words, 3 short paragraphs:

1. How I found their product and one specific thing I liked about it, in plain words. Wish them luck.
2. I run SoloSaaS, a founders-only community where SaaS products are listed for free. Most listing sites compete on Domain Rating (DR); we're focused on helping products reach real users. One or two sentences.
3. Ask "Shall I go ahead and list [product]?" and tell them to just reply YES or NO.

Sound like a person, not marketing. Simple words, no buzzwords, no bullet points, no emojis, no links or website addresses anywhere: write the name "SoloSaaS", never its address. Subject: under 8 words, specific to their product, honest, with no "Re:".`;

export const DEFAULT_FOLLOWUP = `Two short, friendly sentences. Ask again whether I should list their product on SoloSaaS for free, and say a quick YES or NO is enough. No guilt, and never imply they replied.`;

const settingsSchema = new Schema(
  {
    key: { type: String, default: "main", unique: true },
    guidance: { type: String, default: DEFAULT_GUIDANCE },
    followUpGuidance: { type: String, default: DEFAULT_FOLLOWUP },
    followUpEnabled: { type: Boolean, default: false },
    followUpDays: { type: Number, default: 4 },
    signature: { type: String, default: "{name}\nFounder, SoloSaaS" },
    optoutLine: { type: String, default: "Not for you? Reply \"no\" and I won't email again." },
    postalAddress: { type: String, default: "" },
  },
  { timestamps: true }
);

export const OutreachMailbox = mongoose.model("OutreachMailbox", mailboxSchema);
export const OutreachLead = mongoose.model("OutreachLead", leadSchema);
export const OutreachCampaign = mongoose.model("OutreachCampaign", campaignSchema);
export const OutreachOptout = mongoose.model("OutreachOptout", optoutSchema);
export const OutreachSettings = mongoose.model("OutreachSettings", settingsSchema);

export async function outreachSettings() {
  const s = await OutreachSettings.findOneAndUpdate({key:"main"},{$setOnInsert:{key:"main"}},{upsert:true,new:true,setDefaultsOnInsert:true}).lean();
  // Move untouched old defaults to the current ones.
  const set = {};
  // Untouched earlier defaults (matched by hash) move to the current instructions too.
  const PREV_GUIDANCE = ["54c9a08d79d6d0b792b9d089f2f74976579fa5dc", "a9d2ffc1e6f211b8cbefe4b56b20bb1cca42a1fe", "a3e3d8a3b81d0ec50237e0d9238b0d277047178b", "885b606b5eeeb183749331e0613abc2ca66caaf3", "19bb1fdd63943ae593a5c6bdcb3741c3cec63292", "c9ec5d2ba3dd6c94a3a748cd8a5b99c180fb1dff"];
  const sha = (t) => crypto.createHash("sha1").update(String(t || "")).digest("hex");
  if (String(s.guidance || "").startsWith(OLD_GUIDANCE_START) || PREV_GUIDANCE.includes(sha(s.guidance))) set.guidance = DEFAULT_GUIDANCE;
  if (OLD_FOLLOWUPS.includes(s.followUpGuidance)) set.followUpGuidance = DEFAULT_FOLLOWUP;
  if (Object.keys(set).length) {
    await OutreachSettings.updateOne({ _id: s._id }, { $set: set });
    Object.assign(s, set);
  }
  return s;
}
