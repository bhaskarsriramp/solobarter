import express from "express";
import Scan from "../models/Scan.js";
import ScanDraft from "../models/ScanDraft.js";
import Startup from "../models/Startup.js";
import Ban from "../models/Ban.js";
import { normalizeDomain } from "../services/emailAuth.js";
import { readSite, PROFILE_VERSION } from "../services/siteReader.js";

const router = express.Router();

const CACHE_DAYS = 7;
const running = new Set(); // domains being scanned by this process

async function processScanJob(scanId, domain) {
  running.add(domain);
  const t = Date.now();
  try {
    await Scan.findByIdAndUpdate(scanId, { status: "running" });
    const profile = await readSite(domain, (step) =>
      Scan.findByIdAndUpdate(scanId, { $push: { steps: step } }).exec()
    );
    await Scan.findByIdAndUpdate(scanId, { status: "done", result: profile, $push: { steps: "Done" } });
    await ScanDraft.findOneAndUpdate(
      { scanId },
      { scanId, domain, profileData: profile, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
      { upsert: true }
    );
    console.log(`[onboard] scan ${domain} done in ${Math.round((Date.now() - t) / 1000)} s`);
  } catch (err) {
    console.error(`[onboard] scan ${domain} failed:`, err.message);
    await Scan.findByIdAndUpdate(scanId, { status: "failed", error: err.message });
  } finally {
    running.delete(domain);
  }
}

/**
 * POST /api/onboard/scan  { url } → { scanId, domain, cached }
 */
router.post("/scan", async (req, res) => {
  try {
    const domain = normalizeDomain(req.body?.url);
    if (!domain || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain)) {
      return res.status(400).json({ error: "Enter your website, like yourstartup.com" });
    }

    if (await Ban.findOne({ kind: "domain", value: domain })) {
      return res.status(403).json({ error: "This website can't be added." });
    }

    const existing = await Startup.findOne({ domain });
    if (existing?.ownerId) {
      return res.json({ alreadyClaimed: true, domain });
    }

    // Reuse a recent good scan of the same domain.
    const recent = await Scan.findOne({
      domain,
      status: "done",
      "result.profileVersion": PROFILE_VERSION,
      createdAt: { $gt: new Date(Date.now() - CACHE_DAYS * 24 * 60 * 60 * 1000) },
    }).sort({ createdAt: -1 });

    if (recent && !req.body?.fresh) {
      const scanId = recent._id.toString();
      await ScanDraft.findOneAndUpdate(
        { scanId },
        { scanId, domain, profileData: recent.result, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
        { upsert: true }
      );
      return res.json({ scanId, domain, cached: true });
    }

    // One scan per domain at a time: hand back the one in progress.
    if (running.has(domain)) {
      const inFlight = await Scan.findOne({ domain, status: { $in: ["queued", "running"] } }).sort({ createdAt: -1 });
      if (inFlight) return res.json({ scanId: inFlight._id.toString(), domain, cached: false });
    }

    const scan = await Scan.create({ domain, status: "queued", steps: [] });
    processScanJob(scan._id.toString(), domain);
    return res.json({ scanId: scan._id.toString(), domain, cached: false });
  } catch (err) {
    console.error("[onboard] /scan error:", err);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

/**
 * GET /api/onboard/scan/:id → { status, steps, result, error }
 */
router.get("/scan/:id", async (req, res) => {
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

const EDITABLE = ["name", "tagline", "description", "offers", "needs", "proPrice", "screenshots"];

/**
 * PATCH /api/onboard/draft/:scanId  { profileData } → founder's edits before sign-up
 */
router.patch("/draft/:scanId", async (req, res) => {
  try {
    const draft = await ScanDraft.findOne({ scanId: req.params.scanId });
    if (!draft) return res.status(404).json({ error: "This preview has expired. Scan your site again." });
    const edits = req.body?.profileData || {};
    const next = { ...draft.profileData };
    for (const k of EDITABLE) if (k in edits) next[k] = edits[k];
    draft.profileData = next;
    draft.markModified("profileData");
    await draft.save();
    return res.json({ ok: true, profileData: draft.profileData });
  } catch {
    return res.status(500).json({ error: "Couldn't save your changes" });
  }
});

export default router;
