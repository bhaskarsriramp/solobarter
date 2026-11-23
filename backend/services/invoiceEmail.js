/**
 * The invoice email sent once a Lifetime payment is confirmed (after Razorpay's signature checks
 * out in POST /api/billing/verify). Sent from confirmation@solosaas.co.
 *
 * Same email-client rules as poolEmails.js: table layout, inline styles, one button, a hidden
 * preheader, a plain-text version, and every value HTML-escaped.
 */
import config from "../config.js";
import { sendEmail } from "./mail.js";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

// The seller, as on the legal pages (web/src/pages/legal/company.js).
export const SELLER = {
  name: "Betafounder Enterprises",
  brand: "SoloSaaS",
  address: "Hyderabad, Telangana, India",
  email: "hi@solosaas.co",
  site: "solosaas.co",
};

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
// Stops mail apps turning "acme.io" into a link.
const noAutoLink = (s) => esc(s).replace(/\.(?=[a-z])/gi, ".&#8203;");

export const invoiceNumber = (n) => `SS-LT-${String(n).padStart(4, "0")}`;

export const moneyText = (amount, currency) =>
  currency === "INR" ? `₹${Number(amount).toLocaleString("en-IN")}` : `$${Number(amount).toFixed(2)}`;

const countryName = (code) => {
  try {
    return code ? new Intl.DisplayNames(["en"], { type: "region" }).of(String(code).toUpperCase()) || code : "";
  } catch {
    return code || "";
  }
};

const dateText = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const timeText = (d) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) + " IST";

/**
 * Build the Lifetime invoice.
 * @param {object} p
 * @param {number} p.number        Lifetime member number (1-100); also the invoice number
 * @param {number} p.total         how many Lifetime deals exist (100)
 * @param {number} p.monthlyClaims claims a month without fees (10)
 * @param {string} p.startupName   billed to
 * @param {string} p.email         billed to
 * @param {string} p.country       ISO code, e.g. "IN"
 * @param {number} p.amount        whole units paid
 * @param {"INR"|"USD"} p.currency
 * @param {string} p.paymentId     Razorpay payment id
 * @param {string} p.orderId       Razorpay order id
 * @param {Date}   p.paidAt
 */
export function lifetimeInvoiceEmail(p) {
  const no = invoiceNumber(p.number);
  const paid = moneyText(p.amount, p.currency);
  const subject = `Your SoloSaaS Lifetime invoice (${no})`;
  const link = `${config.appUrl || "https://solosaas.co"}/explore`;
  const preheader = `Payment of ${paid} received. You're Lifetime member #${p.number} of ${p.total}.`;

  const label = (t) => `<div style="font-family:${FONT};font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#8a8a8a;">${esc(t)}</div>`;
  const line = (t, opts = "") => `<div style="margin-top:4px;font-family:${FONT};font-size:14px;line-height:1.5;color:#0a0a0a;${opts}">${t}</div>`;
  const meta = (k, v, mono = false) =>
    `<tr><td style="padding:5px 0;font-family:${FONT};font-size:13px;color:#737373;">${esc(k)}</td><td align="right" style="padding:5px 0;font-family:${mono ? MONO : FONT};font-size:13px;color:#0a0a0a;">${noAutoLink(v)}</td></tr>`;

  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(subject)}</title>
