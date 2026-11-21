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
