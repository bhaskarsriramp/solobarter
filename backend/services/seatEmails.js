/**
 * Seat review emails:
 *   1. seatsReceivedEmail  → founder, from confirmation@solosaas.co, right after they submit seats
 *   2. seatsReviewedEmail  → founder, from confirmation@solosaas.co, when the admin approves/rejects them
 *   3. seatsAdminAlert     → hi@solosaas.co, the moment seats are saved, so they get reviewed fast
 *
 * Same email-client rules as the other templates: no images, table layout, inline styles, one
 * button link, hidden preheader, plain-text version, every profile value HTML-escaped.
 * Codes are never put in an email, only their last four characters.
 */
import config from "../config.js";
import User from "../models/User.js";
import Seat from "../models/Seat.js";
import Startup from "../models/Startup.js";
import { sendEmail } from "./mail.js";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const BLUE = "#1a56db";
const GREEN = "#047857";
const RED = "#b91c1c";
export const REVIEW_HOURS = 4;

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const noAutoLink = (s) => esc(s).replace(/\.(?=[a-z])/gi, ".&#8203;");
const money = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
const months = (m) => `${m} ${m === 1 ? "month" : "months"}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ── layout ── */

function layout({ preheader, eyebrow, eyebrowColor = BLUE, heading, body, button, footnote, to, footer }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(heading)}</title>
<style>@media (max-width:600px){.px{padding-left:20px!important;padding-right:20px!important;}.h1{font-size:22px!important;}.hide-sm{display:none!important;}}</style>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f5f5f5;opacity:0;">${noAutoLink(preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5" style="background:#f5f5f5;">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
      <tr><td bgcolor="#ffffff" class="px" style="background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;padding:32px;">
        <div style="font-family:${FONT};font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0a0a0a;"><img src="https://solosaas.co/logo-64.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:-5px;margin-right:6px;border:0;">SoloSaaS</div>
        <div style="margin-top:28px;font-family:${FONT};font-size:13px;font-weight:600;color:${eyebrowColor};">${esc(eyebrow)}</div>
        <h1 class="h1" style="margin:6px 0 0;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#0a0a0a;">${noAutoLink(heading)}</h1>
        ${body}
        ${
          button
            ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;"><tr><td bgcolor="#0a0a0a" style="border-radius:10px;"><a href="${esc(button.link)}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px;">${esc(button.label)}</a></td></tr></table>`
            : ""
        }
        ${footnote ? `<p style="margin:20px 0 0;font-family:${FONT};font-size:13px;line-height:1.55;color:#8a8a8a;">${footnote}</p>` : ""}
      </td></tr>
      <tr><td align="center" style="padding:20px 24px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#9a9a9a;">
        ${footer || `You're getting this because ${noAutoLink(to)} is on SoloSaaS.`} SoloSaaS is a product of Betafounder Enterprises.
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

const para = (html) => `<p style="margin:12px 0 0;font-family:${FONT};font-size:15px;line-height:1.6;color:#525252;">${html}</p>`;

