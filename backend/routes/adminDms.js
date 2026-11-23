/**
 * Admin: personal DMs (drafted here, sent by hand).
 *   GET    /api/admin/dms                 every DM + counts
 *   POST   /api/admin/dms                 { name, website, platform, note } read the site and draft
 *   POST   /api/admin/dms/:id/regenerate  a fresh draft (reads the site again if it failed)
 *   PATCH  /api/admin/dms/:id             { draft, sent }
 *   DELETE /api/admin/dms/:id
 */
import express from "express";
import mongoose from "mongoose";
import { requireAuth } from "./auth.js";
import PersonalDm from "../models/PersonalDm.js";
import { processDm } from "../services/personalDm.js";
import { domainOf } from "../services/outreach.js";
import { isPublicHostname } from "../services/netGuard.js";

const router = express.Router();
router.use(requireAuth, (req, res, next) => (req.user?.role === "admin" ? next() : res.status(403).json({ error: "Admin access required" })));

const isId = (v) => mongoose.isValidObjectId(v);
const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    if (!err.status) console.error("[dms]", err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Something went wrong. Please try again." });
  });
const bad = (message) => Object.assign(new Error(message), { status: 400 });

router.get("/", wrap(async (_req, res) => {
  const rows = await PersonalDm.find().sort({ createdAt: -1 }).limit(1000).lean();
  const counts = { todo: 0, sent: 0 };
  for (const r of rows) r.status === "sent" ? counts.sent++ : counts.todo++;
  res.json({ rows, counts });
}));

router.post("/", wrap(async (req, res) => {
  const { name = "", website = "", platform = "x", note = "" } = req.body || {};
  const domain = domainOf(String(website).trim());
  if (!domain || !domain.includes(".") || !isPublicHostname(domain)) throw bad("Enter the founder's website, like acme.com.");
  // Same founder twice: show the one we have instead of paying for another read.
  const existing = await PersonalDm.findOne({ domain }).lean();
  if (existing) return res.json({ dm: existing, existing: true });
  const dm = await PersonalDm.create({
    name: String(name).trim().slice(0, 80),
    website: /^https?:\/\//i.test(website) ? String(website).trim() : `https://${domain}`,
    domain,
    platform: ["x", "linkedin", "other"].includes(platform) ? platform : "x",
    note: String(note).trim().slice(0, 300),
    createdBy: req.user.email,
  });
  processDm(dm._id).catch((e) => console.error("[dms] process:", e.message));
  res.json({ dm });
}));

router.post("/:id/regenerate", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  const dm = await PersonalDm.findById(req.params.id);
  if (!dm) throw bad("Not found");
  if (dm.status === "reading") throw bad("Still working on this one.");
  if (dm.status === "failed") dm.research = null; // read the site again
  if (dm.status !== "sent") dm.status = "reading";
  dm.error = "";
  await dm.save();
  processDm(dm._id).catch((e) => console.error("[dms] process:", e.message));
  res.json({ dm });
}));

router.patch("/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  const set = {};
  if (typeof req.body?.draft === "string") set.draft = req.body.draft.slice(0, 1500);
  if (typeof req.body?.sent === "boolean") Object.assign(set, req.body.sent ? { status: "sent", sentAt: new Date() } : { status: "ready", sentAt: null });
  const dm = await PersonalDm.findByIdAndUpdate(req.params.id, { $set: set }, { new: true }).lean();
  if (!dm) throw bad("Not found");
  res.json({ dm });
}));

router.delete("/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad("Bad id");
  await PersonalDm.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}));

export default router;
