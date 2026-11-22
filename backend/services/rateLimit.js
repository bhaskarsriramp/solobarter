/**
 * Simple rate limits, kept in memory (one API process runs on the VM).
 *
 *   limit({ name, max, windowMs, key, message })  Express middleware
 *   hit(name, key, max, windowMs)                 the same check, for use inside a route
 *
 * Counts reset if the API restarts; limits that must survive a restart (the paid website scans)
 * are counted in the database instead (routes/onboard.js).
 */
const buckets = new Map(); // `${name}:${key}` -> { count, resetAt }

/** Counts one attempt. Returns { ok, retryAfter } (seconds until the window resets). */
export function hit(name, key, max, windowMs) {
  const now = Date.now();
  const id = `${name}:${key}`;
  let b = buckets.get(id);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(id, b);
  }
  b.count += 1;
  return { ok: b.count <= max, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
}

/** Forget one key (e.g. after a successful sign-in). */
export function reset(name, key) {
  buckets.delete(`${name}:${key}`);
}

const wait = (s) => (s >= 3600 ? `${Math.ceil(s / 3600)} hour${s >= 7200 ? "s" : ""}` : s >= 120 ? `${Math.ceil(s / 60)} minutes` : "a minute");

/**
 * Middleware. `key(req)` picks what is counted (default: the visitor's IP); returning "" skips.
 */
export function limit({ name, max, windowMs, key = (req) => req.ip, message = "Too many attempts." }) {
  return (req, res, next) => {
    const k = key(req);
    if (!k) return next();
    const r = hit(name, k, max, windowMs);
    if (r.ok) return next();
    res.set("Retry-After", String(r.retryAfter));
    return res.status(429).json({ error: `${message} Please try again in ${wait(r.retryAfter)}.`, code: "rate_limited" });
  };
}

// Drop expired buckets now and then so memory doesn't grow.
setInterval(() => {
  const now = Date.now();
  for (const [id, b] of buckets) if (b.resetAt <= now) buckets.delete(id);
}, 10 * 60 * 1000).unref();

export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