/** One row per seat: ••••hint · plan · length · value · optional status. */
function seatTable(seats, { status = null } = {}) {
  const rows = seats
    .map((s, i) => {
      const st = status ? status(s) : null;
      return `<tr>
        <td style="padding:11px 14px;${i ? "border-top:1px solid #eeeeee;" : ""}font-family:${MONO};font-size:13px;color:#737373;white-space:nowrap;">&bull;&bull;&bull;&bull;${esc(s.hint || "")}</td>
        <td style="padding:11px 6px;${i ? "border-top:1px solid #eeeeee;" : ""}font-family:${FONT};font-size:14px;color:#0a0a0a;">${noAutoLink(s.plan?.name || "")} &middot; ${months(s.months)}${st?.note ? `<div style="margin-top:2px;font-size:12px;color:${RED};">${esc(st.note)}</div>` : ""}</td>
        <td align="right" style="padding:11px 14px;${i ? "border-top:1px solid #eeeeee;" : ""}font-family:${FONT};font-size:14px;font-weight:600;color:${st?.color || "#0a0a0a"};white-space:nowrap;">${st?.label || money(s.valueCents)}</td>
      </tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;border:1px solid #e5e5e5;border-radius:12px;border-collapse:separate;">${rows}</table>`;
}

function steps(items) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;">${items
    .map(
      ([title, text], i) => `<tr>
        <td valign="top" width="30" style="padding:6px 0;"><div style="width:22px;height:22px;border-radius:11px;background:#f5f5f5;border:1px solid #e5e5e5;font-family:${FONT};font-size:12px;font-weight:600;line-height:22px;text-align:center;color:#0a0a0a;">${i + 1}</div></td>
        <td style="padding:6px 0 6px 8px;font-family:${FONT};font-size:14px;line-height:1.55;color:#525252;"><strong style="color:#0a0a0a;">${esc(title)}.</strong> ${esc(text)}</td>
      </tr>`
    )
    .join("")}</table>`;
}

const total = (seats) => seats.reduce((n, s) => n + (s.valueCents || 0), 0);

/* ── 1. Founder: we got your seats ── */

export function seatsReceivedEmail({ startupName, seats, manualPlan = false }) {
  const n = seats.length;
  const subject = `We got your ${plural(n, `${startupName} seat`, `${startupName} seats`)}`;
  const heading = `Thanks! We're checking your ${plural(n, "seat", "seats")}`;
  const preheader = `Usually live within ${REVIEW_HOURS} hours. You can earn up to ${money(total(seats))} in credits.`;
  const body = [
    para(
      `We verify each code by hand to confirm it gives the plan and length you chose. <strong style="color:#0a0a0a;">We never redeem or use your codes ourselves.</strong> Once a code is confirmed, that seat becomes visible to founders on SoloSaaS, usually within <strong style="color:#0a0a0a;">${REVIEW_HOURS} hours</strong>. We'll email you as soon as it's live.`
    ),
    manualPlan ? para(`We'll also confirm the plan price you entered, since we couldn't read it from your website.`) : "",
    seatTable(seats),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;"><tr>
      <td style="font-family:${FONT};font-size:13px;color:#737373;">${plural(n, "seat", "seats")} submitted</td>
      <td align="right" style="font-family:${FONT};font-size:14px;font-weight:600;color:#0a0a0a;">You can earn up to ${money(total(seats))}</td>
    </tr></table>`,
    `<div style="margin-top:26px;font-family:${FONT};font-size:13px;font-weight:600;color:#0a0a0a;">What happens next</div>`,
    steps([
      ["We verify your codes by hand", `Without redeeming them, usually within ${REVIEW_HOURS} hours.`],
      ["Your seats become visible", "Every founder on SoloSaaS sees them on your card and can claim them."],
      ["You start claiming", "Claim any tool with credits as soon as one seat is approved, even before anyone claims yours."],
    ]),
  ].join("");
  const text = [
    heading,
    "",
    `We verify each code by hand to confirm it gives the plan and length you chose. We never redeem or use your codes ourselves. Once a code is confirmed, that seat becomes visible to founders on SoloSaaS, usually within ${REVIEW_HOURS} hours. We'll email you as soon as it's live.`,
    manualPlan ? "We'll also confirm the plan price you entered, since we couldn't read it from your website." : null,
    "",
    ...seats.map((s) => `- ****${s.hint} · ${s.plan?.name} · ${months(s.months)} · ${money(s.valueCents)}`),
    `You can earn up to ${money(total(seats))}.`,
    "",
    "What happens next:",
    `1. We verify your codes by hand, without redeeming them (usually within ${REVIEW_HOURS} hours).`,
    "2. Your seats become visible to every founder on SoloSaaS.",
    "3. Claim any tool with credits as soon as one seat is approved.",
    "",
    `View your seats: ${config.appUrl}/seats`,
  ]
    .filter((x) => x !== null)
    .join("\n");
  return {
    subject,
    text,
    html: layout({
      preheader,
      eyebrow: "Seats received",
      heading,
      body,
      button: { label: "View my seats", link: `${config.appUrl}/seats` },
      footnote: "Didn't submit these? Reply to this email and we'll take a look.",
      to: startupName,
    }),
  };
}

/* ── 2. Founder: your seats were reviewed ── */

export function seatsReviewedEmail({ startupName, approved = [], rejected = [] }) {
  const a = approved.length;
  const r = rejected.length;
  const allGood = a > 0 && r === 0;
  const subject = allGood
    ? `Your ${startupName} ${a === 1 ? "seat is" : "seats are"} live`
    : a > 0
      ? `${plural(a, "seat", "seats")} live, ${plural(r, "needs", "need")} a fix`
      : `Your ${startupName} ${r === 1 ? "seat needs" : "seats need"} a fix`;
  const heading = allGood ? `You're live! ${plural(a, "seat", "seats")} approved` : a > 0 ? `${plural(a, "seat", "seats")} approved, ${r} to fix` : `We couldn't approve your ${r === 1 ? "seat" : "seats"}`;
  const preheader = a > 0 ? "Founders can claim your seats now, and you can claim any tool with credits." : "Add a new code from your seats page and we'll check it again.";
  const seats = [...approved.map((s) => ({ ...s, _ok: true })), ...rejected.map((s) => ({ ...s, _ok: false }))];
  const body = [
    a > 0
      ? para(
          `Founders on SoloSaaS can now claim ${a === 1 ? "it" : "them"}, and you earn credits for each claim. <strong style="color:#0a0a0a;">You can start claiming tools right away</strong>: your balance can go as low as ${money(Math.abs(config.pool.floorCents))} below zero before anyone claims yours.`
        )
      : para("We checked your codes but couldn't confirm them in your billing setup. This is usually a typo, an expired code, or a code that gives a different plan or length."),
    seatTable(seats, {
      status: (s) =>
        s._ok
          ? { label: "&#10003; Live", color: GREEN }
          : { label: "&#10005; Not accepted", color: RED, note: s.rejectReason || "We couldn't verify this code" },
    }),
    r > 0 && a > 0 ? para(`For the ${r === 1 ? "one that wasn't" : "ones that weren't"} accepted, add a new code from your seats page and we'll check it again.`) : "",
  ].join("");
  const text = [
    heading,
    "",
    ...approved.map((s) => `LIVE  ****${s.hint} · ${s.plan?.name} · ${months(s.months)} · ${money(s.valueCents)}`),
    ...rejected.map((s) => `FIX   ****${s.hint} · ${s.plan?.name} · ${months(s.months)} — ${s.rejectReason || "couldn't verify this code"}`),
    "",
    a > 0 ? `Find tools to claim: ${config.appUrl}/explore` : `Fix your seats: ${config.appUrl}/seats`,
  ].join("\n");
  return {
    subject,
    text,
    html: layout({
      preheader,
      eyebrow: a > 0 ? "Seats approved" : "Seats need a fix",
      eyebrowColor: a > 0 ? GREEN : RED,
      heading,
      body,
      button: a > 0 ? { label: "Find tools to claim", link: `${config.appUrl}/explore` } : { label: "Fix my seats", link: `${config.appUrl}/seats` },
      footnote: a > 0 && r > 0 ? `Need help with a code? Reply to this email.` : "Questions? Reply to this email.",
      to: startupName,
    }),
  };
}

