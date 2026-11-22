import express from "express";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { hiddenStartupIds, isHiddenStartup } from "../services/hidden.js";
import { logEvent } from "../models/UserEvent.js";

const router = express.Router();

/**
 * GET /api/startups/featured: Showcase startups for landing page
 */
router.get("/featured", async (req, res) => {
  try {
    const list = await Startup.find({ status: "active", _id: { $nin: await hiddenStartupIds() } })
      .select("name domain tagline logoUrl proPrice category offers needs stats verified")
      .limit(12)
      .lean();
    return res.json(list);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch featured startups" });
  }
});

/**
 * GET /api/startups/me: Authenticated user's startup
 */
router.get("/me", requireAuth, async (req, res) => {
  try {
    if (!req.user.startupId) {
      return res.status(404).json({ error: "No startup attached to account" });
    }
    const startup = await Startup.findById(req.user.startupId);
    return res.json(startup);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch startup" });
  }
});

/**
 * PATCH /api/startups/me: Edit own startup profile
 */
router.patch("/me", requireAuth, async (req, res) => {
  try {
    if (!req.user.startupId) {
      return res.status(404).json({ error: "No startup attached to account" });
    }

    const startup = await Startup.findById(req.user.startupId);
    const updates = req.body && typeof req.body === "object" ? req.body : {};

    // What a founder can edit, each checked for type and size. Prices aren't editable here:
    // a founder-entered price goes through /api/pool/plan and is confirmed during seat review.
    const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
    const list = (v, maxItems = 12, maxLen = 60) =>
      Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, maxItems).map((x) => x.trim().slice(0, maxLen)) : undefined;
    const SOCIALS = ["twitter", "linkedin", "github", "product_hunt", "youtube", "instagram", "discord", "website"];

    const clean = {
      tagline: text(updates.tagline, 160),
      description: text(updates.description, 1500),
      audience: text(updates.audience, 300),
      category: text(updates.category, 60),
      icp: list(updates.icp),
      offers: list(updates.offers),
      needs: list(updates.needs),
      chosenNeeds: list(updates.chosenNeeds),
    };
    if (updates.socials && typeof updates.socials === "object") {
      const s = {};
      for (const k of SOCIALS) {
        const v = text(updates.socials[k], 300);
        if (v !== undefined) s[k] = /^https?:\/\//i.test(v) || !v ? v : "";
      }
      clean.socials = { ...(startup.socials?.toObject?.() || startup.socials || {}), ...s };
    }
    for (const [key, value] of Object.entries(clean)) {
      if (value !== undefined) startup[key] = value;
    }

    await startup.save();
    const changed = Object.keys(clean).filter((k) => clean[k] !== undefined);
    if (changed.length) logEvent({ user: req.user._id, startup: startup._id, kind: "profile_edit", text: `Edited their profile (${changed.join(", ")})` });
    return res.json(startup);
  } catch (err) {
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

/**
 * GET /api/startups/:slug: Public startup profile
 */
router.get("/:slug", async (req, res) => {
  try {
    const startup = await Startup.findOne({
      $or: [{ slug: req.params.slug }, { domain: req.params.slug }],
      status: "active",
    })
      .select("-ownerId")
      .lean();

    if (!startup || (await isHiddenStartup(startup._id))) {
      return res.status(404).json({ error: "Startup profile not found" });
    }

    return res.json(startup);
  } catch (err) {
    return res.status(500).json({ error: "Failed to load profile" });
  }
});

export default router;