<style>@media (max-width:600px){.px{padding-left:20px!important;padding-right:20px!important;}.col{display:block!important;width:100%!important;padding:0 0 16px 0!important;text-align:left!important;}.h1{font-size:22px!important;}}</style>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f5f5f5;opacity:0;">${esc(preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5" style="background:#f5f5f5;">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
      <tr><td bgcolor="#ffffff" class="px" style="background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;padding:32px;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-family:${FONT};font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0a0a0a;"><img src="https://solosaas.co/logo-64.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:-5px;margin-right:6px;border:0;">SoloSaaS</td>
          <td align="right" style="font-family:${FONT};font-size:12px;font-weight:600;color:#059669;"><span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;">Paid</span></td>
        </tr></table>

        <div style="margin-top:28px;font-family:${FONT};font-size:13px;font-weight:600;color:#1a56db;">Payment received</div>
        <h1 class="h1" style="margin:6px 0 0;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#0a0a0a;">Welcome to SoloSaaS Lifetime</h1>
        <p style="margin:12px 0 0;font-family:${FONT};font-size:15px;line-height:1.55;color:#525252;">Thanks for backing SoloSaaS. You're Lifetime member #${esc(p.number)} of ${esc(p.total)}. From today, your claims have no fee, up to ${esc(p.monthlyClaims)} a month, for as long as SoloSaaS runs. Your invoice is below.</p>

        <!-- Invoice -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;border:1px solid #e5e5e5;border-radius:12px;">
          <tr><td style="padding:20px 20px 4px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="font-family:${FONT};font-size:18px;font-weight:700;letter-spacing:-0.01em;color:#0a0a0a;">Invoice</td>
              <td align="right" style="font-family:${MONO};font-size:13px;color:#525252;">${esc(no)}</td>
            </tr></table>
          </td></tr>

          <tr><td style="padding:12px 20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td class="col" valign="top" width="50%" style="padding-right:12px;">
                ${label("Billed to")}
                ${line(noAutoLink(p.startupName), "font-weight:600;")}
                ${line(noAutoLink(p.email), "color:#525252;")}
                ${p.country ? line(esc(countryName(p.country)), "color:#525252;") : ""}
              </td>
              <td class="col" valign="top" width="50%" style="padding-left:12px;">
                ${label("From")}
                ${line(`${esc(SELLER.name)} (${esc(SELLER.brand)})`, "font-weight:600;")}
                ${line(esc(SELLER.address), "color:#525252;")}
                ${line(noAutoLink(SELLER.email), "color:#525252;")}
              </td>
            </tr></table>
          </td></tr>

          <tr><td style="padding:20px 20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding:0 0 8px;border-bottom:1px solid #eeeeee;font-family:${FONT};font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#8a8a8a;">Item</td>
                <td align="center" style="padding:0 0 8px;border-bottom:1px solid #eeeeee;font-family:${FONT};font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#8a8a8a;">Qty</td>
                <td align="right" style="padding:0 0 8px;border-bottom:1px solid #eeeeee;font-family:${FONT};font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#8a8a8a;">Amount</td>
              </tr>
              <tr>
                <td valign="top" style="padding:12px 12px 12px 0;border-bottom:1px solid #eeeeee;">
                  <div style="font-family:${FONT};font-size:14px;font-weight:600;color:#0a0a0a;">SoloSaaS Lifetime deal</div>
                  <div style="margin-top:3px;font-family:${FONT};font-size:13px;line-height:1.5;color:#737373;">One-time payment. No claim fees for up to ${esc(p.monthlyClaims)} claims a month, for as long as SoloSaaS runs. Member #${esc(p.number)} of ${esc(p.total)}.</div>
                </td>
                <td align="center" valign="top" style="padding:12px 0;border-bottom:1px solid #eeeeee;font-family:${FONT};font-size:14px;color:#0a0a0a;">1</td>
                <td align="right" valign="top" style="padding:12px 0;border-bottom:1px solid #eeeeee;font-family:${FONT};font-size:14px;color:#0a0a0a;white-space:nowrap;">${esc(paid)}</td>
              </tr>
              <tr>
                <td colspan="2" style="padding:14px 0 0;font-family:${FONT};font-size:15px;font-weight:700;color:#0a0a0a;">Total paid</td>
                <td align="right" style="padding:14px 0 0;font-family:${FONT};font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#0a0a0a;white-space:nowrap;">${esc(paid)}</td>
              </tr>
              <tr><td colspan="3" align="right" style="padding:2px 0 0;font-family:${FONT};font-size:12px;color:#8a8a8a;">${esc(p.currency)}</td></tr>
            </table>
          </td></tr>

          <tr><td style="padding:16px 20px 18px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #eeeeee;padding-top:8px;">
              ${meta("Invoice date", dateText(p.paidAt))}
              ${meta("Paid on", `${dateText(p.paidAt)}, ${timeText(p.paidAt)}`)}
            </table>
          </td></tr>
        </table>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td bgcolor="#0a0a0a" style="border-radius:10px;"><a href="${esc(link)}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px;">Start claiming tools</a></td></tr></table>

        <p style="margin:18px 0 0;font-family:${FONT};font-size:13px;line-height:1.55;color:#8a8a8a;">Keep this email for your records. Need a business name or tax ID on the invoice, or have a question about this payment? Reply to this email or write to ${noAutoLink(SELLER.email)}.</p>
      </td></tr>
      <tr><td align="center" style="padding:20px 24px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#9a9a9a;">${esc(SELLER.name)} · ${esc(SELLER.address)}<br>You're getting this because ${noAutoLink(p.startupName)} bought SoloSaaS Lifetime.</td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  const text = [
    "Payment received: Welcome to SoloSaaS Lifetime",
    "",
    `Thanks for backing SoloSaaS. You're Lifetime member #${p.number} of ${p.total}. From today, your claims have no fee, up to ${p.monthlyClaims} a month, for as long as SoloSaaS runs.`,
    "",
    `INVOICE ${no} (PAID)`,
    "",
    "Billed to:",
    p.startupName,
    p.email,
    p.country ? countryName(p.country) : null,
    "",
    "From:",
    `${SELLER.name} (${SELLER.brand})`,
    SELLER.address,
    SELLER.email,
    "",
    `SoloSaaS Lifetime deal x1: ${paid}`,
    `One-time payment. No claim fees for up to ${p.monthlyClaims} claims a month, for as long as SoloSaaS runs. Member #${p.number} of ${p.total}.`,
    `Total paid: ${paid} ${p.currency}`,
    "",
    `Invoice date: ${dateText(p.paidAt)}`,
    `Paid on: ${dateText(p.paidAt)}, ${timeText(p.paidAt)}`,
    "",
    `Start claiming tools: ${link}`,
    "",
    `Keep this email for your records. Need a business name or tax ID on the invoice, or have a question about this payment? Reply to this email or write to ${SELLER.email}.`,
  ]
    .filter((x) => x !== null)
    .join("\n");

  return { subject, html, text, number: no };
}

/** Send it. Never throws: a mail failure must not break the payment confirmation. */
export async function sendLifetimeInvoice(p) {
  try {
    const { subject, html, text } = lifetimeInvoiceEmail(p);
    await sendEmail({ to: p.email, subject, html, text, template: "lifetime-invoice", ref: String(p.paymentId || ""), sender: "confirmation" });
  } catch (err) {
    console.error("[invoice] Lifetime invoice email failed:", err.message);
  }
}
