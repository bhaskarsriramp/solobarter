/**
 * Email templates. Plain, ink-on-white like the site: one line, one button.
 */

const wrap = (inner) => `<!doctype html>
<html><body style="margin:0;padding:0;background:#f6f6f6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f6;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e5e5e5;border-radius:16px;">
        <tr><td style="padding:32px 32px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0a0a0a;">
          <div style="font-size:17px;font-weight:600;letter-spacing:-0.01em;"><img src="https://solosaas.co/logo-64.png" width="22" height="22" alt="" style="display:inline-block;vertical-align:-5px;margin-right:6px;border:0;">SoloSaaS</div>
          ${inner}
        </td></tr>
      </table>
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:#a3a3a3;margin-top:16px;">
        SoloSaaS · solosaas.co
      </div>
    </td></tr>
  </table>
</body></html>`;

export function magicLinkEmail({ link, domain, isNew }) {
  const heading = isNew ? "Confirm your email" : "Sign in to SoloSaaS";
  const line = isNew
    ? `Confirm this address to claim ${domain ? `<strong>${domain}</strong>` : "your startup"} on SoloSaaS and set your password.`
    : "Use the button below to sign in and set a new password.";
  const button = isNew ? "Confirm and set password" : "Sign in";

  return {
    subject: isNew ? "Confirm your email for SoloSaaS" : "Your SoloSaaS sign-in link",
    text: `${heading}\n\n${line.replace(/<[^>]+>/g, "")}\n\n${link}\n\nThis link works for 10 minutes. If you didn't ask for it, ignore this email.`,
    html: wrap(`
          <h1 style="margin:28px 0 8px;font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;">${heading}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.55;color:#525252;">${line}</p>
          <a href="${link}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:15px;font-weight:500;padding:12px 20px;border-radius:10px;">${button}</a>
          <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#a3a3a3;">This link works for 10 minutes. If you didn't ask for it, you can ignore this email.</p>`),
  };
}

/** The 6-digit code that confirms a waitlist email. */
export function waitlistCodeEmail({ code, domain }) {
  const spaced = String(code).split("").join(" ");
  return {
    subject: `${code} is your SoloSaaS code`,
    text: `Your SoloSaaS code is ${code}\n\nEnter it on solosaas.co to join the waitlist${domain ? ` with ${domain}` : ""}. It works for 10 minutes.\n\nIf you didn't ask for it, ignore this email.`,
    html: wrap(`
          <h1 style="margin:28px 0 8px;font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;">Your code to join the waitlist</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#525252;">Enter this on solosaas.co${domain ? ` to join with <strong>${domain}</strong>` : ""}.</p>
          <div style="display:inline-block;padding:14px 22px;border:1px solid #e5e5e5;border-radius:12px;background:#fafafa;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.18em;color:#0a0a0a;">${spaced}</div>
          <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#a3a3a3;">This code works for 10 minutes. If you didn't ask for it, you can ignore this email.</p>`),
  };
}

/** Launch day: SoloSaaS is open, with a sign-in link that sets their password. */
export function waitlistLaunchEmail({ name, link, position, founders }) {
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const subject = `SoloSaaS is open. ${founders} startups are in`;
  const p = (t) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#525252;">${t}</p>`;
  return {
    subject,
    text: [
      `SoloSaaS is open, and ${name} is in.`,
      "",
      `You joined the waitlist as #${position}. ${founders} startups joined with you, and you can see all of them now: what they make, who it's for, and the plans they'd offer.`,
      "",
      "Found a tool you'd use? Offer a seat or two of your own plan. Once a seat is approved you get a $200 credit line, so you can claim right away, before anyone claims yours.",
      "",
      `See the startups: ${link}`,
      "",
      "The link works for 7 days and lets you set your password. Questions? Just reply.",
    ].join("\n"),
    html: wrap(`
          <h1 style="margin:28px 0 14px;font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;">SoloSaaS is open, and ${esc(name)} is in</h1>
          ${p(`You joined the waitlist as #${esc(position)}. <strong style="color:#0a0a0a;">${esc(founders)} startups</strong> joined with you, and you can see all of them now: what they make, who it's for, and the plans they'd offer.`)}
          ${p("Found a tool you'd use? Offer a seat or two of your own plan. Once a seat is approved you get a $200 credit line, so you can claim right away, before anyone claims yours.")}
          <a href="${link}" style="display:inline-block;margin-top:6px;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:15px;font-weight:500;padding:12px 20px;border-radius:10px;">See the startups</a>
          <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#a3a3a3;">The link works for 7 days and lets you set your password. Questions? Just reply to this email.</p>`),
  };
}
