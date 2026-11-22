/**
 * How long founders use SoloSaaS and on which screens, for the admin panel (ported from Clipo).
 *
 * One ping when the app opens, one a minute while the tab is in front and in use, one on every
 * change of screen, and one when the tab is hidden or left idle for 5 minutes. A tab away for
 * 30 minutes starts a new visit. Pings never get in the way: failures are ignored.
 */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const BEAT_MS = 60 * 1000;
const IDLE_MS = 5 * 60 * 1000;
const NEW_VISIT_MS = 30 * 60 * 1000;
const KEY = "ss_visit";
const INPUTS = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"];

let state = null;

function newId() {
  const a = new Uint8Array(12);
  window.crypto?.getRandomValues?.(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join("") + Date.now().toString(36);
}

function visitId(fresh = false) {
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
  } catch {
    /* private mode */
  }
  const id = !fresh && saved?.id && Date.now() - (saved.at || 0) < NEW_VISIT_MS ? saved.id : newId();
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() }));
  } catch {
    /* fine */
  }
  return id;
}

function hints() {
  const ua = navigator.userAgentData;
  return { brands: (ua?.brands || []).map((b) => b.brand).slice(0, 8), mobile: ua?.mobile === true, touch: navigator.maxTouchPoints || 0 };
}

function send(e, extra) {
  if (!state) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ id: state.id, at: Date.now() }));
  } catch {
    /* fine */
  }
  try {
    fetch("/api/activity", {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ v: state.id, e, p: state.path, ...extra }),
    }).catch(() => {});
  } catch {
    /* never in the way */
  }
}

const away = () => document.visibilityState === "hidden";

function onInput(ev) {
  if (!state) return;
  if (ev?.type === "mousemove") {
    if (Date.now() - state.moved < 5000) return;
    state.moved = Date.now();
  }
  state.lastInput = Date.now();
  if (state.idle && !away()) {
    state.idle = false;
    send("show");
  }
}

function onVisibility() {
  if (!state) return;
  if (away()) {
    if (!state.idle) send("hide");
    state.idle = true;
    return;
  }
  let last = 0;
  try {
    last = JSON.parse(sessionStorage.getItem(KEY) || "null")?.at || 0;
  } catch {
    /* fine */
  }
  state.lastInput = Date.now();
  state.idle = false;
  if (Date.now() - last >= NEW_VISIT_MS) {
    state.id = visitId(true);
    send("start", hints());
  } else send("show");
}

function onPageHide() {
  if (state && !state.idle) send("hide");
}

function tick() {
  if (!state || away() || state.idle) return;
  if (Date.now() - state.lastInput > IDLE_MS) {
    state.idle = true;
    send("hide");
    return;
  }
  send("beat");
}

function start(path) {
  if (state) return;
  state = { id: visitId(), path, lastInput: Date.now(), idle: away(), moved: 0, timer: setInterval(tick, BEAT_MS) };
  send("start", hints());
  for (const t of INPUTS) window.addEventListener(t, onInput, { passive: true, capture: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
}

function stop() {
  if (!state) return;
  clearInterval(state.timer);
  for (const t of INPUTS) window.removeEventListener(t, onInput, { capture: true });
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("pagehide", onPageHide);
  if (!state.idle) send("hide");
  state = null;
}

function page(path) {
  if (!state || state.path === path) return;
  state.path = path;
  state.lastInput = Date.now();
  send("page");
}

/** Mount once in the app; `enabled` only while someone is signed in. */
export default function useActivity(enabled) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!enabled) return undefined;
    start(window.location.pathname);
    return stop;
  }, [enabled]);
  useEffect(() => {
    if (enabled) page(pathname);
  }, [enabled, pathname]);
}
