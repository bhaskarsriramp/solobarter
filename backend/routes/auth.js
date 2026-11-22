import express from "express";
import config from "../config.js";
import User from "../models/User.js";
import Startup from "../models/Startup.js";
import ScanDraft from "../models/ScanDraft.js";
import AuthLink from "../models/AuthLink.js";
import RevokedToken from "../models/RevokedToken.js";
import Ban from "../models/Ban.js";
import { logEvent } from "../models/UserEvent.js";
import { clientOf } from "../services/clientInfo.js";
import { hit, limit, reset, MIN, HOUR } from "../services/rateLimit.js";
import {
  tidyEmail,
  isCompanyDomainMatch,
  hashPassword,
  checkPassword,
  generateToken,
  hashToken,
  signToken,
  verifyToken,
  normalizeDomain,
} from "../services/emailAuth.js";
import { sendEmail } from "../services/mail.js";
import { magicLinkEmail } from "../services/mailTemplates.js";
import { getWalletBalance } from "../services/fees.js";
import { rescoreStartupMatches } from "../services/match.js";
import { poolSummary } from "../services/credits.js";
import { notifyWelcome } from "../services/seatEmails.js";

const router = express.Router();

/** A successful sign-in: counted, the browser remembered, and an event for the admin panel. */
async function recordSignIn(req, user, kind = "sign_in") {
  const client = clientOf(req);
  await User.updateOne({ _id: user._id }, { $set: { lastSignInAt: new Date(), lastActiveAt: new Date(), client }, $inc: { signIns: 1 } }).catch(() => {});
  logEvent({ user: user._id, startup: user.startupId || null, kind, meta: { browser: client.browser, os: client.os, device: client.device, country: client.country, ip: client.ip } });
}

/**
 * Middleware: authenticate user from cookie or Authorization header
 */
export async function requireAuth(req, res, next) {
  const token =
    req.cookies?.sb_session ||
    (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: "Invalid or expired session" });
  }

  const user = await User.findById(payload.userId);
  if (!user || user.status === "banned") {
    return res.status(403).json({ error: "Account suspended" });
  }

  if (user.sessionVersion !== payload.sessionVersion) {
    return res.status(401).json({ error: "Session revoked" });
  }

  if (payload.jti && (await RevokedToken.exists({ jti: payload.jti }))) {
    return res.status(401).json({ error: "Signed out" });
  }

  req.user = user;
  next();
}

/**
 * POST /api/auth/start: Send magic link to email
 */
