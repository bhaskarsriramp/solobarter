/**
 * Admin: the waitlist.
 *   GET    /api/admin/waitlist                 settings, counts and every entry
 *   PATCH  /api/admin/waitlist/settings        { on, liveAt, goal }
 *   POST   /api/admin/waitlist/:id/remove      take a junk entry off the list
 *   POST   /api/admin/waitlist/:id/restore
 *   POST   /api/admin/waitlist/:id/reread     read a site again that failed the first time
 *   POST   /api/admin/waitlist/launch          { confirm: "LAUNCH" } create accounts and email everyone
 */
import express from "express";
import { requireAuth } from "./auth.js";
import { WaitlistEntry, WaitlistSettings, waitlistSettings } from "../models/Waitlist.js";
import { startupsJoined } from "./waitlist.js";
import { scanForWaitlist } from "./onboard.js";
import { launchWaitlist } from "../services/waitlist.js";

const router = express.Router();
router.use(requireAuth, (req, res, next) => (req.user?.role === "admin" ? next() : res.status(403).json({ error: "Admin access required" })));

let launching = false;

router.get("/", async (_req, res) => {
  const [settings, founders, entries] = await Promise.all([
    waitlistSettings(),
    startupsJoined(),
    WaitlistEntry.find().sort({ position: -1, createdAt: -1 }).limit(1000).select("-key").lean(),
  ]);
  const byStatus = entries.reduce((m, e) => ((m[e.status] = (m[e.status] || 0) + 1), m), {});
  return res.json({
    settings,
    founders,
    byStatus,
    launching,
    entries: entries.map((e) => ({
      _id: e._id,
      email: e.email,
      domain: e.domain,
      position: e.position,
      status: e.status,
      error: e.error,
      name: e.profile?.name || "",
      tagline: e.profile?.tagline || "",
      logoUrl: e.profile?.logoUrl || "",
      offers: e.profile?.offers || [],
      country: e.country,
      createdAt: e.createdAt,
      launchedAt: e.launchedAt,
      launchError: e.launchError,
    })),
  });
});

router.patch("/settings", async (req, res) => {
  const set = {};
  if (typeof req.body?.on === "boolean") set.on = req.body.on;
  if (req.body?.liveAt !== undefined) {
    const d = req.body.liveAt ? new Date(req.body.liveAt) : null;
    if (d && isNaN(d)) return res.status(400).json({ error: "Pick a valid date." });
    set.liveAt = d;
  }
  if (req.body?.goal !== undefined) {
    const g = Math.round(Number(req.body.goal));
    if (!(g >= 1 && g <= 100000)) return res.status(400).json({ error: "Goal must be a number." });
    set.goal = g;
  }
  await waitlistSettings();
  const settings = await WaitlistSettings.findOneAndUpdate({ key: "main" }, { $set: set }, { new: true }).lean();
  return res.json({ settings });
});

router.post("/:id/remove", async (req, res) => {
  const e = await WaitlistEntry.findOneAndUpdate({ _id: req.params.id, launchedAt: null }, { $set: { status: "removed" } }, { new: true });
  if (!e) return res.status(404).json({ error: "Not found, or already launched." });
  return res.json({ ok: true });
});

router.post("/:id/restore", async (req, res) => {
  const e = await WaitlistEntry.findById(req.params.id);
  if (!e || e.status !== "removed") return res.status(404).json({ error: "Not found." });
  e.status = e.profile ? "joined" : "failed";
  await e.save();
  return res.json({ ok: true });
});

router.post("/:id/reread", async (req, res) => {
  const e = await WaitlistEntry.findById(req.params.id);
  if (!e || e.launchedAt || !["failed", "joined"].includes(e.status)) return res.status(404).json({ error: "Not found." });
  try {
    const { scanId, result } = await scanForWaitlist(e.domain, "admin");
    // Teammates at the same startup share the read.
    await WaitlistEntry.updateMany(
      { domain: e.domain, launchedAt: null, status: { $in: ["failed", "joined"] } },
      result ? { $set: { scanId, status: "joined", profile: result, error: "" } } : { $set: { scanId, status: "reading", error: "" } }
    );
    return res.json({ ok: true, status: result ? "joined" : "reading" });
  } catch (err) {
    return res.status(503).json({ error: err.message });
  }
});

router.post("/launch", async (req, res) => {
  if (req.body?.confirm !== "LAUNCH") return res.status(400).json({ error: "Type LAUNCH to confirm." });
  if (launching) return res.status(409).json({ error: "Launch is already running." });
  const founders = await startupsJoined();
  const settings = await waitlistSettings();
  if (founders < settings.goal && req.body?.early !== true) {
    return res.status(409).json({ error: `Only ${founders} of ${settings.goal} startups have joined.`, code: "below_goal" });
  }
  launching = true;
  // Runs in the background: one email every ~1.5 s.
  launchWaitlist(founders)
    .catch((e) => console.error("[waitlist] launch failed:", e))
    .finally(() => (launching = false));
  return res.json({ ok: true, founders });
});

export default router;
