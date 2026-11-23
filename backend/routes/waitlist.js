/**
 * The founders' waitlist (public).
 *
 *   GET  /api/waitlist/public        { on, count, goal, liveAt, categories }  (categories once 5+ joined)
 *   POST /api/waitlist/start  {email}         checks the email and website, sends a 6-digit code
 *   POST /api/waitlist/verify {email, code}   code ok → on the list; we read the website now
 *   GET  /api/waitlist/me/:key       position, reading progress and the card we made
 *
 * Website reads cost money (TinyFish + Gemini), so they only start after the code is verified.
 */
import crypto from "crypto";
import express from "express";
import Ban from "../models/Ban.js";
import Scan from "../models/Scan.js";
import Startup from "../models/Startup.js";
import User from "../models/User.js";
import { WaitlistEntry, WaitlistOtp, WaitlistSettings, waitlistSettings } from "../models/Waitlist.js";
import { FREE_EMAIL_PROVIDERS, tidyEmail } from "../services/emailAuth.js";
import { canReceiveMail, isDisposableDomain } from "../services/disposableEmail.js";
import { isPublicHostname } from "../services/netGuard.js";
import { checkLive } from "../services/siteCheck.js";
import { sendEmail } from "../services/mail.js";
import { waitlistCodeEmail } from "../services/mailTemplates.js";
import { clientOf } from "../services/clientInfo.js";
import { limit, HOUR, MIN } from "../services/rateLimit.js";
import { scanForWaitlist } from "./onboard.js";

const router = express.Router();

const WORK_EMAIL = "Use your work email of your startup.";
const TEASER_MIN = 5; // categories show once this many founders have joined
const hashCode = (email, code) => crypto.createHash("sha256").update(`${email}:${code}`).digest("hex");
const counted = { status: { $in: ["reading", "joined"] } };
/** Startups on the list (teammates at the same startup count once). */
export const startupsJoined = async () => (await WaitlistEntry.distinct("domain", counted)).length;

/** What a founder sees about themselves (never anyone else's details). */
function view(entry, scan = null) {
  return {
    key: entry.key,
    email: entry.email,
    domain: entry.domain,
    position: entry.position,
    status: entry.status,
    error: entry.status === "failed" ? entry.error || "We couldn't read your website." : "",
    steps: scan?.steps || [],
    profile: entry.status === "joined" ? entry.profile : null,
  };
}

/** Categories offered by founders on the list, most common first (only after a few have joined). */
async function teaser(count) {
  if (count < TEASER_MIN) return [];
  const rows = await WaitlistEntry.aggregate([
    { $match: { status: "joined" } },
    { $unwind: "$profile.offers" },
    { $group: { _id: "$profile.offers", n: { $sum: 1 } } },
    { $sort: { n: -1, _id: 1 } },
    { $limit: 8 },
  ]);
  return rows.map((r) => r._id).filter(Boolean);
}

router.get("/public", limit({ name: "wl-public", max: 300, windowMs: HOUR }), async (_req, res) => {
  try {
    const s = await waitlistSettings();
    const count = await startupsJoined();
    return res.json({ on: !!s.on, count, goal: s.goal, liveAt: s.liveAt, categories: await teaser(count) });
  } catch (err) {
    console.error("[waitlist] public:", err.message);
    return res.json({ on: false, count: 0, goal: 100, liveAt: null, categories: [] });
  }
});

/** Every check on a work email and its website. Returns { email, domain } or { status, error }. */
async function checkEmail(raw) {
  const email = tidyEmail(raw);
  if (!email) return { status: 400, error: WORK_EMAIL };
  const domain = email.split("@")[1];
  if (FREE_EMAIL_PROVIDERS.has(domain) || isDisposableDomain(domain) || !isPublicHostname(domain)) return { status: 400, error: WORK_EMAIL };
  if ((await Ban.exists({ kind: "email", value: email })) || (await Ban.exists({ kind: "domain", value: domain }))) {
    return { status: 403, error: "This email can't be used on SoloSaaS." };
  }
  const mx = await canReceiveMail(domain);
  if (mx === false) return { status: 400, error: `${domain} can't receive email. Check the address for typos.` };
  return { email, domain };
}

// The website check is our own request (no TinyFish), but don't repeat it on every keystroke.
const liveCache = new Map(); // domain -> { at, ok, message }
async function siteIsLive(domain) {
  const hit = liveCache.get(domain);
  if (hit && Date.now() - hit.at < 10 * MIN) return hit;
  if (await WaitlistEntry.exists({ domain, status: { $in: ["reading", "joined"] } })) return { ok: true };
  const live = await checkLive(domain);
  const r = { at: Date.now(), ok: live.ok || !!live.unsure, message: live.message || "" };
  liveCache.set(domain, r);
  if (liveCache.size > 5000) liveCache.clear();
  return r;
}

/** Everything that must be true before a code is sent. Returns { email, domain } or { status, error, code }. */
async function fullCheck(raw) {
  const c = await checkEmail(raw);
  if (c.error) return c;
  const { email, domain } = c;
  if (await User.exists({ email })) return { status: 409, error: "You already have a SoloSaaS account. Sign in instead.", code: "has_account" };
  if (await Startup.exists({ domain, ownerId: { $ne: null } })) return { status: 409, error: `${domain} is already on SoloSaaS.`, code: "has_account" };
  const live = await siteIsLive(domain);
  if (!live.ok) return { status: 400, error: `We checked ${domain}: ${live.message}` };
  return { email, domain };
}

