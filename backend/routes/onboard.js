import crypto from "crypto";
import express from "express";
import Scan from "../models/Scan.js";
import ScanDraft from "../models/ScanDraft.js";
import Startup from "../models/Startup.js";
import Ban from "../models/Ban.js";
import { WaitlistEntry, waitlistSettings } from "../models/Waitlist.js";
import { normalizeDomain } from "../services/emailAuth.js";
import { isPublicHostname } from "../services/netGuard.js";
import { limit, HOUR } from "../services/rateLimit.js";
import { readSite, PROFILE_VERSION } from "../services/siteReader.js";

const router = express.Router();

const CACHE_DAYS = 7;
const DRAFT_HOURS = 24;
const running = new Set(); // domains being scanned by this process

// A fresh scan costs real money (TinyFish + Gemini). Counted in the database so a restart doesn't reset them.
const PAID_PER_IP_HOUR = Number(process.env.SCAN_PER_IP_HOUR || 5);
const PAID_PER_IP_DAY = Number(process.env.SCAN_PER_IP_DAY || 15);
const PAID_PER_DAY = Number(process.env.SCAN_DAILY_CAP || 300);

const newDraftId = () => crypto.randomBytes(18).toString("base64url");
const draftExpiry = () => new Date(Date.now() + DRAFT_HOURS * 3600 * 1000);

async function processScanJob(scanId, domain) {
  running.add(domain);
  const t = Date.now();
  try {
    await Scan.findByIdAndUpdate(scanId, { status: "running" });
    const profile = await readSite(domain, (step) => Scan.findByIdAndUpdate(scanId, { $push: { steps: step } }).exec());
    await Scan.findByIdAndUpdate(scanId, { status: "done", result: profile, $push: { steps: "Done" } });
    // Every visitor waiting on this scan has their own draft: fill them all in.
    await ScanDraft.updateMany({ scanId, profileData: null }, { $set: { profileData: profile, expiresAt: draftExpiry() } });
    // Waitlist founders waiting on this scan are now on the list with their card.
    await WaitlistEntry.updateMany({ scanId, status: "reading" }, { $set: { status: "joined", profile, error: "" } });
    console.log(`[onboard] scan ${domain} done in ${Math.round((Date.now() - t) / 1000)} s`);
  } catch (err) {
    console.error(`[onboard] scan ${domain} failed:`, err.message);
    await Scan.findByIdAndUpdate(scanId, { status: "failed", error: err.message });
    await WaitlistEntry.updateMany({ scanId, status: "reading" }, { $set: { status: "failed", error: String(err.message || "").slice(0, 300) } }).catch(() => {});
  } finally {
    running.delete(domain);
  }
}

/** A private draft for this visitor, tied to a scan (filled in now if the scan is already done). */
async function makeDraft(scanId, domain, profileData = null) {
  const draftId = newDraftId();
  await ScanDraft.create({ scanId, draftId, domain, profileData, expiresAt: draftExpiry() });
  return draftId;
}

/**
 * Start (or reuse) a scan for a verified waitlist founder. Same cache, one-at-a-time rule and
 * daily cap as the public scan; no per-IP limit, because the email was verified first.
 * Returns { scanId, result } (result is set when a recent scan could be reused).
 */
export async function scanForWaitlist(domain, ip = "") {
  const recent = await Scan.findOne({
    domain,
    status: "done",
    "result.profileVersion": PROFILE_VERSION,
    createdAt: { $gt: new Date(Date.now() - CACHE_DAYS * 24 * 60 * 60 * 1000) },
  }).sort({ createdAt: -1 });
  if (recent) return { scanId: recent._id, result: recent.result };
  if (running.has(domain)) {
    const inFlight = await Scan.findOne({ domain, status: { $in: ["queued", "running"] } }).sort({ createdAt: -1 });
    if (inFlight) return { scanId: inFlight._id, result: null };
  }
  const allDay = await Scan.countDocuments({ createdAt: { $gt: new Date(Date.now() - 24 * HOUR) } });
  if (allDay >= PAID_PER_DAY) throw Object.assign(new Error("We're getting a lot of sign-ups right now. Your spot is saved and we'll read your website shortly."), { code: "busy" });
  const scan = await Scan.create({ domain, status: "queued", steps: [], ip });
  processScanJob(scan._id.toString(), domain);
  return { scanId: scan._id, result: null };
}

/**
 * POST /api/onboard/scan  { url } → { scanId, draftId, domain, cached }
 * scanId is for watching progress (shared by everyone scanning that site); draftId is this
 * visitor's own copy, used to edit the preview and to sign up.
 */
