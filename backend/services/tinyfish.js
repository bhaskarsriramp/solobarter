import { TinyFish } from "@tiny-fish/sdk";
import https from "https";
import http from "http";
import TinyApiKey from "../models/TinyApiKey.js";
import { isAllowedUrl, safeLookup } from "./netGuard.js";

/**
 * TinyFish Fetch client with a small key pool.
 *
 * Keys live in the `tinyfish_apis` collection (field `tiny_api_key`). Each call
 * uses the next key; if a key is rate-limited or dead it is skipped for a while
 * and the call is retried on the next one. One request fetches up to 10 URLs.
 *
 * TinyFish renders pages in a real browser, so client-side React/Vite sites
 * come back with their full text, unlike a plain HTTP GET.
 */

const MAX_URLS_PER_REQUEST = 10;
const KEYS_TTL_MS = 5 * 60 * 1000;

let pool = [];
let poolAt = 0;
let cursor = 0;
const cooldownUntil = new Map(); // apiKey -> timestamp

async function loadPool() {
  if (pool.length && Date.now() - poolAt < KEYS_TTL_MS) return pool;
  const docs = process.env.DISCOVERY_TINY_KEYS
    ? JSON.parse(process.env.DISCOVERY_TINY_KEYS).map((key,i)=>({key,label:"scanner-"+i}))
    : await TinyApiKey.find().lean();
  pool = (docs || [])
    .filter((d) => (d.tiny_api_key || d.api_key || d.key) && d.active !== false && d.status !== "disabled")
    .map((d) => {
      const apiKey = d.tiny_api_key || d.api_key || d.key;
      return { apiKey, label: d.label || apiKey.slice(0, 6), client: new TinyFish({ apiKey }) };
    });
  poolAt = Date.now();
  return pool;
}

function statusOf(err) {
  return err?.status || err?.statusCode || err?.response?.status || 0;
}

function isRetryableKeyError(err) {
  const s = statusOf(err);
  const msg = String(err?.message || "");
  return s === 429 || s === 401 || s === 403 || /rate.?limit|too many|invalid.*key|expired|quota|exceeded|unauthor|forbidden/i.test(msg);
}

async function withKey(fn) {
  const keys = await loadPool();
  if (!keys.length) throw new Error("No TinyFish API key in the tinyfish_apis collection");
  let lastErr;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[(cursor + i) % keys.length];
    if ((cooldownUntil.get(k.apiKey) || 0) > Date.now()) continue;
    try {
      cursor = (cursor + i + 1) % keys.length;
      return await fn(k.client);
    } catch (err) {
      lastErr = err;
      if (!isRetryableKeyError(err)) throw err;
      const s = statusOf(err);
      const retryAfter = Number(err?.headers?.["retry-after"] || err?.response?.headers?.["retry-after"] || 0);
      const rate = s === 429 || /rate.?limit|too many/i.test(String(err?.message || ""));
      cooldownUntil.set(k.apiKey, Date.now() + (rate ? Math.min(10 * 60, Math.max(30, retryAfter || 60)) * 1000 : 60 * 60_000));
      console.warn(`[tinyfish] key ${k.label} ${s || "error"}: ${err.message} — trying the next key`);
    }
  }
  // Every key is resting (rate limit or quota). Callers that can wait should try again later.
  // The message can reach founders (sign-up reads their site), so keep it friendly; details go to the log.
  console.warn(`[tinyfish] all keys resting${lastErr ? `: ${lastErr.message}` : ""}`);
  throw Object.assign(new Error("We're reading a lot of websites right now. Please try again in a minute."), { code: "KEYS_COOLING" });
}

/** How many usable keys we have (for sizing parallel work). */
export async function keyCount() {
  try {
    return (await loadPool()).length;
  } catch {
    return 0;
  }
}

/**
 * Fetch pages through TinyFish.
 * @returns {Promise<Map<string, {url, finalUrl, title, description, text, links, images}>>}
 *          keyed by the requested URL. Failed URLs are simply absent.
 */
export async function fetchPages(urls, { format = "markdown", links = false, images = false } = {}) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  const out = new Map();
  for (let i = 0; i < unique.length; i += MAX_URLS_PER_REQUEST) {
    const batch = unique.slice(i, i + MAX_URLS_PER_REQUEST);
    try {
      const res = await withKey((client) =>
        client.fetch.getContents({ urls: batch, format, links, image_links: images })
      );
      for (const r of res?.results || []) {
        out.set(r.url, {
          url: r.url,
          finalUrl: r.final_url || r.url,
          title: r.title || "",
          description: r.description || "",
          text: typeof r.text === "string" ? r.text : "",
          links: r.links || [],
          images: r.image_links || [],
        });
      }
      for (const e of res?.errors || []) {
        console.warn(`[tinyfish] could not fetch ${e.url || "?"}: ${e.error || e.message || JSON.stringify(e)}`);
      }
    } catch (err) {
      if (err.code === "KEYS_COOLING") throw err; // let the caller retry later instead of treating the site as broken
      console.warn(`[tinyfish] fetch failed for ${batch.join(", ")}: ${err.message}`);
    }
  }
  return out;
}

/**
 * Plain HTTP GET of a page's raw HTML. Used for <head> metadata (logo, icons,
 * og tags, script sources) which is present even on client-rendered sites.
 */
export function fetchRawHtml(url, timeoutMs = 12000, redirects = 0) {
  return new Promise((resolve) => {
    // Public websites only: never our own server or an internal network (services/netGuard.js).
    if (!isAllowedUrl(url)) return resolve({ html: "", finalUrl: url });
    try {
      const lib = url.startsWith("https") ? https : http;
      const req = lib.get(
        url,
        {
          timeout: timeoutMs,
          lookup: safeLookup,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
          },
        },
        (res) => {
          if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
            req.destroy();
            const next = new URL(res.headers.location, url).href;
            return fetchRawHtml(next, timeoutMs, redirects + 1).then(resolve);
          }
          if (res.statusCode !== 200) {
            req.destroy();
            return resolve({ html: "", finalUrl: url });
          }
          const chunks = [];
          let size = 0;
          res.on("data", (c) => {
            size += c.length;
            if (size > 3_000_000) req.destroy();
            else chunks.push(c);
          });
          res.on("end", () => resolve({ html: Buffer.concat(chunks).toString("utf8"), finalUrl: url }));
          res.on("error", () => resolve({ html: "", finalUrl: url }));
        }
      );
      req.on("timeout", () => {
        req.destroy();
        resolve({ html: "", finalUrl: url });
      });
      req.on("error", () => resolve({ html: "", finalUrl: url }));
    } catch {
      resolve({ html: "", finalUrl: url });
    }
  });
}