router.post("/start", limit({ name: "link-ip", max: 10, windowMs: 15 * MIN, message: "Too many sign-in emails requested." }), async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    const draftId = typeof req.body?.draftId === "string" ? req.body.draftId : "";
    const cleanEmail = tidyEmail(email);
    if (!cleanEmail) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }

    // Sign-in emails, counted in the database: at most 3 an hour to one address, 30 a day from one network.
    const now = Date.now();
    const [toEmail, fromIp] = await Promise.all([
      AuthLink.countDocuments({ email: cleanEmail, createdAt: { $gt: new Date(now - HOUR) } }),
      AuthLink.countDocuments({ ip: req.ip || "", createdAt: { $gt: new Date(now - 24 * HOUR) } }),
    ]);
    if (toEmail >= 3) {
      // Same answer as always for sign-in links, so the limit can't reveal which emails have accounts.
      if (req.body?.mode === "signin") return res.json({ ok: true, message: "If that email has an account, a sign-in link is on its way." });
      return res.status(429).json({ error: "We've already sent a few links to this address. Check your inbox (and spam), or try again in an hour.", code: "rate_limited" });
    }
    if (fromIp >= 30) {
      return res.status(429).json({ error: "Too many sign-in emails requested. Please try again tomorrow.", code: "rate_limited" });
    }

    // Signing up from a website scan: the email must be at that website's domain.
    let draftDomain = "";
    if (req.body?.scanId && !draftId) {
      // A page from before private drafts: ask for a fresh scan.
      return res.status(400).json({ error: "This preview has expired. Scan your website again." });
    }
    if (draftId) {
      const draft = await ScanDraft.findOne({ draftId }).lean();
      if (!draft || !draft.profileData) {
        return res.status(400).json({ error: "This preview has expired. Scan your website again." });
      }
      draftDomain = draft.domain;
      if (!isCompanyDomainMatch(cleanEmail, draftDomain)) {
        return res.status(400).json({ error: `Use your email at @${draftDomain} so we know you run it.` });
      }
      const claimed = await Startup.findOne({ domain: draftDomain, ownerId: { $ne: null } }).lean();
      if (claimed) {
        return res.status(409).json({ error: "This startup is already on SoloSaaS. Sign in instead." });
      }
    }

    if (await Ban.exists({ kind: "email", value: cleanEmail })) {
      return res.status(403).json({ error: "This email can't be used on SoloSaaS." });
    }

    const existingUser = await User.findOne({ email: cleanEmail });

    // "Forgot password" and "Email me a sign-in link" (a website that's already on SoloSaaS):
    // only an existing account gets a link, and, for a website, only the account that holds it.
    // The answer is the same either way, so nobody can find out which emails have accounts.
    if (req.body?.mode === "signin") {
      const generic = { ok: true, message: "If that email has an account, a sign-in link is on its way." };
      if (!existingUser || existingUser.status === "banned") return res.json(generic);
      const wantDomain = typeof req.body?.domain === "string" ? normalizeDomain(req.body.domain) : "";
      if (wantDomain) {
        const owned = existingUser.startupId ? await Startup.findById(existingUser.startupId).select("domain").lean() : null;
        if (owned?.domain !== wantDomain) return res.json(generic);
      }
    }

    const token = generateToken(32);
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    const purpose = existingUser ? "reset" : "signup";

    await AuthLink.create({
      userId: existingUser?._id || null,
      email: cleanEmail,
      tokenHash,
      purpose,
      draftId: draftId || null,
      expiresAt,
      ip: req.ip || "",
    });

    const appUrl = config.appUrl;
    const magicLink = `${appUrl}/account/verify?t=${token}${purpose === "reset" ? "&r=1" : ""}`;

    const mail = magicLinkEmail({ link: magicLink, domain: draftDomain, isNew: purpose === "signup" });
    await sendEmail({ to: cleanEmail, ...mail, template: "magic_link", ref: draftId || "" });
    if (existingUser) logEvent({ user: existingUser._id, startup: existingUser.startupId || null, kind: "link_sent", meta: { country: clientOf(req).country } });

    return res.json({ ok: true, message: req.body?.mode === "signin" ? "If that email has an account, a sign-in link is on its way." : "Check your inbox for a magic link" });
  } catch (err) {
    console.error("[auth] /start error:", err);
    return res.status(500).json({ error: "Failed to initiate sign-in" });
  }
});

/**
 * POST /api/auth/finish: Verify token, set password, link draft startup, return session
 */
