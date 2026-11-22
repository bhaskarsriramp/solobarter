/**
 * POST /api/activity: how long founders use SoloSaaS, and on which screens (ported from Clipo).
 *
 *   { v, e, p, brands?, mobile?, touch? }
 *   v  the browser's visit id (web/src/activity.js)
 *   e  start | page | beat | hide | show
 *   p  the path open now, named here by pageOf()
 *
 * Feeds UserVisit and the running totals on User, which only the admin panel reads. It never
 * answers with an error: a ping that can't be recorded is dropped.
 *
 * Plain text, not JSON: the last ping is sent as the tab closes (fetch keepalive), when there is
 * no time for a CORS preflight, so the browser sends JSON as text/plain.
 */
import express from "express";
import User from "../models/User.js";
import UserVisit from "../models/UserVisit.js";
import { verifyToken } from "../services/emailAuth.js";
import { clientOf } from "../services/clientInfo.js";
import { limit, HOUR } from "../services/rateLimit.js";

const router = express.Router();

/** Longest gap between two pings still counted as time in the app. Pings come every 60s. */
const MAX_GAP_MS = 150 * 1000;
const EVENTS = new Set(["start", "page", "beat", "hide", "show"]);

/** The fixed name of the screen at a path (keys in UserVisit.pages, never a raw path). */
export function pageOf(path) {
  const p = String(path || "").split(/[?#]/)[0];
  if (p === "/" || p === "") return "home";
  if (/^\/claims\/[^/]+/.test(p)) return "claim";
  if (/^\/admin/.test(p)) return "admin";
  const m = p.match(/^\/([a-z]+)/);
  if (m && ["explore", "seats", "claims", "credits", "wallet", "account", "terms", "privacy"].includes(m[1])) return m[1] === "wallet" ? "credits" : m[1];
  return "other";
}

function bodyOf(req) {
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return req.body && typeof req.body === "object" ? req.body : null;
}

router.post("/", express.text({ type: "text/plain", limit: "4kb" }), limit({ name: "activity", max: 300, windowMs: HOUR }), async (req, res) => {
  res.status(204).end();
  try {
    const token = req.cookies?.sb_session;
    const session = token ? verifyToken(token) : null;
    if (!session?.userId) return;
    const body = bodyOf(req);
    const visitId = String(body?.v || "");
    const event = String(body?.e || "");
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(visitId) || !EVENTS.has(event)) return;
    await record(req, session.userId, visitId, event, pageOf(body?.p), body);
  } catch (err) {
    console.warn(`[activity] ping not recorded: ${err.message}`);
  }
});

async function record(req, userId, visitId, event, page, body) {
  const now = new Date();
  const visit = await UserVisit.findOne({ user: userId, visitId }).select("lastBeatAt page").lean();
  if (!visit) {
    // Any first ping opens the visit: the browser keeps its id across a reload.
    const client = clientOf(req, { brands: Array.isArray(body?.brands) ? body.brands : [], mobile: body?.mobile === true, touch: body?.touch });
    try {
      await UserVisit.create({
        user: userId,
        visitId,
        startedAt: now,
        lastBeatAt: now,
        views: 1,
        entryPage: page,
        page,
        pages: { [page]: { s: 0, v: 1 } },
        browser: client.browser,
        os: client.os,
        device: client.device,
        country: client.country,
      });
    } catch (err) {
      if (err?.code === 11000) return; // two pings raced to open it
      throw err;
    }
    await User.updateOne({ _id: userId }, { $set: { lastActiveAt: now, client }, $inc: { visitCount: 1 } });
    return;
  }

  // Time since the last ping, credited to the screen that was open, unless the tab was away
  // ("show") or the gap is too long to have been spent here.
  const gap = now - new Date(visit.lastBeatAt);
  const credit = event !== "show" && event !== "start" && gap > 0 && gap <= MAX_GAP_MS ? Math.round(gap / 1000) : 0;
  const was = visit.page || page;
  const inc = {};
  if (credit) {
    inc.activeSeconds = credit;
    inc[`pages.${was}.s`] = credit;
  }
  const opened = event === "page" || event === "start";
  if (opened) {
    inc.views = 1;
    inc[`pages.${page}.v`] = 1;
  }
  // Only if nothing moved it since it was read: a retried ping credits nothing twice.
  const r = await UserVisit.updateOne(
    { _id: visit._id, lastBeatAt: visit.lastBeatAt },
    { $set: { lastBeatAt: now, page: opened ? page : was }, ...(Object.keys(inc).length ? { $inc: inc } : {}) }
  );
  if (!r.modifiedCount) return;
  await User.updateOne({ _id: userId }, { $set: { lastActiveAt: now }, ...(credit ? { $inc: { activeSeconds: credit } } : {}) });
}

export default router;
