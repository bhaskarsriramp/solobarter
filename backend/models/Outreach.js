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
  "A two or three sentence follow-up in the same thread. Friendly, no guilt. Add one new reason to reply (for example: listing is free and they choose how many seats and how long). End with a yes/no question.",
  `Two or three short sentences in the same thread, friendly, no guilt and no "just bumping". Add one new angle you didn't use in the first email (for example: they can start with a single seat for one month, or a founder in their space might be the first to try it). End with: "It's at solosaas.co if you want a look."`,
];

export const DEFAULT_GUIDANCE = `Write a short email from one indie SaaS founder to another. Its only job is to make them curious and a little excited, so they visit solosaas.co. The website explains how it works; the email does not. It should sound like a founder in the same boat, honest and a bit playful, never a sales pitch.

What every email does, in this order:
1. A warm, specific line about their product: the problem it solves, from the research. One sentence. Never list features or explain their product back to them.
2. The relatable hook: as a fellow founder, you'd bet listing sites and launch directories didn't bring them many signups, probably close to zero. Say it as a friendly guess about founders like us, never as a fact about them. Vary the wording.
3. Not another listing site: say lightly that you're not here to pitch another listing site, then that you're building a place where founders use each other's products, so each of them reaches a bigger audience at no cost. Present tense ("I'm building"). Never say "I built SoloSaaS" or describe it as finished.
4. In simple terms, both ways: other founders get their product on a Pro plan, and they get Pro plans of tools they'd use anyway. Give two or three kinds of tools as examples (from "Their likely needs" below, or common ones like SEO, email marketing, social media, analytics, design) and always make the list open-ended, so it's clear there's much more (for example "an SEO, email marketing or social media tool, and plenty more"). Never a product name, and never sound like those are the only options.
5. Curiosity: how it works, and how it helps them and the other founders, is at solosaas.co (plain text). Make them want to look. No signup steps, no "join", no waitlist.
6. A short warm line to finish, like "Let's support and grow each other", in fresh words each time.
Keep it short: 60 to 95 words, 5 or 6 short paragraphs of one or two sentences.

Rules:
- Founder to founder: plain, everyday words, short sentences, warm and a little cheeky. Plain text, no bullet points, no bold, no emojis, no exclamation marks, no words in capitals.
- Don't gush. One kind word about their product, tied to what it really does.
- Never invent facts about their product, their traction or their numbers. The signups line is always a guess ("I'd bet", "probably").
- Never claim who is already on it or how many founders (no "we have founders who..."). No credits, seats, points or rules.
- Never invent anything about yourself: no "I've been following you", "I use your product", "a friend mentioned you". Only say where we found them if a source is given.
- Avoid: definitely, genuinely, completely, swap, marketplace, leverage, synergy, game-changer, revolutionize, unlock, seamless, robust, streamline, journey, "I hope this finds you well", "quick question", "touch base", "I'm not selling anything".
- Subject: 2 to 6 words, lowercase is fine, sounds like a founder's note, no clickbait. Its style is chosen separately for each email.`;

export const DEFAULT_FOLLOWUP = `Two or three short sentences in the same thread, founder to founder, friendly, no guilt and no "just bumping". One new angle you didn't use in the first email (for example: other founders could be among their first real users, or a kind of tool they'd get on a Pro plan). No credits, seats, signup steps, "join" or claims about who is on it. End with a curious, light pointer to solosaas.co.`;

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
  // Untouched earlier defaults (matched by hash) move to the current instructions too.
  const PREV_GUIDANCE = ["a3e3d8a3b81d0ec50237e0d9238b0d277047178b", "885b606b5eeeb183749331e0613abc2ca66caaf3", "19bb1fdd63943ae593a5c6bdcb3741c3cec63292", "c9ec5d2ba3dd6c94a3a748cd8a5b99c180fb1dff"];
  const sha = (t) => crypto.createHash("sha1").update(String(t || "")).digest("hex");
  if (String(s.guidance || "").startsWith(OLD_GUIDANCE_START) || PREV_GUIDANCE.includes(sha(s.guidance))) set.guidance = DEFAULT_GUIDANCE;
  if (OLD_FOLLOWUPS.includes(s.followUpGuidance)) set.followUpGuidance = DEFAULT_FOLLOWUP;
  if (Object.keys(set).length) {
    await OutreachSettings.updateOne({ _id: s._id }, { $set: set });
    Object.assign(s, set);
  }
  return s;
}