router.post("/finish", limit({ name: "finish-ip", max: 20, windowMs: 15 * MIN }), async (req, res) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!token || !password) {
      return res.status(400).json({ error: "Token and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    if (password.length > 200) {
      return res.status(400).json({ error: "Password must be at most 200 characters" });
    }

    const tHash = hashToken(token);
    const link = await AuthLink.findOne({
      tokenHash: tHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!link) {
      return res.status(400).json({ error: "Invalid or expired verification link" });
    }

    const passwordHash = await hashPassword(password);
    let user = await User.findOne({ email: link.email });
    if (user?.status === "banned") {
      return res.status(403).json({ error: "This account is suspended." });
    }
    const isReset = !!user;

    if (!user) {
      user = await User.create({
        email: link.email,
        passwordHash,
        emailVerifiedAt: new Date(),
        role: "founder",
      });
    } else {
      user.passwordHash = passwordHash;
      user.emailVerifiedAt = user.emailVerifiedAt || new Date();
      // A new password signs out every other device.
      user.sessionVersion = (user.sessionVersion || 1) + 1;
      await user.save();
    }

    // Mark link as used
    link.usedAt = new Date();
    await link.save();

    // Attach ScanDraft if exists
    let startup = null;
    if (link.draftId || link.scanId) {
      const draft = link.draftId ? await ScanDraft.findOne({ draftId: link.draftId }) : await ScanDraft.findOne({ scanId: link.scanId });
      if (draft && draft.profileData) {
        const domain = draft.domain.toLowerCase().trim();
        const isDomainVerified = isCompanyDomainMatch(user.email, domain);

        const { profileVersion, sourcePages, ...profile } = draft.profileData;
        const slugBase = domain.replace(/\.[a-z]+$/i, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
        const slugTaken = await Startup.findOne({ slug: slugBase, domain: { $ne: domain } }).lean();
        startup = await Startup.findOneAndUpdate(
          { domain },
          {
            ...profile,
            slug: slugTaken ? domain.replace(/[^a-z0-9]+/gi, "-").toLowerCase() : slugBase,
            domain,
            ownerId: user._id,
            verified: isDomainVerified,
            status: "active",
            scannedAt: new Date(),
          },
          { upsert: true, new: true }
        );

        user.startupId = startup._id;
        if (isDomainVerified) {
          user.workEmailVerifiedAt = new Date();
        }
        await user.save();

        // Rescore startup matches in background
        rescoreStartupMatches(startup._id).catch(console.error);

        // Welcome email (from confirmation@): what SoloSaaS is, tools on offer, and how to offer a first seat.
        notifyWelcome({ user, startup });
      }
    }

    if (!startup && user.startupId) {
      startup = await Startup.findById(user.startupId);
    }

    const sessionJwt = signToken(user);
    res.cookie("sb_session", sessionJwt, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
    recordSignIn(req, user, isReset ? "password_reset" : "sign_in");

    const balance = startup ? await getWalletBalance(startup._id) : 0;
    const pool = startup ? await poolSummary(startup._id) : null;

    return res.json({
      ok: true,
      token: sessionJwt,
      user: {
        _id: user._id,
        email: user.email,
        role: user.role,
        verified: !!user.workEmailVerifiedAt,
      },
      startup,
      walletBalance: balance,
      pool,
    });
  } catch (err) {
    console.error("[auth] /finish error:", err);
    return res.status(500).json({ error: "Failed to complete verification" });
  }
});

/**
 * POST /api/auth/login: Standard email + password sign-in
 */
router.post("/login", limit({ name: "login-ip", max: 20, windowMs: 15 * MIN, message: "Too many sign-in attempts." }), async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const cleanEmail = tidyEmail(email);
    if (!cleanEmail || !password || password.length > 200) {
      return res.status(400).json({ error: "Invalid credentials" });
    }
    // At most 10 tries per address every 15 minutes, wherever they come from.
    const tries = hit("login-email", cleanEmail, 10, 15 * MIN);
    if (!tries.ok) {
      res.set("Retry-After", String(tries.retryAfter));
      return res.status(429).json({ error: "Too many sign-in attempts for this account. Try again in 15 minutes, or use a sign-in link.", code: "rate_limited" });
    }

    const user = await User.findOne({ email: cleanEmail }).select("+passwordHash");
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await checkPassword(password, user.passwordHash);
    if (!valid) {
      const c = clientOf(req);
      logEvent({ user: user._id, startup: user.startupId || null, kind: "sign_in_failed", meta: { browser: c.browser, os: c.os, country: c.country, ip: c.ip } });
      return res.status(401).json({ error: "Invalid email or password" });
    }
    if (user.status === "banned") {
      return res.status(403).json({ error: "This account is suspended. Write to hi@solosaas.co if you think this is a mistake." });
    }
    reset("login-email", cleanEmail);
    recordSignIn(req, user);

    const sessionJwt = signToken(user);
    res.cookie("sb_session", sessionJwt, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    const startup = user.startupId ? await Startup.findById(user.startupId) : null;
    const balance = startup ? await getWalletBalance(startup._id) : 0;
    const pool = startup ? await poolSummary(startup._id) : null;

    return res.json({
      ok: true,
      token: sessionJwt,
      user: {
        _id: user._id,
        email: user.email,
        role: user.role,
        verified: !!user.workEmailVerifiedAt,
      },
      startup,
      walletBalance: balance,
      pool,
    });
  } catch (err) {
    console.error("[auth] /login error:", err);
    return res.status(500).json({ error: "Sign-in failed" });
  }
});

/**
 * GET /api/auth/me: Current authenticated user state
 */
router.get("/me", requireAuth, async (req, res) => {
  try {
    const startup = req.user.startupId
      ? await Startup.findById(req.user.startupId)
      : null;
    const balance = startup ? await getWalletBalance(startup._id) : 0;
    const pool = startup ? await poolSummary(startup._id) : null;

    return res.json({
      user: {
        _id: req.user._id,
        email: req.user.email,
        role: req.user.role,
        verified: !!req.user.workEmailVerifiedAt,
      },
      startup,
      walletBalance: balance,
      pool,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch user state" });
  }
});

/**
 * POST /api/auth/logout: Sign out
 */
router.post("/logout", async (req, res) => {
  const token = req.cookies?.sb_session || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const payload = token ? verifyToken(token) : null;
  if (payload?.userId) logEvent({ user: payload.userId, startup: payload.startupId || null, kind: "sign_out" });
  if (payload?.jti) {
    await RevokedToken.updateOne(
      { jti: payload.jti },
      { $setOnInsert: { jti: payload.jti, expiresAt: new Date((payload.exp || Date.now() / 1000 + 30 * 86400) * 1000) } },
      { upsert: true }
    ).catch(() => {});
  }
  res.clearCookie("sb_session");
  return res.json({ ok: true });
});

export default router;
