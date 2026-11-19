import nodemailer from "nodemailer";
import MailLog from "../models/MailLog.js";

const HOST = process.env.SMTP_HOST || "smtp.titan.email";
const PORT = Number(process.env.SMTP_PORT || 465);
const USER = process.env.SMTP_USER || "hi@solosaas.co";
const PASS = () => process.env.SMTP_PASS || "";
const FROM = process.env.MAIL_FROM || `Solo Barter <${USER}>`;

let transport = null;

function getTransport() {
  if (transport) return transport;
  const pass = PASS();
  if (!pass) {
    return null;
  }
  transport = nodemailer.createTransport({
    host: HOST,
    port: PORT,
    secure: PORT === 465,
    auth: { user: USER, pass },
  });
  return transport;
}

/**
 * Send an email using nodemailer or console simulation if password is pending.
 */
export async function sendEmail({ to, subject, text, html, template = "generic", ref = "" }) {
  try {
    const tp = getTransport();
    let providerId = "logged_only";

    if (tp) {
      const res = await tp.sendMail({
        from: FROM,
        to,
        subject,
        text,
        html,
      });
      providerId = res.messageId;
      console.log(`[mail] Dispatched to ${to}: ${subject} (ID: ${providerId})`);
    } else {
      console.log(`\n================= [MAIL SIMULATION] =================`);
      console.log(`To: ${to}`);
      console.log(`From: ${FROM}`);
      console.log(`Subject: ${subject}`);
      console.log(`Text: \n${text}`);
      if (html) console.log(`HTML: \n${html}`);
      console.log(`====================================================\n`);
    }

    await MailLog.create({
      to,
      template,
      ref,
      providerId,
      sentAt: new Date(),
    }).catch(() => {});

    return true;
  } catch (err) {
    console.error("[mail] Failed to send email to", to, err.message);
    return false;
  }
}