/* ── 3. Admin: new seats to review ── */

export function seatsAdminAlert({ startupName, domain, founderEmail, seats, quality, manualPlan = false, pendingTotal }) {
  const n = seats.length;
  const subject = `Review ${plural(n, "new seat", "new seats")} from ${startupName}`;
  const heading = `${startupName} submitted ${plural(n, "seat", "seats")}`;
  const flags = quality?.flags?.length ? quality.flags.join(" · ") : "";
  const facts = [
    ["Startup", `${noAutoLink(startupName)} (${noAutoLink(domain)})`],
    ["Founder", noAutoLink(founderEmail || "unknown")],
    ["Website check", quality?.score != null ? `${quality.score}/100 · ${quality.level}${flags ? `<div style="margin-top:2px;font-size:12px;color:#b45309;">${esc(flags)}</div>` : ""}` : "Not scored yet"],
    ["Plan price", manualPlan ? `<span style="color:#b45309;font-weight:600;">Entered by the founder — please confirm</span>` : "Read from their website"],
    ["Waiting in total", plural(pendingTotal ?? n, "seat", "seats")],
  ]
    .map(
      ([k, v], i) =>
        `<tr><td valign="top" style="padding:9px 0;${i ? "border-top:1px solid #eeeeee;" : ""}font-family:${FONT};font-size:13px;color:#737373;width:120px;">${k}</td><td style="padding:9px 0;${i ? "border-top:1px solid #eeeeee;" : ""}font-family:${FONT};font-size:14px;color:#0a0a0a;">${v}</td></tr>`
    )
    .join("");
  const body = [
    para(`Aim to review within ${REVIEW_HOURS} hours: the founder was told that's how long it usually takes.`),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;">${facts}</table>`,
    seatTable(seats),
  ].join("");
  const text = [
    heading,
    `Startup: ${startupName} (${domain})`,
    `Founder: ${founderEmail || "unknown"}`,
    `Website check: ${quality?.score != null ? `${quality.score}/100 ${quality.level}${flags ? ` — ${flags}` : ""}` : "not scored"}`,
    `Plan price: ${manualPlan ? "entered by the founder — confirm it" : "read from their website"}`,
    "",
    ...seats.map((s) => `- ****${s.hint} · ${s.plan?.name} · ${months(s.months)} · ${money(s.valueCents)}`),
    "",
    `Review: ${config.appUrl}/admin`,
  ].join("\n");
  return {
    subject,
    text,
    html: layout({
      preheader: `${plural(n, "seat", "seats")} waiting · founder expects them live within ${REVIEW_HOURS} hours`,
      eyebrow: "New seats to review",
      eyebrowColor: "#b45309",
      heading,
      body,
      button: { label: "Review in Admin", link: `${config.appUrl}/admin` },
      footnote: "Codes aren't included in this email. Open Admin to see and check them.",
      footer: "Sent to the SoloSaaS admin when a founder submits seats.",
    }),
  };
}

