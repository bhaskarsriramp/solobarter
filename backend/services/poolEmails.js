/**
 * Credit Pool emails. Same email-client rules as proposalEmail.js: no images, table layout,
 * inline styles, one button link, a hidden preheader, a plain-text version, and every value
 * from a startup profile HTML-escaped.
 */
import config from "../config.js";
import User from "../models/User.js";
import Startup from "../models/Startup.js";
import { sendEmail } from "./mail.js";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const BLUE = "#1a56db";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const noAutoLink = (s) => esc(s).replace(/\.(?=[a-z])/gi, ".&#8203;");

export const credits = (cents) => `$${(Math.abs(cents) / 100).toFixed(cents % 100 ? 2 : 0)}`;
const months = (m) => `${m} ${m === 1 ? "month" : "months"}`;

/** Build one simple email: eyebrow, heading, paragraphs, an optional facts table, one button. */
export function poolEmail({ eyebrow, heading, amount = "", paragraphs = [], facts = [], button, footnote = "", to }) {
  const factRows = facts
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;font-family:${FONT};font-size:13px;color:#737373;">${esc(k)}</td><td align="right" style="padding:6px 0;font-family:${FONT};font-size:14px;font-weight:600;color:#0a0a0a;">${noAutoLink(v)}</td></tr>`
    )
    .join("");
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(heading)}</title>
<style>@media (max-width:600px){.px{padding-left:20px!important;padding-right:20px!important;}.h1{font-size:22px!important;}}</style>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f5f5f5;opacity:0;">${noAutoLink(paragraphs[0] || heading)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5" style="background:#f5f5f5;">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
      <tr><td bgcolor="#ffffff" class="px" style="background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;padding:32px;">
        <div style="font-family:${FONT};font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0a0a0a;"><img src="https://solosaas.co/logo-64.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:-5px;margin-right:6px;border:0;">SoloSaaS</div>
        <div style="margin-top:28px;font-family:${FONT};font-size:13px;font-weight:600;color:${BLUE};">${esc(eyebrow)}</div>
        ${
          amount
            ? `<div style="margin:14px 0 4px;font-family:${FONT};font-size:60px;line-height:1;font-weight:800;letter-spacing:-0.04em;color:#0a0a0a;"><span style="color:#059669;">+</span>${esc(amount)}</div>`
            : `<h1 class="h1" style="margin:6px 0 0;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#0a0a0a;">${noAutoLink(heading)}</h1>`
        }
        ${paragraphs.map((p) => `<p style="margin:12px 0 0;font-family:${FONT};font-size:15px;line-height:1.55;color:#525252;">${noAutoLink(p)}</p>`).join("")}
        ${factRows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border-top:1px solid #eeeeee;border-bottom:1px solid #eeeeee;">${factRows}</table>` : ""}
        ${
          button
            ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td bgcolor="#0a0a0a" style="border-radius:10px;"><a href="${esc(button.link)}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px;">${esc(button.label)}</a></td></tr></table>`
            : ""
        }
        ${footnote ? `<p style="margin:18px 0 0;font-family:${FONT};font-size:13px;line-height:1.55;color:#8a8a8a;">${noAutoLink(footnote)}</p>` : ""}
      </td></tr>
      <tr><td align="center" style="padding:20px 24px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#9a9a9a;">You're getting this because ${noAutoLink(to)} is on SoloSaaS.</td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
  const text = [
    `${eyebrow}: ${heading}`,
    "",
    ...paragraphs,
    facts.length ? "" : null,
    ...facts.map(([k, v]) => `${k}: ${v}`),
    button ? `\n${button.label}: ${button.link}` : null,
    footnote ? `\n${footnote}` : null,
  ]
    .filter((x) => x !== null)
    .join("\n");
  return { html, text };
}

async function ownerEmail(startupId) {
  const user = await User.findOne({ startupId }).select("email").lean();
  return user?.email || null;
}

async function send(startupId, subject, body, template, ref, sender = "proposals") {
  const [to, startup] = await Promise.all([ownerEmail(startupId), Startup.findById(startupId).select("name").lean()]);
  if (!to) return;
  const { html, text } = poolEmail({ ...body, to: startup?.name || "your startup" });
  await sendEmail({ to, subject, html, text, template, ref: String(ref || ""), sender });
}

const claimLink = (claim) => `${config.appUrl}/claims/${claim._id}`;
const planLine = (claim, giverName) => `${months(claim.months)} of ${giverName} ${claim.plan?.name || ""}`.trim();

/** Fire-and-forget wrapper: an email failure never breaks the request that caused it. */
const quiet = (p) => p.catch((e) => console.error("[pool-mail]", e.message));

export function notifySeatClaimed(claim, claimer, giver) {
  return quiet(
    send(
      giver._id,
      `${claimer.name} claimed a ${giver.name} seat`,
      {
        eyebrow: "Seat claimed",
        heading: `${claimer.name} claimed a ${giver.name} seat`,
        paragraphs: [
          `They now have your code for ${planLine(claim, giver.name)}. You don't need to do anything.`,
          `Your ${credits(claim.valueCents)} in credits land once they confirm it works, or automatically after 24 hours.`,
        ],
        facts: [
          ["Seat", planLine(claim, giver.name)],
          ["You earn", `${credits(claim.valueCents)} credits`],
        ],
        button: { label: "View claim", link: claimLink(claim) },
      },
      "pool_claimed",
      claim._id
    )
  );
}

