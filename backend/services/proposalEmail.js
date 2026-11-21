/**
 * "You have a new proposal" email, sent to the founder who RECEIVES a swap proposal.
 *
 * Email-client rules:
 *   - no images (nothing to block or download, no tracking pixel)
 *   - table layout + inline styles only (Gmail, Outlook, Apple Mail, Yahoo, mobile apps)
 *   - ONE link: the button to the proposal on solosaas.co. No other links, and no bare
 *     domains in the text either (mail apps turn "example.com" into a link), because
 *     links to unrelated sites make spam filters suspicious.
 *   - a bulletproof button (table cell with a background, so Outlook draws it too)
 *   - a hidden preheader for the inbox preview, and a plain-text version
 *   - on phones the two plan boxes stack: "You get" on top, "You give" below
 *   - every value taken from a startup profile is HTML-escaped
 */

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const BLUE = "#1a56db";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Break "word.word" patterns so mail apps don't auto-link a startup's name or tagline
// (e.g. "Cal.com"). A zero-width joiner after the dot is invisible to the reader.
const noAutoLink = (s) => esc(s).replace(/\.(?=[a-z])/gi, ".&#8203;");

const money = (n, currency = "USD") => {
  if (n == null) return "";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  } catch {
    return `$${n}`;
  }
};
const months = (m) => `${m} ${m === 1 ? "month" : "months"}`;
const day = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/**
 * data (from the RECIPIENT's point of view):
 * {
 *   to:   { name },                                 // startup receiving the proposal
 *   from: { name, tagline },                        // startup that proposed
 *   get:  { plan, months, monthlyPrice, currency, features[] },  // proposer's plan
 *   give: { plan, months, monthlyPrice, currency },              // recipient's own plan
 *   helpsWith: [],                                  // categories the proposer covers for the recipient
 *   link, respondBy                                 // proposal URL on solosaas.co, invite deadline
 * }
 */
export function proposalEmail(d) {
  const priceLine = (p) => {
    if (!p.monthlyPrice) return "";
    const total = Math.round(p.monthlyPrice * p.months);
    return `${money(p.monthlyPrice, p.currency)}/mo · ${money(total, p.currency)} value`;
  };
  const getPrice = priceLine(d.get);
  const givePrice = priceLine(d.give);
  const respondBy = day(d.respondBy);
  const subject = `${d.from.name} wants to swap plans with ${d.to.name}`;
  const pre = `${months(d.get.months)} of ${d.from.name} ${d.get.plan} for ${months(d.give.months)} of your ${d.give.plan} plan.`;

  const features = (d.get.features || [])
    .slice(0, 4)
    .map(
      (x) =>
        `<tr><td valign="top" style="width:18px;padding:3px 0;font-family:${FONT};font-size:13px;color:${BLUE};">&#10003;</td><td style="padding:3px 0;font-family:${FONT};font-size:13px;line-height:1.45;color:#404040;">${noAutoLink(x)}</td></tr>`
    )
    .join("");

  const box = (label, line, price, feats) => `
    <td class="col" valign="top" width="50%" style="border:1px solid #e5e5e5;border-radius:12px;padding:16px;">
      <div style="font-family:${FONT};font-size:12px;color:#737373;">${label}</div>
      <div style="margin-top:4px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1.35;color:#0a0a0a;">${line}</div>
      ${price ? `<div style="margin-top:2px;font-family:${FONT};font-size:13px;color:#737373;">${esc(price)}</div>` : ""}
      ${feats ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">${feats}</table>` : ""}
    </td>`;

  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(subject)}</title>
<style>
  @media (max-width:600px){
    .px{padding-left:20px!important;padding-right:20px!important;}
    .col{display:block!important;width:100%!important;box-sizing:border-box!important;}
    .gap{display:block!important;width:auto!important;height:12px!important;}
    .h1{font-size:22px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f5f5f5;opacity:0;">${noAutoLink(pre)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5" style="background:#f5f5f5;">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
      <tr><td bgcolor="#ffffff" class="px" style="background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;padding:32px;">
        <div style="font-family:${FONT};font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0a0a0a;"><img src="https://solosaas.co/logo-64.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:-5px;margin-right:6px;border:0;">SoloSaaS</div>
        <div style="margin-top:28px;font-family:${FONT};font-size:13px;font-weight:600;color:${BLUE};">New proposal</div>
        <h1 class="h1" style="margin:6px 0 0;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#0a0a0a;">${noAutoLink(d.from.name)} wants to swap plans with ${noAutoLink(d.to.name)}</h1>
        ${d.from.tagline ? `<p style="margin:8px 0 0;font-family:${FONT};font-size:15px;line-height:1.55;color:#525252;">${noAutoLink(d.from.name)}: ${noAutoLink(d.from.tagline)}</p>` : ""}

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;border-collapse:separate;">
          <tr>
            ${box(`You get · ${months(d.get.months)}`, `${noAutoLink(d.from.name)} ${noAutoLink(d.get.plan)}`, getPrice, features)}
            <td class="gap" width="12" style="width:12px;font-size:0;line-height:0;">&nbsp;</td>
            ${box(`You give · ${months(d.give.months)}`, `${noAutoLink(d.to.name)} ${noAutoLink(d.give.plan)}`, givePrice, "")}
          </tr>
        </table>

        ${d.helpsWith?.length ? `<p style="margin:20px 0 0;font-family:${FONT};font-size:14px;line-height:1.55;color:#404040;"><strong style="color:#0a0a0a;">Why it fits:</strong> ${noAutoLink(d.from.name)} helps you with ${esc(d.helpsWith.join(", "))}.</p>` : ""}

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
          <tr><td bgcolor="#0a0a0a" style="border-radius:10px;">
            <a href="${esc(d.link)}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px;">Review proposal</a>
          </td></tr>
        </table>
        <p style="margin:18px 0 0;font-family:${FONT};font-size:13px;line-height:1.55;color:#8a8a8a;">Respond by ${esc(respondBy)}. Nothing is shared until you both accept and add your codes.</p>
      </td></tr>
      <tr><td align="center" style="padding:20px 24px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#9a9a9a;">
        You're getting this because ${noAutoLink(d.to.name)} is on SoloSaaS.
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  const text = [
    `New proposal: ${d.from.name} wants to swap plans with ${d.to.name}.`,
    d.from.tagline ? `${d.from.name}: ${d.from.tagline}` : null,
    "",
    `You get:  ${months(d.get.months)} of ${d.from.name} ${d.get.plan}${getPrice ? ` (${getPrice})` : ""}`,
    `You give: ${months(d.give.months)} of ${d.to.name} ${d.give.plan}${givePrice ? ` (${givePrice})` : ""}`,
    d.get.features?.length ? `\nWhat's in ${d.get.plan}:\n${d.get.features.slice(0, 4).map((x) => `- ${x}`).join("\n")}` : null,
    d.helpsWith?.length ? `\nWhy it fits: ${d.from.name} helps you with ${d.helpsWith.join(", ")}.` : null,
    "",
    `Review proposal: ${d.link}`,
    `Respond by ${respondBy}. Nothing is shared until you both accept and add your codes.`,
    "",
    `You're getting this because ${d.to.name} is on SoloSaaS.`,
  ]
    .filter((x) => x !== null)
    .join("\n");

  return { subject, html, text };
}