/* ── 4. Founder: welcome, right after they set their password ── */

// Shown until enough startups have live seats to list real categories.
export const DEFAULT_TOOL_KINDS = ["Database", "Hosting", "SEO", "AI visibility", "Analytics", "Email marketing", "Demo video", "Customer support", "Forms", "Monitoring"];

function chips(items) {
  return `<div style="margin-top:12px;font-size:0;line-height:0;">${items
    .map(
      (t) =>
        `<span style="display:inline-block;margin:0 6px 8px 0;padding:6px 11px;border:1px solid #e6e5ff;border-radius:999px;background:#f2f2ff;font-family:${FONT};font-size:13px;line-height:1.2;font-weight:500;color:#1511d9;">${esc(t)}</span>`
    )
    .join("")}</div>`;
}

export function welcomeEmail({ startupName, toolKinds = DEFAULT_TOOL_KINDS, liveTools = 0, floorDollars = 200, hasPlan = true }) {
  const subject = `Welcome to SoloSaaS, ${startupName}`;
  const heading = `You're in. Welcome to SoloSaaS!`;
  const kinds = (toolKinds.length ? toolKinds : DEFAULT_TOOL_KINDS).slice(0, 10);
  const body = [
    para(
      `SoloSaaS is where SaaS founders offer seats of their own product and claim the tools they need with <strong style="color:#0a0a0a;">credits</strong>. Nobody has to want ${noAutoLink(startupName)} back for you to get a tool.`
    ),
    `<div style="margin-top:24px;font-family:${FONT};font-size:13px;font-weight:600;color:#0a0a0a;">${liveTools > 0 ? `Tools founders are offering right now` : `The kinds of tools founders offer`}</div>`,
    chips(kinds),
    `<div style="margin-top:20px;font-family:${FONT};font-size:13px;font-weight:600;color:#0a0a0a;">Get your first tool in three steps</div>`,
    steps([
      ["Offer a seat of " + startupName, hasPlan ? "A coupon code or invite link for your paid plan, 1 to 12 months. One seat is enough to start." : "Add your plan price, then a coupon code or invite link for 1 to 12 months. One seat is enough to start."],
      ["We verify it by hand", "We never redeem or use your code. It's usually live within 4 hours, and we'll email you."],
      ["Claim any tool with credits", `Start claiming right away: your balance can go ${money(floorDollars * 100)} below zero. You earn credits back each time a founder claims your seat.`],
    ]),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;"><tr><td style="padding:14px 16px;border:1px solid #f6eee3;border-radius:12px;background:#fdfbf8;font-family:${FONT};font-size:14px;line-height:1.55;color:#525252;">
      <strong style="color:#0a0a0a;">Why seats?</strong> Every seat you offer puts ${noAutoLink(startupName)} in front of founders who are your likely customers, and every claim earns you credits for the tools you need.
    </td></tr></table>`,
  ].join("");
  const text = [
    heading,
    "",
    `SoloSaaS is where SaaS founders offer seats of their own product and claim the tools they need with credits. Nobody has to want ${startupName} back for you to get a tool.`,
    "",
    `${liveTools > 0 ? "Tools founders are offering right now" : "The kinds of tools founders offer"}: ${kinds.join(", ")}.`,
    "",
    "Get your first tool in three steps:",
    `1. Offer a seat of ${startupName}: a coupon code or invite link for your paid plan, 1 to 12 months.`,
    "2. We verify it by hand. We never redeem or use your code. Usually live within 4 hours.",
    `3. Claim any tool with credits. You can start right away: your balance can go ${money(floorDollars * 100)} below zero.`,
    "",
    `Offer your first seat: ${config.appUrl}/seats`,
  ].join("\n");
  return {
    subject,
    text,
    html: layout({
      preheader: `Offer one seat of ${startupName} and start claiming tools like ${kinds.slice(0, 3).join(", ")}.`,
      eyebrow: "Welcome",
      heading,
      body,
      button: { label: "Offer my first seat", link: `${config.appUrl}/seats` },
      footnote: "Questions or ideas? Just reply to this email; it comes straight to the founder.",
      to: startupName,
    }),
  };
}

/* ── sending ── */

const quiet = (p) => p.catch((e) => console.error("[seat-mail]", e.message));
const ownerEmail = async (startupId) => (await User.findOne({ startupId }).select("email").lean())?.email || null;

/** After a founder submits seats: confirmation to them, alert to the admin. */
export function notifySeatsSubmitted({ startup, seats, manualPlan, pendingTotal }) {
  return quiet(
    (async () => {
      const founderEmail = await ownerEmail(startup._id);
      if (founderEmail) {
        const m = seatsReceivedEmail({ startupName: startup.name, seats, manualPlan });
        await sendEmail({ to: founderEmail, ...m, template: "seats_received", ref: String(startup._id), sender: "confirmation" });
      }
      const a = seatsAdminAlert({ startupName: startup.name, domain: startup.domain, founderEmail, seats, quality: startup.quality, manualPlan, pendingTotal });
      await sendEmail({ to: config.adminAlertEmail, ...a, template: "seats_admin_alert", ref: String(startup._id), sender: "confirmation" });
    })()
  );
}

/**
 * Welcome email, once, when a founder finishes sign-up. The tool tags come from what
 * startups with live seats actually make, once there are a few; until then a default list.
 */
export function notifyWelcome({ user, startup }) {
  return quiet(
    (async () => {
      if (!user?.email || !startup) return;
      const live = await Seat.distinct("startupId", { status: "approved", startupId: { $ne: startup._id } });
      let kinds = [];
      if (live.length >= 3) {
        const rows = await Startup.find({ _id: { $in: live } }).select("offers").lean();
        const count = {};
        for (const r of rows) for (const o of r.offers || []) count[o] = (count[o] || 0) + 1;
        kinds = Object.keys(count).sort((a, b) => count[b] - count[a]);
      }
      const m = welcomeEmail({
        startupName: startup.name,
        toolKinds: kinds.length >= 4 ? kinds : DEFAULT_TOOL_KINDS,
        liveTools: kinds.length >= 4 ? live.length : 0,
        floorDollars: Math.abs(config.pool.floorCents / 100),
        hasPlan: (startup.plans || []).some((p) => Number(p.monthlyPrice) > 0) || Number(startup.proPrice?.monthly) > 0,
      });
      await sendEmail({ to: user.email, ...m, template: "welcome", ref: String(startup._id), sender: "confirmation" });
    })()
  );
}

/** After the admin reviews seats: one email per startup listing what was approved and rejected. */
export function notifySeatsReviewed({ startup, approved, rejected }) {
  return quiet(
    (async () => {
      const to = await ownerEmail(startup._id);
      if (!to) return;
      const m = seatsReviewedEmail({ startupName: startup.name, approved, rejected });
      await sendEmail({ to, ...m, template: "seats_reviewed", ref: String(startup._id), sender: "confirmation" });
    })()
  );
}
