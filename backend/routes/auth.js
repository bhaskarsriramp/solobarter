import express from "express";
import config from "../config.js";
import User from "../models/User.js";
import Startup from "../models/Startup.js";
import ScanDraft from "../models/ScanDraft.js";
import AuthLink from "../models/AuthLink.js";
import {
  tidyEmail,
  isCompanyDomainMatch,
  hashPassword,
  checkPassword,
  generateToken,
  hashToken,
  signToken,
  verifyToken,
} from "../services/emailAuth.js";
import { sendEmail } from "../services/mail.js";
import { magicLinkEmail } from "../services/mailTemplates.js";
import { getWalletBalance } from "../services/fees.js";
import { rescoreStartupMatches } from "../services/match.js";
import { poolSummary } from "../services/credits.js";
import { notifyWelcome } from "../services/seatEmails.js";

const router = express.Router();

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

  req.user = user;
  next();
}

/**
 * POST /api/auth/start: Send magic link to email
 */
router.post("/start", async (req, res) => {
  try {
    const { email, scanId } = req.body;
    const cleanEmail = tidyEmail(email);
    if (!cleanEmail) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }

    // Signing up from a website scan: the email must be at that website's domain.
    let draftDomain = "";
    if (scanId) {
      const draft = await ScanDraft.findOne({ scanId }).lean();
      if (!draft) {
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

    const token = generateToken(32);
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    const existingUser = await User.findOne({ email: cleanEmail });
    const purpose = existingUser ? "reset" : "signup";

    await AuthLink.create({
      userId: existingUser?._id || null,
      email: cleanEmail,
      tokenHash,
      purpose,
      scanId: scanId || null,
      expiresAt,
      ip: req.ip || "",
    });

    const appUrl = config.appUrl;
    const magicLink = `${appUrl}/account/verify?t=${token}`;

    const mail = magicLinkEmail({ link: magicLink, domain: draftDomain, isNew: purpose === "signup" });
    await sendEmail({ to: cleanEmail, ...mail, template: "magic_link", ref: scanId || "" });

    return res.json({ ok: true, message: "Check your inbox for a magic link" });
  } catch (err) {
    console.error("[auth] /start error:", err);
    return res.status(500).json({ error: "Failed to initiate sign-in" });
  }
});

/**
 * POST /api/auth/finish: Verify token, set password, link draft startup, return session
 */
router.post("/finish", async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ error: "Token and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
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
      await user.save();
    }

    // Mark link as used
    link.usedAt = new Date();
    await link.save();

    // Attach ScanDraft if exists
    let startup = null;
    if (link.scanId) {
      const draft = await ScanDraft.findOne({ scanId: link.scanId });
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
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = tidyEmail(email);
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const user = await User.findOne({ email: cleanEmail }).select("+passwordHash");
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await checkPassword(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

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
router.post("/logout", (req, res) => {
  res.clearCookie("sb_session");
  return res.json({ ok: true });
});

export default router;
