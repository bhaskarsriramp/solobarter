import crypto from "crypto";
import { promisify } from "util";
import jwt from "jsonwebtoken";

const scrypt = promisify(crypto.scrypt);
const N = 16384;
import config from "../config.js";
const JWT_SECRET = config.jwtSecret;

export const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "ymail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "mail.com",
  "aol.com",
  "zoho.com",
  "yandex.com",
  "gmx.com",
]);

export function tidyEmail(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (v.length > 254) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v : "";
}

export function normalizeDomain(rawUrlOrDomain) {
  if (!rawUrlOrDomain) return "";
  let d = String(rawUrlOrDomain).trim().toLowerCase();
  d = d.replace(/^https?:\/\//i, "");
  d = d.replace(/^www\./i, "");
  d = d.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
  return d;
}

/**
 * Checks whether the email address belongs to the startup's company domain.
 * Supports country codes (.co, .in, .io, .ai, .com, etc.) and subdomains.
 * Free email providers (gmail, yahoo, etc.) never match company domains.
 */
export function isCompanyDomainMatch(email, startupDomain) {
  const cleanEmail = tidyEmail(email);
  const cleanDomain = normalizeDomain(startupDomain);
  if (!cleanEmail || !cleanDomain) return false;

  const emailHost = cleanEmail.split("@")[1];
  if (!emailHost) return false;

  // Disallow common free consumer email providers
  if (FREE_EMAIL_PROVIDERS.has(emailHost)) {
    return false;
  }

  // Exact match (e.g. founder@mycompany.co with mycompany.co)
  if (emailHost === cleanDomain) return true;

  // Subdomain match (e.g. founder@mail.mycompany.in with mycompany.in)
  if (emailHost.endsWith(`.${cleanDomain}`)) return true;

  return false;
}

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(String(pw), salt, 64, {
    N,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${N}$${salt.toString("base64")}$${Buffer.from(hash).toString("base64")}`;
}

export async function checkPassword(pw, stored) {
  if (!stored) return false;
  const parts = String(stored).split("$");
  if (parts.length !== 4 || parts[0] !== "scrypt") return false;
  const [, nStr, saltBase64, hashBase64] = parts;
  const nVal = Number(nStr) || N;
  const salt = Buffer.from(saltBase64, "base64");
  const want = Buffer.from(hashBase64, "base64");
  const got = Buffer.from(
    await scrypt(String(pw), salt, want.length, {
      N: nVal,
      r: 8,
      p: 1,
      maxmem: 64 * 1024 * 1024,
    })
  );
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function signToken(user) {
  return jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      startupId: user.startupId ? user.startupId.toString() : null,
      role: user.role,
      sessionVersion: user.sessionVersion || 1,
    },
    JWT_SECRET,
    { expiresIn: "30d", jwtid: crypto.randomBytes(12).toString("base64url") }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}
