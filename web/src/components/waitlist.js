import { useEffect, useState } from "react";

/**
 * Is SoloSaaS in waitlist mode, and how many startups have joined?
 * Fetched once per page load and shared by the navbar and the landing page.
 * Until the answer arrives we assume waitlist mode, so no sign-up form flashes.
 */
let cache = null;
let pending = null;
const listeners = new Set();

export function refreshWaitlist() {
  pending = fetch("/api/waitlist/public")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((d) => {
      cache = d || { on: false, count: 0, goal: 100, liveAt: null, categories: [] };
      listeners.forEach((fn) => fn(cache));
      return cache;
    });
  return pending;
}

export function useWaitlist() {
  const [state, setState] = useState(cache);
  useEffect(() => {
    listeners.add(setState);
    if (!cache && !pending) refreshWaitlist();
    else if (cache) setState(cache);
    return () => listeners.delete(setState);
  }, []);
  return state || { on: true, loading: true, count: 0, goal: 100, liveAt: null, categories: [] };
}

/** "in 5 days", "tomorrow", "very soon" */
export function liveInText(liveAt) {
  if (!liveAt) return "very soon";
  const days = Math.ceil((new Date(liveAt).getTime() - Date.now()) / 86400000);
  if (days <= 0) return "very soon";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}
