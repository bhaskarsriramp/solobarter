/**
 * Personal DMs: read the founder's website (reusing any recent read), then draft a short,
 * personal message the admin copies and sends by hand. Nothing is ever sent from here.
 */
import PersonalDm from "../models/PersonalDm.js";
import Scan from "../models/Scan.js";
import { WaitlistEntry } from "../models/Waitlist.js";
import { OutreachLead } from "../models/Outreach.js";
import { askJSON, readSite } from "./siteReader.js";

const MONTH = 30 * 24 * 60 * 60 * 1000;

const pickResearch = (p) =>
  p && {
    name: p.name || "",
    tagline: p.tagline || "",
    description: p.description || "",
    problem: p.problem || "",
    audience: p.audience || "",
    category: p.category || "",
    needs: (p.needs || []).slice(0, 4),
  };

/** A read we already paid for (website check, waitlist, outreach), else a fresh one. */
async function researchFor(domain) {
  const since = new Date(Date.now() - MONTH);
  const scan = await Scan.findOne({ domain, status: "done", result: { $ne: null }, createdAt: { $gte: since } }).sort({ createdAt: -1 }).lean();
  if (scan?.result) return pickResearch(scan.result);
  const wl = await WaitlistEntry.findOne({ domain, profile: { $ne: null } }).sort({ updatedAt: -1 }).lean();
  if (wl?.profile) return pickResearch(wl.profile);
  const lead = await OutreachLead.findOne({ domain, research: { $ne: null }, updatedAt: { $gte: since } }).sort({ updatedAt: -1 }).lean();
  if (lead?.research?.name) return pickResearch(lead.research);
  return pickResearch(await readSite(domain));
}

const PLATFORM = {
  x: "an X (Twitter) DM. Casual and short, like a message between two founders who follow each other.",
  linkedin: "a LinkedIn message. Friendly and a touch more polished than X, still short and personal.",
  other: "a direct message. Casual and short.",
};

function dmPrompt(dm) {
  const first = String(dm.name || "").trim().split(/\s+/)[0] || "";
  return `Write ${PLATFORM[dm.platform] || PLATFORM.other}

Who it's to: ${dm.name || "a SaaS founder"}${first ? ` (call them ${first})` : ""}. They follow me on ${dm.platform === "linkedin" ? "LinkedIn" : dm.platform === "x" ? "X" : "social media"}; they're a SaaS founder. I'm a SaaS founder too, writing to them personally.
${dm.note ? `Something personal to work in, naturally: ${dm.note}\n` : ""}
What the message does, in this order, in my own voice:
1. Greet them by first name${first ? ` (${first})` : ""}, warmly and simply.
2. One specific, honest line about their product from the research below (what it solves or who it's for). Never list features or explain their product back to them.
3. What I'm building, as a peer: a place where verified founders trade their Pro plans for a few months, so we use each other's products and get real users at no cost. Keep it to that one simple idea; don't mention credits, seats, rules or how it works inside.
4. The ask: it's on a waitlist right now and opens soon; I'd love to have their product in it from day one. Joining takes about a minute with their work email at solosaas.co. Free to list for life.
5. End light and low-pressure (for example "no pressure at all" or a short question).

Rules:
- 45 to 85 words. 2 to 4 short paragraphs. Plain text, no bullet points, no hashtags, no emojis, no exclamation marks.
- Sound like a real person typing a DM, not a template. Plain everyday words, short sentences.
- Never invent facts about their product, their traction or our relationship. Never claim who else has joined or how many.
- Write "solosaas.co" once, as plain text.
- Avoid: definitely, genuinely, completely, platform, marketplace, leverage, synergy, game-changer, unlock, seamless, journey, "hope you're doing well", "quick question", "I came across".

Research about their product (only use what is here):
${JSON.stringify(dm.research || {}, null, 1)}

Return JSON only: {"dm": string}. Use \\n for line breaks.`;
}

export async function draftDm(dm) {
  const out = await askJSON(dmPrompt(dm), "personal-dm");
  const text = String(out?.dm || "").replace(/\\n/g, "\n").trim();
  if (!text) throw new Error("Couldn't write the DM. Try Regenerate.");
  return text.slice(0, 1500);
}

/** Read the site (if needed) and write the draft; updates the record either way. */
export async function processDm(id) {
  const dm = await PersonalDm.findById(id);
  if (!dm) return;
  try {
    if (!dm.research) dm.research = await researchFor(dm.domain);
    dm.draft = await draftDm(dm);
    dm.status = dm.status === "sent" ? "sent" : "ready";
    dm.error = "";
  } catch (err) {
    dm.status = dm.status === "sent" ? "sent" : "failed";
    dm.error = String(err.message || err).slice(0, 300);
  }
  await dm.save();
}
