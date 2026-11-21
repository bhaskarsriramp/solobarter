import nodemailer from "nodemailer";
import MailLog from "../models/MailLog.js";

import config from "../config.js";

const { host: HOST, port: PORT, user: USER } = config.mail;
const PASS = () => config.mail.pass;
const FROM = config.mail.from || `SoloSaaS <${USER}>`;

// Two mailboxes on the same Zoho server: verify@ (sign-in links) and proposals@ (swap proposals).
const SENDERS = {
  default: { user: USER, pass: PASS, from: FROM },
  proposals: {
    user: config.proposalsMail.user,
    pass: () => config.proposalsMail.pass,
    from: config.proposalsMail.from || (config.proposalsMail.user ? `SoloSaaS <${config.proposalsMail.user}>` : null),
  },
  confirmation: {
    user: config.confirmationMail.user,
    pass: () => config.confirmationMail.pass,
    from: config.confirmationMail.from,
  },
};
const transports = {};

function getSender(name) {
  const s = SENDERS[name] || SENDERS.default;
  if (transports[name]) return { tp: transports[name], from: s.from };
  const pass = s.pass();
  // A mailbox whose password isn't set yet sends through the default one rather than not at all.
  if ((!pass || !s.user) && name !== "default") return getSender("default");
  if (!pass || !s.user) return { tp: null, from: s.from || FROM };
  transports[name] = nodemailer.createTransport({
    host: HOST,
    port: PORT,
    secure: PORT === 465,
    auth: { user: s.user, pass },
  });
  return { tp: transports[name], from: s.from };
}

/**
 * Send an email using nodemailer or console simulation if password is pending.
 */
export async function sendEmail({ to, subject, text, html, template = "generic", ref = "", sender = "default" }) {
  try {
    const { tp, from: FROM } = getSender(sender);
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
