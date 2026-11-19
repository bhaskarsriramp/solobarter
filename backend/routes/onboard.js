import express from "express";
import Scan from "../models/Scan.js";
import ScanDraft from "../models/ScanDraft.js";
import Startup from "../models/Startup.js";
import Ban from "../models/Ban.js";
import { normalizeDomain } from "../services/emailAuth.js";
import { fetchWebMarkdown, nativeFetchHtml } from "../services/tinyfish.js";
import { extractStartupProfile } from "../services/extract.js";
import { detectTechStack } from "../services/stack.js";

const router = express.Router();

/**
 * Run site scan asynchronously
 */
async function processScanJob(scanId, domain) {
  try {
    const scan = await Scan.findById(scanId);
    if (!scan) return;

    scan.status = "running";
    scan.steps.push("Connecting to domain...");
    await scan.save();

    // 1. Fetch homepage
    const homeUrl = `https://${domain}`;
    scan.steps.push("Reading homepage...");
    await scan.save();

    const homeMarkdown = await fetchWebMarkdown(homeUrl);
    const rawHtml = await nativeFetchHtml(homeUrl);

    // 2. Fetch pricing page
    scan.steps.push("Analyzing pricing and plans...");
    await scan.save();
    let pricingMarkdown = "";
    const pricingUrls = [
      `https://${domain}/pricing`,
      `https://${domain}/plans`,
      `https://${domain}/price`,
    ];
    for (const pUrl of pricingUrls) {
      pricingMarkdown = await fetchWebMarkdown(pUrl);
      if (pricingMarkdown && pricingMarkdown.length > 200) break;
    }

    // 3. Detect tech stack
    scan.steps.push("Detecting technology stack & infrastructure...");
    await scan.save();
    const stack = detectTechStack(rawHtml + " " + homeMarkdown);

    // 4. Gemini extraction
    scan.steps.push("Synthesizing barter profile with AI...");
    await scan.save();
    const profile = await extractStartupProfile({
      domain,
      homeMarkdown,
      pricingMarkdown,
      rawHtml,
    });

    profile.stack = stack;
    profile.domain = domain;

    scan.status = "done";
    scan.result = profile;
    scan.steps.push("Barter card ready!");
    await scan.save();

    // Store in ScanDraft
    await ScanDraft.findOneAndUpdate(
      { scanId },
      {
        scanId,
        domain,
        profileData: profile,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      { upsert: true }
    );
  } catch (err) {
    console.error(`[onboard] Scan failed for ${domain}:`, err);
    await Scan.findByIdAndUpdate(scanId, {
      status: "failed",
      $push: { steps: `Scan encountered an error: ${err.message}` },
    });
  }
}

/**
 * POST /api/onboard/scan: Start website scan
 */
router.post("/scan", async (req, res) => {
  try {
    const { url } = req.body;
    const domain = normalizeDomain(url);
    if (!domain || !domain.includes(".")) {
      return res.status(400).json({ error: "Please enter a valid website URL or domain" });
    }

    // Check bans
    const isBanned = await Ban.findOne({ kind: "domain", value: domain });
    if (isBanned) {
      return res.status(403).json({ error: "This domain has been suspended" });
    }

    // Check if already claimed
    const existingStartup = await Startup.findOne({ domain });
    if (existingStartup && existingStartup.ownerId) {
      return res.json({
        alreadyClaimed: true,
        message: "This startup is already on Solo Barter",
        domain,
      });
    }

    // Check for recent completed scan (within 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentScan = await Scan.findOne({
      domain,
      status: "done",
      createdAt: { $gt: sevenDaysAgo },
    }).sort({ createdAt: -1 });

    if (recentScan && recentScan.result) {
      await ScanDraft.findOneAndUpdate(
        { scanId: recentScan._id.toString() },
        {
          scanId: recentScan._id.toString(),
          domain,
          profileData: recentScan.result,
        },
        { upsert: true }
      );
      return res.json({
        scanId: recentScan._id.toString(),
        domain,
        cached: true,
      });
    }

    // Create new scan record
    const scan = await Scan.create({
      domain,
      status: "queued",
      steps: ["Initiating website analysis..."],
    });

    // Run async in background
    processScanJob(scan._id.toString(), domain);

    return res.json({
      scanId: scan._id.toString(),
      domain,
      cached: false,
    });
  } catch (err) {
    console.error("[onboard] /scan error:", err);
    return res.status(500).json({ error: "Failed to begin scan" });
  }
});

/**
 * GET /api/onboard/scan/:id: Poll scan status
 */
router.get("/scan/:id", async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan) {
      return res.status(404).json({ error: "Scan not found" });
    }

    return res.json({
      id: scan._id,
      domain: scan.domain,
      status: scan.status,
      steps: scan.steps,
      result: scan.result,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to get scan status" });
  }
});

/**
 * PATCH /api/onboard/draft/:scanId: Update drafted card before signup
 */
router.patch("/draft/:scanId", async (req, res) => {
  try {
    const draft = await ScanDraft.findOne({ scanId: req.params.scanId });
    if (!draft) {
      return res.status(404).json({ error: "Draft not found" });
    }

    const { profileData } = req.body;
    draft.profileData = {
      ...draft.profileData,
      ...profileData,
    };
    await draft.save();

    return res.json({ ok: true, profileData: draft.profileData });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update draft" });
  }
});

export default router;
