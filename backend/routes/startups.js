import express from "express";
import Startup from "../models/Startup.js";
import { requireAuth } from "./auth.js";
import { hiddenStartupIds, isHiddenStartup } from "../services/hidden.js";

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
    const updates = req.body;

    // Check pricing change tolerance (max 30% without rescan)
    if (updates.proPrice?.monthly && startup.proPrice?.monthly) {
      const oldP = startup.proPrice.monthly;
      const newP = Number(updates.proPrice.monthly);
      const ratio = Math.abs(newP - oldP) / oldP;
      if (ratio > 0.3) {
        console.log(`[startups] Price change >30% flagged for ${startup.domain}`);
      }
    }

    const allowed = [
      "tagline",
      "description",
      "audience",
      "icp",
      "category",
      "offers",
      "needs",
      "chosenNeeds",
      "proPrice",
      "socials",
    ];

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        startup[key] = updates[key];
      }
    }

    await startup.save();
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
