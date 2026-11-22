/**
 * Which browser, system, device and country a request comes from, for the admin panel.
 * Ported from the Clipo backend (services/clientInfo.js). Nothing here is used for decisions.
 */
import { detectCountry, clientIp } from "./geo.js";

// In-app browsers first: their headers carry Safari's or Chrome's name too.
const BROWSERS = [
  ["Instagram app", /Instagram/i, null],
  ["Facebook app", /FBAN|FBAV|FB_IAB/i, null],
  ["LinkedIn app", /LinkedInApp/i, null],
  ["Edge", /EdgA?\/|EdgiOS\/|Edge\//, /Edg(?:A|iOS|e)?\/(\d+)/],
  ["Opera", /OPR\/|OPiOS\/|OPT\/|Opera/, /(?:OPR|OPiOS|OPT|Version)\/(\d+)/],
  ["Samsung Internet", /SamsungBrowser\//, /SamsungBrowser\/(\d+)/],
  ["Yandex", /YaBrowser\//, /YaBrowser\/(\d+)/],
  ["Vivaldi", /Vivaldi\//, /Vivaldi\/(\d+)/],
  ["Firefox", /Firefox\/|FxiOS\//, /(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /Chrome\/|CriOS\//, /(?:Chrome|CriOS)\/(\d+)/],
  ["Safari", /Version\/[\d.]+.*Safari\//, /Version\/(\d+)/],
];

// A client hint's brand, for the Chromium browsers whose header says "Chrome".
const BRANDS = [
  ["Brave", /^Brave$/i],
  ["Edge", /^Microsoft Edge$/i],
  ["Opera", /^Opera( GX)?$/i],
  ["Chrome", /^Google Chrome$/i],
];

export function parseClient(ua, hints = {}) {
  const s = String(ua || "").slice(0, 600);
  let browser = "Other";
  let version = "";
  for (const [name, test, ver] of BROWSERS) {
    if (!test.test(s)) continue;
    browser = name;
    version = ver ? (s.match(ver) || [])[1] || "" : "";
    break;
  }
  if (!s) browser = "Unknown";

  const brands = Array.isArray(hints.brands) ? hints.brands.map((b) => String(b || "").trim()).slice(0, 8) : [];
  if (browser === "Chrome" || browser === "Other") {
    for (const [name, test] of BRANDS) {
      if (brands.some((b) => test.test(b))) {
        browser = name;
        break;
      }
    }
  }

  // An iPad asks for the desktop site and says "Macintosh"; only touch tells.
  const touch = Number(hints.touch) || 0;
  let os = "Other";
  if (/Windows NT|Windows Phone/.test(s)) os = "Windows";
  else if (/iPhone|iPod/.test(s)) os = "iOS";
  else if (/iPad/.test(s)) os = "iPadOS";
  else if (/Android/.test(s)) os = "Android";
  else if (/CrOS/.test(s)) os = "ChromeOS";
  else if (/Macintosh|Mac OS X/.test(s)) os = touch > 1 ? "iPadOS" : "macOS";
  else if (/Linux/.test(s)) os = "Linux";
  else if (!s) os = "Unknown";

  let device = "desktop";
  if (os === "iPadOS" || /Tablet/i.test(s) || (os === "Android" && !/Mobile/.test(s))) device = "tablet";
  else if (/Mobi|iPhone|iPod/.test(s) || hints.mobile === true) device = "mobile";

  return { browser, browserVersion: version, os, device };
}

/** Browser, system, device, country and IP of a request. */
export function clientOf(req, hints = {}) {
  return {
    ...parseClient(req.get("user-agent"), hints),
    country: detectCountry(req),
    ip: clientIp(req),
    at: new Date(),
  };
}