/** "Pro" → "Pro plan"; leaves "Starter Plan" alone. */
const planName = (claim) => {
  const n = (claim.plan?.name || "").trim();
  return !n ? "plan" : /plan$/i.test(n) ? n : `${n} plan`;
};

/**
 * Credits earned. Two versions:
 *  - confirmed: the claimer tapped "It works", so we can say they're using the plan.
 *  - automatic: no report within the window. We don't know they signed up, so we only say what was earned.
 */
export function notifyCreditsEarned(claim, giver, { paused = false, confirmed = false, claimerName = "", balanceCents = null } = {}) {
  const amount = credits(claim.valueCents);
  const who = claimerName || "A founder";
  const pausedLine = paused ? `Your balance reached the ${credits(config.pool.ceilingCents)} limit, so your seats are paused until you spend some credits.` : null;
  const facts = balanceCents === null ? [] : [["New balance", credits(balanceCents)]];
  const button = { label: "See your credits", link: `${config.appUrl}/wallet` };
  const body = confirmed
    ? {
        eyebrow: "Credits earned",
        heading: `${who} is now using ${giver.name} ${planName(claim)}`,
        amount,
        paragraphs: [`${who} claimed ${months(claim.months)} of ${giver.name} ${claim.plan?.name || ""} and confirmed it works. The credits are yours to spend on any tool on SoloSaaS.`.replace("  ", " "), pausedLine].filter(Boolean),
        facts,
        button,
      }
    : {
        eyebrow: "Credits earned",
        heading: `You earned ${amount} in credits`,
        amount,
        paragraphs: [`Your credits from a ${giver.name} ${claim.plan?.name || ""} seat have landed.`.replace("  ", " ") + ` Use them to claim other founders' tools on SoloSaaS.`, pausedLine].filter(Boolean),
        facts,
        button,
      };
  return quiet(send(giver._id, body.heading, body, confirmed ? "pool_earned_confirmed" : "pool_earned", claim._id, "confirmation"));
}

export function notifyCodeReported(claim, claimer, giver) {
  return quiet(
    send(
      giver._id,
      `Action needed: ${claimer.name} reported a problem with your code`,
      {
        eyebrow: "Code reported",
        heading: `${claimer.name} says the ${giver.name} code didn't work`,
        paragraphs: [
          claim.report?.reason ? `Reason: ${claim.report.reason}${claim.report.note ? ` (${claim.report.note})` : ""}.` : "They reported a problem with the code.",
          "Send a working code within 24 hours. If you don't, their credits go back to them and you earn nothing for this seat.",
        ],
        button: { label: "Send a new code", link: claimLink(claim) },
      },
      "pool_reported",
      claim._id
    )
  );
}

export function notifyCodeReplaced(claim, claimer, giver) {
  return quiet(
    send(
      claimer._id,
      `${giver.name} sent you a new code`,
      {
        eyebrow: "New code",
        heading: `${giver.name} sent you a new code`,
        paragraphs: ["Open your claim to see it. You have 24 hours to check it works."],
        button: { label: "Open claim", link: claimLink(claim) },
      },
      "pool_replaced",
      claim._id
    )
  );
}

export function notifyRefunded(claim, claimer, giver) {
  return quiet(
    send(
      claimer._id,
      `Your ${credits(claim.valueCents)} credits are back`,
      {
        eyebrow: "Refunded",
        heading: `Your ${credits(claim.valueCents)} credits are back`,
        paragraphs: [`${giver.name} didn't send a working code in time, so the claim was closed and your credits returned.`],
        button: { label: "Find another tool", link: `${config.appUrl}/explore` },
      },
      "pool_refunded",
      claim._id
    )
  );
}