router.post(
  "/scan",
  limit({ name: "scan-req", max: 30, windowMs: HOUR, message: "Too many website checks from your network." }),
  async (req, res) => {
    try {
      // While the waitlist is on, websites are only read for founders who verified their work email.
      if ((await waitlistSettings()).on) {
        return res.status(409).json({ error: "SoloSaaS is in waitlist mode. Join with your work email on the home page.", code: "waitlist" });
      }
      const domain = normalizeDomain(typeof req.body?.url === "string" ? req.body.url : "");
      // Real public websites only: no IP addresses, localhost or internal names.
      if (!domain || !isPublicHostname(domain)) {
        return res.status(400).json({ error: "Enter your website, like yourstartup.com" });
      }

      if (await Ban.findOne({ kind: "domain", value: domain })) {
        return res.status(403).json({ error: "This website can't be added." });
      }

      const existing = await Startup.findOne({ domain });
      if (existing?.ownerId) {
        return res.json({ alreadyClaimed: true, domain });
      }

      // Reuse a recent good scan of the same domain (free).
      const recent = await Scan.findOne({
        domain,
        status: "done",
        "result.profileVersion": PROFILE_VERSION,
        createdAt: { $gt: new Date(Date.now() - CACHE_DAYS * 24 * 60 * 60 * 1000) },
      }).sort({ createdAt: -1 });

      if (recent && req.body?.fresh !== true) {
        const scanId = recent._id.toString();
        const draftId = await makeDraft(scanId, domain, recent.result);
        return res.json({ scanId, draftId, domain, cached: true });
      }

      // One scan per domain at a time: join the one in progress (free).
      if (running.has(domain)) {
        const inFlight = await Scan.findOne({ domain, status: { $in: ["queued", "running"] } }).sort({ createdAt: -1 });
        if (inFlight) {
          const scanId = inFlight._id.toString();
          return res.json({ scanId, draftId: await makeDraft(scanId, domain), domain, cached: false });
        }
      }

      // A new, paid scan: per-visitor and daily limits.
      const now = Date.now();
      const [ipHour, ipDay, allDay] = await Promise.all([
        Scan.countDocuments({ ip: req.ip, createdAt: { $gt: new Date(now - HOUR) } }),
        Scan.countDocuments({ ip: req.ip, createdAt: { $gt: new Date(now - 24 * HOUR) } }),
        Scan.countDocuments({ createdAt: { $gt: new Date(now - 24 * HOUR) } }),
      ]);
      if (allDay >= PAID_PER_DAY) {
        console.warn(`[onboard] daily scan cap reached (${allDay})`);
        return res.status(429).json({ error: "We're getting a lot of sign-ups right now. Please try again in a few hours.", code: "rate_limited" });
      }
      if (ipHour >= PAID_PER_IP_HOUR || ipDay >= PAID_PER_IP_DAY) {
        return res.status(429).json({ error: "You've checked a lot of websites. Please try again later.", code: "rate_limited" });
      }

      const scan = await Scan.create({ domain, status: "queued", steps: [], ip: req.ip || "" });
      const scanId = scan._id.toString();
      const draftId = await makeDraft(scanId, domain);
      processScanJob(scanId, domain);
      return res.json({ scanId, draftId, domain, cached: false });
    } catch (err) {
      console.error("[onboard] /scan error:", err);
      return res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  }
);

/**
 * GET /api/onboard/scan/:id → { status, steps, result, error }
 */
router.get("/scan/:id", limit({ name: "scan-poll", max: 600, windowMs: HOUR }), async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id).lean();
    if (!scan) return res.status(404).json({ error: "Scan not found" });
    return res.json({
      id: scan._id,
      domain: scan.domain,
      status: scan.status,
      steps: scan.steps,
      result: scan.status === "done" ? scan.result : null,
      error: scan.status === "failed" ? scan.error || "We couldn't read that website." : null,
    });
  } catch {
    return res.status(400).json({ error: "Scan not found" });
  }
});

/** Founder edits before sign-up, each checked for type and size. Screenshots can only be removed, never added. */
const CURRENCIES = ["USD", "INR", "EUR", "GBP", "AUD", "CAD"];
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const list = (v, maxItems, maxLen) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, maxItems).map((x) => x.trim().slice(0, maxLen)) : undefined;

function cleanEdits(edits, scanned) {
  const out = {};
  const name = text(edits.name, 60);
  if (name) out.name = name;
  const tagline = text(edits.tagline, 160);
  if (tagline !== undefined) out.tagline = tagline;
  const description = text(edits.description, 1500);
  if (description !== undefined) out.description = description;
  const offers = list(edits.offers, 12, 60);
  if (offers) out.offers = offers;
  const needs = list(edits.needs, 12, 60);
  if (needs) out.needs = needs;
  if (edits.proPrice && typeof edits.proPrice === "object") {
    const monthly = Number(edits.proPrice.monthly);
    out.proPrice = {
      monthly: Number.isFinite(monthly) && monthly >= 0 && monthly <= 10000 ? Math.round(monthly * 100) / 100 : null,
      currency: CURRENCIES.includes(edits.proPrice.currency) ? edits.proPrice.currency : "USD",
      planName: text(edits.proPrice.planName, 40) || "",
    };
  }
  if (Array.isArray(edits.screenshots)) {
    const allowed = new Set((scanned?.screenshots || []).filter((s) => typeof s === "string"));
    out.screenshots = edits.screenshots.filter((s) => typeof s === "string" && allowed.has(s));
  }
  return out;
}

/**
 * PATCH /api/onboard/draft/:draftId  { profileData } → this visitor's edits before sign-up
 */
router.patch("/draft/:draftId", limit({ name: "draft-edit", max: 120, windowMs: HOUR }), async (req, res) => {
  try {
    const draft = await ScanDraft.findOne({ draftId: String(req.params.draftId) });
    if (!draft || !draft.profileData) return res.status(404).json({ error: "This preview has expired. Scan your site again." });
    const scan = await Scan.findById(draft.scanId).select("result.screenshots").lean().catch(() => null);
    const edits = req.body?.profileData && typeof req.body.profileData === "object" ? req.body.profileData : {};
    draft.profileData = { ...draft.profileData, ...cleanEdits(edits, scan?.result) };
    draft.markModified("profileData");
    await draft.save();
    return res.json({ ok: true, profileData: draft.profileData });
  } catch {
    return res.status(500).json({ error: "Couldn't save your changes" });
  }
});

export default router;
