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

export const DEFAULT_GUIDANCE = `Write a short email from one indie founder to another. A busy SaaS founder should understand in 10 seconds what SoloSaaS is, what they'd give, what they'd get, and what to do next. Clear beats clever. It should read like a peer inviting them in, not a sales pitch.

What SoloSaaS is (solosaas.co), the facts you can use:
- Founders offer a few seats of their own paid plan (a coupon code or invite link, 1 to 12 months each) instead of paying cash.
- When another founder claims one of their seats, they earn its value in credits.
- They spend those credits on paid plans of other founders' tools. Nobody has to want their product back, so it's not a one-to-one swap.
- Listing is free and takes under a minute: paste the website URL, pick how many seats and how many months. Verified founders only.
- The belief behind it: founders giving each other what they've already built beats paying each other cash for basic tools.

What every email must do, in this spirit (the exact order, paragraph shape, opening and close are chosen separately for each email):
1. One short, specific, true line about their product, to show you looked. At most one clause or one sentence. Never explain their own product back to them (no feature lists, no "X handles Y cleanly").
2. One plain sentence explaining how SoloSaaS works: they offer seats of their plan, earn credits when founders claim them, and spend the credits on tools they need, without anyone needing theirs back. This must appear in the first half of the email, before the mission, and must use the words "seats" and "credits". Never refer to SoloSaaS as if they already know it.
3. What's in it for THEM, concrete:
   a) Who on SoloSaaS would use their product (the kind of founders, tied to what it does).
   b) 1 or 2 specific things they could claim with credits, from "Their likely needs" below, in plain words. If "SoloSaaS tools that match" lists a tool, you may name it with what it does. Otherwise describe the kind of tool without claiming it's there today.
4. How little it takes (under a minute, they pick seats and months), in fresh words.
5. A soft pointer to solosaas.co (plain text) at or near the end.
The mission line is optional and only after the explanation, tied to it, never as a standalone closing slogan.
Keep it 70 to 130 words.

Rules:
- Plain, everyday words a founder would use in a DM. Short sentences. Plain text, no bullet points, no bold, no emojis, no exclamation marks.
- Don't open with an abstract statement about an industry or "what most founders struggle with". Open about them or about why you're writing.
- Never invent facts about their product. If the research is thin, keep the observation simple.
- Never invent anything about yourself: no "I've been following you", "I use your product", "a friend mentioned you". Only say where we found them if a source is given.
- Avoid: platform, marketplace, leverage, synergy, game-changer, revolutionize, unlock, seamless, tangible, immediate use, robust, streamline, "operating tools", "I hope this finds you well", "quick question".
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
  // Untouched earlier defaults (matched by hash) move to the current instructions too.
  const PREV_GUIDANCE = ["a3e3d8a3b81d0ec50237e0d9238b0d277047178b", "885b606b5eeeb183749331e0613abc2ca66caaf3"];
  const sha = (t) => crypto.createHash("sha1").update(String(t || "")).digest("hex");
  if (String(s.guidance || "").startsWith(OLD_GUIDANCE_START) || PREV_GUIDANCE.includes(sha(s.guidance))) set.guidance = DEFAULT_GUIDANCE;
  if (s.followUpGuidance === OLD_FOLLOWUP) set.followUpGuidance = DEFAULT_FOLLOWUP;
  if (Object.keys(set).length) {
    await OutreachSettings.updateOne({ _id: s._id }, { $set: set });
    Object.assign(s, set);
  }
  return s;
}
