import React, { useState } from "react";

export function StartupLogo({ name, src, size = "w-10 h-10", dark = false }) {
  const [ok, setOk] = useState(!!src);
  return (
    <div
      className={`${size} rounded-xl shrink-0 overflow-hidden flex items-center justify-center ${
        ok ? "bg-white border border-neutral-200 p-1.5" : dark ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-700"
      }`}
    >
      {ok ? (
        <img src={src} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain" onError={() => setOk(false)} />
      ) : (
        <span className="text-sm font-semibold">{(name || "?").slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
}

export const STEPS = ["Proposed", "Accepted", "Codes in", "Revealed", "Done"];

export function stepIndex(state) {
  return { invited: 0, accepted: 1, fee_cleared: 1, codes_in: 2, revealed: 3, disputed: 3, done: 4 }[state] ?? 0;
}

/**
 * Plain-words status of a trade for the signed-in founder.
 * yourTurn = the founder needs to do something.
 */
export function tradeStatus(t) {
  const partner = t.myRole === "from" ? t.toStartup : t.fromStartup;
  const pn = partner?.name || "them";
  switch (t.state) {
    case "invited":
      return t.myRole === "from"
        ? { label: `Waiting for ${pn} to accept`, yourTurn: false }
        : { label: `${pn} wants to swap`, yourTurn: true };
    case "accepted":
    case "fee_cleared":
    case "codes_in":
      return t.mySubmitted
        ? { label: `Waiting for ${pn}'s code`, yourTurn: false }
        : { label: "Add your code", yourTurn: true };
    case "revealed":
      return { label: "Codes revealed", yourTurn: false };
    case "disputed":
      return t.reportedByMe
        ? { label: `Waiting for a new code from ${pn}`, yourTurn: false }
        : { label: "Send a working code", yourTurn: true };
    case "done":
      return { label: "Completed", yourTurn: false, finished: true };
    case "cancelled":
      return { label: "Closed", yourTurn: false, finished: true };
    case "banned":
      return { label: "Closed after a report", yourTurn: false, finished: true };
    default:
      return { label: t.state, yourTurn: false };
  }
}

export function timeLeft(date) {
  if (!date) return null;
  const ms = new Date(date) - Date.now();
  if (ms <= 0) return "ended";
  if (ms < 3_600_000) return `${Math.max(1, Math.floor(ms / 60_000))} min`;
  const h = Math.ceil(ms / 3_600_000);
  if (h >= 48) return `${Math.round(h / 24)} days`;
  if (h >= 1) return `${h} h`;
  return `${Math.max(1, Math.floor(ms / 60_000))} min`;
}
