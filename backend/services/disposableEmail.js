/**
 * Throwaway inboxes and free providers, so only founders with a real company inbox can join.
 *
 *   isDisposableDomain(d)  known temporary-mail services (and their look-alikes)
 *   canReceiveMail(d)      the domain has mail servers (MX). A domain with none can't get our OTP,
 *                          so it is either mistyped or made up.
 */
import dns from "dns";

const DISPOSABLE = new Set([
  "10minutemail.com", "10minutemail.net", "20minutemail.com", "33mail.com", "anonaddy.me", "burnermail.io",
  "byom.de", "dispostable.com", "dropmail.me", "emailondeck.com", "emailfake.com", "fakeinbox.com", "fakemail.net",
  "getairmail.com", "getnada.com", "nada.email", "guerrillamail.com", "guerrillamail.net", "guerrillamail.org",
  "guerrillamail.biz", "guerrillamail.de", "guerrillamailblock.com", "sharklasers.com", "grr.la", "pokemail.net",
  "spam4.me", "inboxkitten.com", "incognitomail.org", "mail.tm", "mail.gw", "maildrop.cc", "mailcatch.com",
  "mailinator.com", "mailinator.net", "mailinator2.com", "mailnesia.com", "mailpoof.com", "mailsac.com",
  "mintemail.com", "moakt.com", "mohmal.com", "mytemp.email", "mytrashmail.com", "temp-mail.org", "temp-mail.io",
  "tempmail.com", "tempmail.net", "tempmail.dev", "tempmailo.com", "tempmail.plus", "tempr.email", "tempinbox.com",
  "throwawaymail.com", "trashmail.com", "trashmail.de", "trashmail.net", "trash-mail.com", "yopmail.com",
  "yopmail.net", "yopmail.fr", "cool.fr.nf", "jetable.org", "linshiyouxiang.net", "emailtemporanea.net",
  "spamgourmet.com", "spambox.us", "discard.email", "discardmail.com", "disposablemail.com", "tmail.ws", "tmpmail.org",
  "tmpmail.net", "tmpeml.com", "emltmp.com", "minuteinbox.com", "fakemailgenerator.com", "armyspy.com", "cuvox.de",
  "dayrep.com", "einrot.com", "fleckens.hu", "gustr.com", "jourrapide.com", "rhyta.com", "superrito.com", "teleworm.us",
  "mvrht.net", "harakirimail.com", "mailforspam.com", "spamfree24.org", "wegwerfmail.de", "wegwerfemail.de",
  "emailsensei.com", "mailtemp.net", "luxusmail.org", "boxmail.lol", "rover.info", "1secmail.com", "1secmail.org",
  "1secmail.net", "kzccv.com", "qiott.com", "wuuvo.com", "vjuum.com", "laafd.com", "txcct.com", "dpptd.com",
  "simplelogin.com", "simplelogin.co", "aleeas.com", "slmails.com", "duck.com", "relay.firefox.com", "mozmail.com",
  "privaterelay.appleid.com", "erine.email", "spamex.com", "chacuo.net", "027168.com", "bccto.me", "maildim.com",
]);

// Words that only throwaway services put in their domain names.
const DISPOSABLE_HINT = /(^|[.-])(temp|tmp|trash|throwaway|disposable|fake|burner|spam|10min|minute)(mail|inbox|email)?[.-]/i;

export function isDisposableDomain(domain) {
  const d = String(domain || "").toLowerCase().trim();
  if (!d) return true;
  if (DISPOSABLE.has(d)) return true;
  // Subdomains of a known service (e.g. x.yopmail.com).
  for (const base of DISPOSABLE) if (d.endsWith(`.${base}`)) return true;
  return DISPOSABLE_HINT.test(`${d}.`);
}

/** true: has mail servers. false: definitely none. null: DNS didn't answer (don't block on our problem). */
export async function canReceiveMail(domain) {
  try {
    const mx = await dns.promises.resolveMx(domain);
    return mx.some((r) => r.exchange && r.exchange !== ".");
  } catch (err) {
    if (err.code === "ENOTFOUND" || err.code === "ENODATA") return false;
    return null;
  }
}
