/**
 * Launch: turn waitlist founders into SoloSaaS accounts, then email each a sign-in link.
 *
 * For every joined entry not launched yet:
 *   - a user (email verified: they entered our code), no password yet
 *   - the startup card from what we read on their site (the first founder at a domain owns it;
 *     teammates get an account linked to the same startup)
 *   - a 7-day link that lets them set a password and lands them in Explore
 * Then the waitlist switches off, so the landing page goes back to normal sign-up.
 */
import config from "../config.js";
import AuthLink from "../models/AuthLink.js";
import Startup from "../models/Startup.js";
import User from "../models/User.js";
import { WaitlistEntry, WaitlistSettings } from "../models/Waitlist.js";
import { generateToken, hashToken } from "./emailAuth.js";
import { sendEmail } from "./mail.js";
import { waitlistLaunchEmail } from "./mailTemplates.js";
import { rescoreStartupMatches } from "./match.js";

const LINK_DAYS = 7;

async function startupFor(entry, ownerId) {
  const domain = entry.domain;
  const existing = await Startup.findOne({ domain });
  if (existing?.ownerId) return existing;
  const { profileVersion, sourcePages, ...profile } = entry.profile || {};
  const slugBase = domain.replace(/\.[a-z]+$/i, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const slugTaken = await Startup.findOne({ slug: slugBase, domain: { $ne: domain } }).lean();
  return Startup.findOneAndUpdate(
    { domain },
    {
      ...profile,
      name: profile.name || domain,
      slug: slugTaken ? domain.replace(/[^a-z0-9]+/gi, "-").toLowerCase() : slugBase,
      domain,
      ownerId,
      verified: true,
      status: "active",
      scannedAt: new Date(),
    },
    { upsert: true, new: true }
  );
}

/** Create the account and startup for one entry and email the link. Safe to run again. */
export async function launchEntry(entry, founders) {
  let user = await User.findOne({ email: entry.email });
  if (!user) {
    user = await User.create({ email: entry.email, emailVerifiedAt: new Date(), workEmailVerifiedAt: new Date(), role: "founder" });
  }
  const startup = await startupFor(entry, user._id);
  if (!user.startupId) {
    user.startupId = startup._id;
    user.workEmailVerifiedAt = user.workEmailVerifiedAt || new Date();
    await user.save();
  }
  rescoreStartupMatches(startup._id).catch((e) => console.error("[waitlist] rescore:", e.message));

  const token = generateToken(32);
  await AuthLink.create({
    userId: user._id,
    email: user.email,
    tokenHash: hashToken(token),
    purpose: "reset",
    expiresAt: new Date(Date.now() + LINK_DAYS * 24 * 3600 * 1000),
    ip: "launch",
  });
  const link = `${config.appUrl}/account/verify?t=${token}`;
  const mail = waitlistLaunchEmail({ name: startup.name, link, position: entry.position, founders });
  await sendEmail({ to: user.email, ...mail, template: "waitlist_launch", ref: String(entry._id), sender: "confirmation" });

  entry.userId = user._id;
  entry.startupId = startup._id;
  entry.launchedAt = new Date();
  entry.launchError = "";
  await entry.save();
}

/** Launch everyone who joined. Returns { sent, failed }. */
export async function launchWaitlist(founders) {
  await WaitlistSettings.updateOne({ key: "main" }, { $set: { launchedAt: new Date(), on: false } });
  const entries = await WaitlistEntry.find({ status: "joined", launchedAt: null }).sort({ position: 1, createdAt: 1 });
  let sent = 0;
  let failed = 0;
  for (const e of entries) {
    try {
      await launchEntry(e, founders);
      sent++;
    } catch (err) {
      failed++;
      e.launchError = String(err.message || err).slice(0, 300);
      await e.save().catch(() => {});
      console.error(`[waitlist] launch ${e.email}:`, err.message);
    }
    await new Promise((r) => setTimeout(r, 1500)); // spread the emails a little
  }
  console.log(`[waitlist] launch done: ${sent} sent, ${failed} failed`);
  return { sent, failed };
}
