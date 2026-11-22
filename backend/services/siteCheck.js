/**
 * Two gates on a new website, so dummy or parked sites can't join to farm credits:
 *
 * 1. checkLive(domain): before any TinyFish call, open the site ourselves. It must answer
 *    with a normal web page (2xx, HTML), not be a parked / for-sale / placeholder page,
 *    and not redirect to a domain-parking service.
 *
 * 2. judgeProfile(profile, pages): after TinyFish + Gemini have read the site, score how
 *    much real product is there. Nearly empty sites are blocked; thin-but-plausible ones
 *    pass with flags that admins see when reviewing seat codes.
 */
import http from "http";
import https from "https";
import { isAllowedUrl, safeLookup } from "./netGuard.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

// Hosts that only ever serve parked or for-sale domains.
const PARKING_HOSTS = [
  "sedo.com", "sedoparking.com", "afternic.com", "dan.com", "hugedomains.com", "bodis.com",
  "parkingcrew.net", "above.com", "undeveloped.com", "godaddy.com", "domainmarket.com",
  "squadhelp.com", "atom.com", "namecheap.com", "porkbun.com", "uniregistry.com", "efty.com",
];

// Phrases from parked pages, host default pages and placeholders.
const PARKED_PATTERNS = [
  /this domain (is|may be) for sale/i,
  /buy this domain/i,
  /domain (is )?parked/i,
  /parked (free|domain)/i,
  /this (web)?site is (coming soon|under construction)/i,
  /\bunder construction\b/i,
  /welcome to nginx!?/i,
  /apache2? (ubuntu |debian )?default page/i,
  /it works!<\/h1>/i,
  /default web site page/i,
  /there is no website configured at this address/i,
  /site not found/i,
  /domain (has )?expired/i,
  /hostinger.{0,40}(parked|coming soon)/i,
];

const hostOf = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

/** GET a URL following redirects; never throws. */
function get(url, { timeoutMs = 10000, redirects = 0, chain = [] } = {}) {
  return new Promise((resolve) => {
    // Public websites only: never our own server or an internal network (services/netGuard.js).
    if (!isAllowedUrl(url)) return resolve({ error: "blocked_url", chain });
    let lib;
    try {
      lib = url.startsWith("https") ? https : http;
    } catch {
      return resolve({ error: "bad_url", chain });
    }
    const req = lib.get(url, { timeout: timeoutMs, lookup: safeLookup, headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" } }, (res) => {
      const status = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && redirects < 6) {
        req.destroy();
        const next = new URL(res.headers.location, url).href;
        return get(next, { timeoutMs, redirects: redirects + 1, chain: [...chain, url] }).then(resolve);
      }
      const chunks = [];
      let size = 0;
      res.on("data", (c) => {
        size += c.length;
        if (size > 2_000_000) req.destroy();
        else chunks.push(c);
      });
      const done = () => resolve({ status, headers: res.headers, html: Buffer.concat(chunks).toString("utf8"), finalUrl: url, chain: [...chain, url] });
      res.on("end", done);
      res.on("close", done);
      res.on("error", done);
    });
    req.on("timeout", () => {
      req.destroy();
      resolve({ error: "timeout", chain });
    });
    req.on("error", (e) => resolve({ error: e.code || "network", chain }));
  });
}

/** Bot-protection pages (Cloudflare etc.) mean a real site is there, just not for scripts. */
function isBotWall(r) {
  const server = String(r.headers?.server || "").toLowerCase();
  return (
    [403, 429, 503].includes(r.status) &&
    (server.includes("cloudflare") || r.headers?.["cf-mitigated"] || /just a moment|attention required|verify you are human/i.test(r.html || ""))
  );
}

const visibleText = (html) =>
  String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Is the website live and a real page?
 * Returns { ok: true, html, finalUrl } or { ok: false, reason, message }.
 */
export async function checkLive(domain) {
  let r = await get(`https://${domain}`);
  if (r.error) r = await get(`http://${domain}`); // some small sites still serve plain http
  if (r.error) {
    const message =
      r.error === "ENOTFOUND"
        ? "We couldn't find that website. Check the address for typos."
        : r.error === "timeout"
          ? "That website took too long to answer. Make sure it's online and try again."
          : "We couldn't reach that website. Make sure it's online and try again.";
    // A missing domain is definite. Timeouts and connection errors might be our network, so
    // the caller gets a second opinion (TinyFish's real browser) before refusing.
    return { ok: false, unsure: r.error !== "ENOTFOUND", reason: r.error, message };
  }

  const finalHost = hostOf(r.finalUrl);
  if (PARKING_HOSTS.some((h) => finalHost === h || finalHost.endsWith(`.${h}`))) {
    return { ok: false, reason: "parking_redirect", message: "That domain points to a parking or for-sale page. Use the website where your product lives." };
  }

  if (isBotWall(r)) return { ok: true, html: "", finalUrl: r.finalUrl, protected: true };

  if (r.status < 200 || r.status >= 300) {
    return { ok: false, reason: `http_${r.status}`, message: `That website answered with an error (${r.status}). Make sure your homepage loads and try again.` };
  }

  const type = String(r.headers?.["content-type"] || "");
  if (type && !/text\/html|application\/xhtml/i.test(type)) {
    return { ok: false, reason: "not_html", message: "That address doesn't open a web page. Enter your product's homepage." };
  }

  const text = visibleText(r.html);
  const head = (r.html || "").slice(0, 200_000);
  // Only short pages count: a real product page may mention "under construction" in passing.
  if (text.length < 3000 && PARKED_PATTERNS.some((p) => p.test(head) || p.test(text))) {
    return { ok: false, reason: "parked", message: "That looks like a parked, placeholder or “coming soon” page. Add your site once your product is live." };
  }

  return { ok: true, html: r.html, finalUrl: r.finalUrl };
}

/**
 * Score what we read from the site. `pages` are the rendered pages TinyFish returned.
 * Returns { score 0-100, level: "good" | "thin" | "blocked", flags: [...] }.
 */
export function judgeProfile(profile, pages) {
  const flags = [];
  const totalText = pages.reduce((n, p) => n + (p.text || "").length, 0);
  const paidPlans = (profile.plans || []).filter((p) => Number(p.monthlyPrice) > 0);
  const features = (profile.features || []).filter(Boolean);
  const description = String(profile.description || profile.tagline || "");

  let score = 0;
  if (totalText >= 3000) score += 25;
  else if (totalText >= 1200) score += 15;
  else flags.push("Very little text on the site");

  if (pages.length >= 3) score += 10;
  else if (pages.length === 1) flags.push("Only a single page");
  else score += 5;

  if (description.length >= 60) score += 15;
  else flags.push("No clear description of the product");

  if (features.length >= 3) score += 15;
  else if (features.length >= 1) score += 7;
  else flags.push("No product features found");

  if (paidPlans.length) score += 20;
  else flags.push("No paid plan found on the site");

  if ((profile.offers || []).length) score += 5;
  if (profile.logoUrl) score += 5;
  if (Object.values(profile.socials || {}).some(Boolean) || profile.contactEmail) score += 5;
  else flags.push("No social links or contact email");

  // Nearly nothing to go on: block. These sites can't describe a product to claim.
  const blocked = totalText < 400 || (features.length === 0 && description.length < 30 && !paidPlans.length);
  const level = blocked ? "blocked" : score >= 60 ? "good" : "thin";
  return { score: Math.min(100, score), level, flags };
}
