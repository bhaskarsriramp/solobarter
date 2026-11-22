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
    campaign: { type: Schema.Types.ObjectId, ref: "OutreachCampaign", default: null, index: true },
  },
  { timestamps: true }
);
leadSchema.index({ status: 1, scheduledAt: 1 });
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
const OLD_FOLLOWUP = "A two or three sentence follow-up in the same thread. Friendly, no guilt. Add one new reason to reply (for example: listing is free and they choose how many seats and how long). End with a yes/no question.";

export const DEFAULT_GUIDANCE = `Write a short email from one indie founder to another. It should read like a founder inviting a peer into something they believe in, not a sales pitch.

The mission behind SoloSaaS: founders helping founders grow with what they've already built. Instead of paying each other, founders give a few seats of their paid plan to other founders, and in return get the tools they need from those founders. Their product gets real users who are founders, and they get tools for their own stack, no money changing hands.

How it works, in plain words (never explain credits or numbers):
- They paste their website and choose how many seats of their paid plan to give, and for how long (1 to 12 months).
- Founders who need their product try it free.
- In return, they pick tools they need from other founders.
- It takes about 45 seconds to list. Free, verified founders only.

Points to cover (the order, paragraph shape, opening and close are chosen separately for each email, so every email looks different):
- A specific, true observation about their product from the research, in your own words. Show you understood what it does and who it's for. Not flattery: no "loved", "amazing", "impressive".
- The mission, as a belief. Never start the email or a paragraph with "I run" or "I built".
- Why it's relevant to THEM: what they'd likely need to grow (their stage, audience, tech stack and the tool categories they need), and what they'd get: founders actually using their product, plus tools they need. Only name a specific tool or category if it appears in "Tools founders offer on SoloSaaS right now" and fits their needs. Otherwise describe the kind of help generally and don't name tools.
- How little it takes: about 45 seconds to list, they choose seats and duration. Say it in fresh words each time.
- A soft pointer to solosaas.co (plain text) at or near the end.
Keep it 70 to 140 words.

Rules:
- Plain text, no bullet points, no bold, no emojis, no exclamation marks.
- Never invent facts about their product. If the research is thin, keep the observation simple.
- Avoid these words: platform, marketplace, leverage, trade access, credits, synergy, game-changer, revolutionize, unlock, "I hope this finds you well", "quick question".
- Subject: 2 to 6 words, no clickbait. Its style is chosen separately for each email.`;

export const DEFAULT_FOLLOWUP = `Two or three short sentences in the same thread, friendly, no guilt and no "just bumping". Add one new angle you didn't use in the first email (for example: they can start with a single seat for one month, or a founder in their space might be the first to try it). End with: "It's at solosaas.co if you want a look."`;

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
export const OutreachCampaign = mongoose.model("OutreachCampaign", campaignSchema);
export const OutreachOptout = mongoose.model("OutreachOptout", optoutSchema);
export const OutreachSettings = mongoose.model("OutreachSettings", settingsSchema);

export async function outreachSettings() {
  const s = (await OutreachSettings.findOne({ key: "main" }).lean()) || (await OutreachSettings.create({ key: "main" })).toObject();
  // Move untouched old defaults to the current ones.
  const set = {};
  if (String(s.guidance || "").startsWith(OLD_GUIDANCE_START)) set.guidance = DEFAULT_GUIDANCE;
  if (s.followUpGuidance === OLD_FOLLOWUP) set.followUpGuidance = DEFAULT_FOLLOWUP;
  if (Object.keys(set).length) {
    await OutreachSettings.updateOne({ _id: s._id }, { $set: set });
    Object.assign(s, set);
  }
  return s;
}