/** POST /api/waitlist/check { email } → { ok } or { error }: lets the page enable the button once the email is good. */
router.post("/check", limit({ name: "wl-check-ip", max: 120, windowMs: 15 * MIN, message: "Too many checks." }), async (req, res) => {
  try {
    const c = await fullCheck(req.body?.email);
    if (c.error) return res.status(c.status).json({ error: c.error, code: c.code });
    return res.json({ ok: true, email: c.email, domain: c.domain });
  } catch (err) {
    console.error("[waitlist] check:", err.message);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.post(
  "/start",
  limit({ name: "wl-start-ip", max: 10, windowMs: 15 * MIN, message: "Too many codes requested." }),
  async (req, res) => {
    try {
      const s = await waitlistSettings();
      if (!s.on) return res.status(409).json({ error: "The waitlist is closed. SoloSaaS is open: sign up from the home page." });

      const c = await fullCheck(req.body?.email);
      if (c.error) return res.status(c.status).json({ error: c.error, code: c.code });
      const { email, domain } = c;

      // Codes, counted in the database: 3 an hour per address, 20 a day per network.
      const now = Date.now();
      const [toEmail, fromIp] = await Promise.all([
        WaitlistOtp.countDocuments({ email, createdAt: { $gt: new Date(now - HOUR) } }),
        WaitlistOtp.countDocuments({ ip: req.ip || "", createdAt: { $gt: new Date(now - 24 * HOUR) } }),
      ]);
      if (toEmail >= 3) return res.status(429).json({ error: "We've sent a few codes already. Check your inbox and spam, or try again in an hour.", code: "rate_limited" });
      if (fromIp >= 20) return res.status(429).json({ error: "Too many codes requested. Please try again tomorrow.", code: "rate_limited" });

      const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
      await WaitlistOtp.create({ email, codeHash: hashCode(email, code), expiresAt: new Date(now + 10 * MIN), ip: req.ip || "" });
      const mail = waitlistCodeEmail({ code, domain });
      await sendEmail({ to: email, ...mail, template: "waitlist_code", ref: domain });
      return res.json({ ok: true, email, domain });
    } catch (err) {
      console.error("[waitlist] start:", err);
      return res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  }
);

router.post("/verify", limit({ name: "wl-verify-ip", max: 30, windowMs: 15 * MIN, message: "Too many tries." }), async (req, res) => {
  try {
    const email = tidyEmail(req.body?.email);
    const code = String(req.body?.code || "").replace(/\D/g, "");
    if (!email || code.length !== 6) return res.status(400).json({ error: "Enter the 6-digit code from your email." });

    const otp = await WaitlistOtp.findOne({ email, usedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
    if (!otp) return res.status(400).json({ error: "That code has expired. Request a new one." });
    if (otp.tries >= 5) return res.status(429).json({ error: "Too many wrong tries. Request a new code." });
    const ok = crypto.timingSafeEqual(Buffer.from(otp.codeHash), Buffer.from(hashCode(email, code)));
    if (!ok) {
      otp.tries += 1;
      await otp.save();
      return res.status(400).json({ error: otp.tries >= 5 ? "Too many wrong tries. Request a new code." : "That code isn't right. Check the email and try again." });
    }
    otp.usedAt = new Date();
    await otp.save();

    const domain = email.split("@")[1];
    // Already joined with this email: show their spot again.
    let entry = await WaitlistEntry.findOne({ email });
    if (entry && entry.status !== "removed") {
      const scan = entry.scanId ? await Scan.findById(entry.scanId).select("steps").lean() : null;
      return res.json({ ok: true, again: true, ...view(entry, scan) });
    }
    if (entry) return res.status(403).json({ error: "This email can't join the waitlist." });

    // A teammate already put this startup on the list: same spot, same card, no second website read.
    const team = await WaitlistEntry.findOne({ domain, status: { $in: ["reading", "joined"] } }).sort({ position: 1 }).lean();

    const settings = await WaitlistSettings.findOneAndUpdate({ key: "main" }, { $inc: { seq: team ? 0 : 1 } }, { new: true, upsert: true });
    const client = clientOf(req);
    entry = await WaitlistEntry.create({
      email,
      domain,
      position: team ? team.position : settings.seq,
      key: crypto.randomBytes(18).toString("base64url"),
      status: team ? team.status : "reading",
      scanId: team?.scanId || null,
      profile: team?.profile || null,
      ip: req.ip || "",
      country: client.country || "",
    });

    if (!team) {
      try {
        const { scanId, result } = await scanForWaitlist(domain, req.ip || "");
        entry.scanId = scanId;
        if (result) {
          entry.status = "joined";
          entry.profile = result;
        }
      } catch (err) {
        entry.status = "failed";
        entry.error = err.message;
      }
      await entry.save();
    }
    console.log(`[waitlist] #${entry.position} ${domain}${team ? " (teammate)" : ""}`);
    const scan = entry.scanId ? await Scan.findById(entry.scanId).select("steps").lean() : null;
    return res.json({ ok: true, ...view(entry, scan) });
  } catch (err) {
    console.error("[waitlist] verify:", err);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.get("/me/:key", limit({ name: "wl-me", max: 600, windowMs: HOUR }), async (req, res) => {
  try {
    const entry = await WaitlistEntry.findOne({ key: String(req.params.key) });
    if (!entry || entry.status === "removed") return res.status(404).json({ error: "Not found" });
    const scan = entry.scanId ? await Scan.findById(entry.scanId).select("steps status result error").lean() : null;
    // Catch up if the scan finished while nobody was watching.
    if (entry.status === "reading" && scan?.status === "done") {
      entry.status = "joined";
      entry.profile = scan.result;
      await entry.save();
    } else if (entry.status === "reading" && scan?.status === "failed") {
      entry.status = "failed";
      entry.error = scan.error || "";
      await entry.save();
    }
    return res.json(view(entry, scan));
  } catch {
    return res.status(404).json({ error: "Not found" });
  }
});

export default router;
