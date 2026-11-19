import { TinyFish } from "@tiny-fish/sdk";
import TinyApiKey from "../models/TinyApiKey.js";
import https from "https";
import http from "http";

let clientsCache = [];
let lastKeyFetch = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

async function getClients() {
  if (clientsCache.length > 0 && Date.now() - lastKeyFetch < CACHE_TTL_MS) {
    return clientsCache;
  }
  const keys = await TinyApiKey.find().lean();
  clientsCache = keys
    .map((k) => k.key || k.api_key || k.tiny_api_key)
    .filter(Boolean)
    .map((apiKey) => new TinyFish({ apiKey }));
  lastKeyFetch = Date.now();
  return clientsCache;
}

let rrIndex = 0;
async function getNextClient() {
  const clients = await getClients();
  if (clients.length === 0) return null;
  const client = clients[rrIndex % clients.length];
  rrIndex++;
  return client;
}

/**
 * Fallback lightweight native HTML fetcher when no TinyFish key or on error
 */
export function nativeFetchHtml(url, timeoutMs = 15000) {
  return new Promise((resolve) => {
    try {
      const client = url.startsWith("https") ? https : http;
      const req = client.get(
        url,
        {
          timeout: timeoutMs,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
          },
        },
        (res) => {
          if (
            [301, 302, 303, 307, 308].includes(res.statusCode) &&
            res.headers.location
          ) {
            req.destroy();
            const next = res.headers.location.startsWith("http")
              ? res.headers.location
              : new URL(res.headers.location, url).href;
            return nativeFetchHtml(next, timeoutMs).then(resolve);
          }
          if (res.statusCode !== 200) {
            req.destroy();
            return resolve("");
          }
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
          res.on("error", () => resolve(""));
        }
      );
      req.on("timeout", () => {
        req.destroy();
        resolve("");
      });
      req.on("error", () => resolve(""));
    } catch {
      resolve("");
    }
  });
}

/**
 * Fetch web page markdown via TinyFish SDK or fallback HTML converter
 */
export async function fetchWebMarkdown(url) {
  try {
    const client = await getNextClient();
    if (client && client.fetch) {
      const res = await client.fetch({ url });
      if (res && (res.markdown || res.text)) {
        return res.markdown || res.text;
      }
    }
  } catch (err) {
    console.warn(`[tinyfish] Fetch failed for ${url}, using native fallback:`, err.message);
  }

  // Native fallback
  const html = await nativeFetchHtml(url);
  if (!html) return "";
  return stripHtmlToMarkdown(html);
}

function stripHtmlToMarkdown(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(div|p|li|h[1-6]|section|article|header|footer|nav|main|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