export function notifyLapseReported(claim, claimer, giver) {
  return quiet(
    send(
      giver._id,
      `Action needed: ${claimer.name} says their ${giver.name} seat stopped working`,
      {
        eyebrow: "Seat stopped working",
        heading: `${claimer.name} lost access to ${giver.name}`,
        paragraphs: [
          claim.lapse?.reason ? `Reason: ${claim.lapse.reason}${claim.lapse.note ? ` (${claim.lapse.note})` : ""}.` : "They say the plan they claimed stopped working.",
          `Seats must stay active for the whole ${months(claim.months)}. Restore their access within 3 days, or send a new code. If you don't, their unused months are refunded in credits and taken back from your balance.`,
        ],
        button: { label: "Restore access", link: claimLink(claim) },
      },
      "pool_lapse_reported",
      claim._id
    )
  );
}

export function notifyLapseRestored(claim, claimer, giver) {
  return quiet(
    send(
      claimer._id,
      `${giver.name} says your access is back`,
      {
        eyebrow: "Access restored",
        heading: `${giver.name} restored your seat`,
        paragraphs: [
          claim.lapse?.restoreNote ? `Their note: "${claim.lapse.restoreNote}"` : "Check your account works again.",
          "Still not working? Open the claim and report it again. SoloSaaS will look at it.",
        ],
        button: { label: "Open claim", link: claimLink(claim) },
      },
      "pool_lapse_restored",
      claim._id
    )
  );
}

export function notifyLapseRefunded(claim, claimer, giver) {
  const back = credits(claim.lapse?.refundCents || 0);
  const m = months(claim.lapse?.unusedMonths || 0);
  return Promise.all([
    quiet(
      send(
        claimer._id,
        `${back} credits back for your ${giver.name} seat`,
        {
          eyebrow: "Refunded",
          heading: `${back} credits are back`,
          paragraphs: [`Your ${giver.name} seat stopped working, so you got ${back} back for the ${m} you couldn't use.`],
          button: { label: "Find another tool", link: `${config.appUrl}/explore` },
        },
        "pool_lapse_refunded",
        claim._id
      )
    ),
    quiet(
      send(
        giver._id,
        `${back} credits taken back for a seat that stopped working`,
        {
          eyebrow: "Credits taken back",
          heading: `${back} taken back from your balance`,
          paragraphs: [
            `${claimer.name}'s ${giver.name} seat stopped working with ${m} left, so the credits you earned for those months went back to them.`,
            "Seats must stay active for their whole length. Startups that take seats back can be paused or removed from SoloSaaS.",
          ],
        },
        "pool_lapse_clawback",
        claim._id
      )
    ),
  ]);
}

export function notifySeatsReviewed(startupId, startupName, approved, rejected, reason) {
  const ok = approved > 0;
  return quiet(
    send(
      startupId,
      ok ? `Your ${startupName} seats are live` : `Some ${startupName} seats need a fix`,
      {
        eyebrow: "Seats reviewed",
        heading: ok ? `${approved} ${approved === 1 ? "seat is" : "seats are"} live` : "Some seats need a fix",
        paragraphs: [
          ok ? "Founders can now claim them, and you can claim other tools with credits." : null,
          rejected ? `${rejected} ${rejected === 1 ? "code was" : "codes were"} not accepted${reason ? `: ${reason}` : ""}. Add new ones from your seats page.` : null,
        ].filter(Boolean),
        button: { label: ok ? "Find tools to claim" : "Fix my seats", link: `${config.appUrl}/${ok ? "explore" : "seats"}` },
      },
      "pool_reviewed",
      startupId
    )
  );
}

/** A founder tapped "I want this" on a startup with no seats: tell its owner, with the running count. */
export function notifyWanted(target, wanter, count) {
  const others = count - 1;
  return quiet(
    send(
      target._id,
      count === 1 ? `${wanter.name} wants a seat of ${target.name}` : `${count} founders want a seat of ${target.name}`,
      {
        eyebrow: "Founders are waiting",
        heading: count === 1 ? `${wanter.name} wants a seat of ${target.name}` : `${count} founders want a seat of ${target.name}`,
        paragraphs: [
          `${wanter.name}${others > 0 ? ` and ${others} other ${others === 1 ? "founder" : "founders"}` : ""} would like to claim ${target.name}, but you haven't offered any seats yet.`,
          "Add a seat (a coupon code or invite link for your paid plan) and earn credits every time a founder claims it. You can spend them on any tool on SoloSaaS.",
        ],
        button: { label: "Offer a seat", link: `${config.appUrl}/seats` },
      },
      "pool_wanted",
      target._id
    )
  );
}
