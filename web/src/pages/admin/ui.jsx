import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Sheet } from "../../components/pool";
import { Sk } from "../../components/Skeleton";

/* ───────────── Data ───────────── */

export async function api(path, { method = "GET", body } = {}) {
  const prefix=["launch","discovery"].includes(import.meta.env.MODE) && path.startsWith("/outreach")?"/api/discovery/admin":"/api/admin";
  const res = await fetch(`${prefix}${path}`, {
    method,
    headers: body || method!=="GET" ? { "Content-Type": "application/json" } : undefined,
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

/** Load `path`, again whenever it changes, with `reload()` for after an action. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    api(path)
      .then((data) => live && setState({ data, error: "", loading: false }))
      .catch((err) => live && setState({ data: null, error: err.message, loading: false }));
    return () => {
      live = false;
    };
  }, [path, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...state, reload };
}

/* ───────────── Formatting ───────────── */

export const num = (n) => Number(n || 0).toLocaleString("en-US");
export const usd = (cents) => {
  const c = Number(cents || 0);
  return `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
};
export const money = (amount, currency) =>
  currency === "INR" ? `₹${Number(amount || 0).toLocaleString("en-IN")}` : `$${Number(amount || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
export const dateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—");
export const dateOnly = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");
export function ago(d) {
  if (!d) return "Never";
  const s = Math.round((Date.now() - new Date(d)) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return dateOnly(d);
}
export function dur(sec) {
  const s = Math.round(Number(sec || 0));
  if (!s) return "—";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
let regionNames = null;
export function countryName(code) {
  if (!code) return "";
  try {
    regionNames = regionNames || new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) || code;
  } catch {
    return code;
  }
}
export const clientText = (c) => (c ? [c.browser, c.os, c.device && c.device !== "desktop" ? c.device : "", countryName(c.country)].filter(Boolean).join(" · ") : "");

/* ───────────── Pieces ───────────── */

export function PageHead({ title, sub, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">{title}</h1>
        {sub && <p className="mt-1 text-sm text-neutral-500">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, sub, action, children, className = "", flush = false }) {
  return (
    <section className={`rounded-2xl border border-neutral-200 bg-white ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-4">
          <div>
            {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
            {sub && <p className="mt-0.5 text-xs text-neutral-500">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "mt-3" : "p-5 pt-3"}>{children}</div>
    </section>
  );
}

/** A KPI tile with the change against the previous period. */
export function Stat({ label, value, sub, cur, prev, tone }) {
  let delta = null;
  if (cur !== undefined && prev !== undefined) {
    if (!prev && !cur) delta = { text: "No change", cls: "text-neutral-400" };
    else if (!prev) delta = { text: "New", cls: "text-emerald-700" };
    else {
      const pct = Math.round(((cur - prev) / prev) * 100);
      delta = { text: `${pct > 0 ? "▲" : pct < 0 ? "▼" : ""} ${Math.abs(pct)}%`, cls: pct > 0 ? "text-emerald-700" : pct < 0 ? "text-red-600" : "text-neutral-400" };
    }
  }
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
      <div className="text-xs font-medium text-neutral-500">{label}</div>
      <div className={`mt-1.5 text-2xl sm:text-[28px] font-semibold tracking-tight tabular-nums ${tone || ""}`}>{value}</div>
      <div className="mt-1 text-xs text-neutral-500 flex flex-wrap gap-x-2">
        {delta && <span className={`font-medium ${delta.cls}`}>{delta.text}</span>}
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}

const TONES = {
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warn: "bg-amber-50 text-amber-800 border-amber-200",
  bad: "bg-red-50 text-red-700 border-red-200",
  dark: "bg-neutral-950 text-white border-neutral-950",
  info: "bg-sky-50 text-sky-800 border-sky-200",
  "": "bg-neutral-100 text-neutral-700 border-neutral-200",
};
export function Badge({ tone = "", children, title }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${TONES[tone] ?? TONES[""]}`}>
      {children}
    </span>
  );
}

export function Chips({ options, value, onChange, counts }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {options.map(([k, label]) => (
        <button
          key={k}
          role="tab"
          aria-selected={value === k}
          onClick={() => onChange(k)}
          className={`h-8 px-3 rounded-full border text-[13px] transition ${value === k ? "bg-neutral-950 text-white border-neutral-950" : "bg-white border-neutral-200 text-neutral-700 hover:border-neutral-400"}`}
        >
          {label}
          {counts && counts[k] !== undefined && <span className={`ml-1.5 tabular-nums ${value === k ? "text-neutral-300" : "text-neutral-400"}`}>{num(counts[k])}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap rounded-lg bg-neutral-100 p-1 text-sm">
      {options.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} className={`px-3 h-8 rounded-md ${value === k ? "bg-white shadow-sm font-medium" : "text-neutral-600"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children = "Nothing here yet." }) {
  return <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-10 text-center text-sm text-neutral-500">{children}</div>;
}

export function ErrorNote({ message, onRetry }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-medium underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}

export function SkCards({ n = 4 }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-neutral-200 p-5">
          <Sk className="h-3 w-20" />
          <Sk className="mt-3 h-7 w-16" />
          <Sk className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

/**
 * One series over days: thin columns from a shared baseline, 4px rounded tops, a 2px gap between
 * bars, and a tooltip on hover/focus. The title names the series, so no legend.
 */
export function ColumnChart({ data, format = num, height = 160, label }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((a, d) => a + d.n, 0);
  const tick = (d) => new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
  const shown = hover != null ? data[hover] : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl font-semibold tabular-nums">{format(shown ? shown.n : total)}</div>
        <div className="text-xs text-neutral-500">{shown ? tick(shown.day) : `Total, ${data.length} days`}</div>
      </div>
      <div className="mt-3 relative" style={{ height }} role="img" aria-label={`${label}: ${format(total)} over ${data.length} days`}>
        <div className="absolute inset-x-0 bottom-0 border-t border-neutral-200" />
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {data.map((d, i) => (
            <button
              key={d.day}
              type="button"
              className="group relative flex-1 h-full flex items-end focus:outline-none"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${tick(d.day)}: ${format(d.n)}`}
            >
              <span
                className={`w-full rounded-t-[4px] transition-colors ${hover === i ? "bg-neutral-950" : "bg-neutral-800/70"}`}
                style={{ height: d.n ? `${Math.max(3, (d.n / max) * 100)}%` : 0 }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-neutral-400">
        <span>{tick(data[0]?.day)}</span>
        <span>{tick(data[data.length - 1]?.day)}</span>
      </div>
    </div>
  );
}

/** Horizontal bars, one hue, labels in text ink. */
export function BarList({ items, format = num, empty = "Nothing yet." }) {
  if (!items?.length) return <p className="text-sm text-neutral-500">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.key} className="text-sm" title={`${i.label || i.key}: ${format(i.n)}`}>
          <div className="flex justify-between gap-3">
            <span className="truncate text-neutral-700">{i.label || i.key}</span>
            <span className="tabular-nums text-neutral-950 font-medium">{format(i.n)}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-neutral-100">
            <div className="h-1.5 rounded-full bg-neutral-800" style={{ width: `${(i.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Funnel: each stage as a bar against the first, with the step-to-step rate. */
export function Funnel({ stages }) {
  // Scale against the largest stage: an early stage can be smaller (e.g. accounts made before website checks were logged).
  const top = Math.max(1, ...stages.map((s) => s.n || 0));
  return (
    <ol className="space-y-2.5">
      {stages.map((s, i) => {
        const prev = i ? stages[i - 1].n : null;
        const rate = prev ? Math.round((s.n / prev) * 100) : null;
        return (
          <li key={s.key} title={`${s.label}: ${num(s.n)}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-neutral-700">{s.label}</span>
              <span className="tabular-nums">
                <strong className="font-semibold">{num(s.n)}</strong>
                {rate !== null && rate <= 100 && <span className="ml-2 text-xs text-neutral-500">{rate}% of previous</span>}
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-[4px] bg-neutral-100 overflow-hidden">
              <div className="h-2.5 rounded-[4px] bg-neutral-800" style={{ width: `${Math.min(100, Math.max(s.n ? 1.5 : 0, (s.n / top) * 100))}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** A confirm dialog for admin actions. `confirmText` makes the admin type it (deletes). */
export function Confirm({ open, title, children, cta = "Confirm", danger = false, confirmText = "", onConfirm, onClose }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setTyped("");
      setError("");
    }
  }, [open]);
  const ok = !confirmText || typed.trim().toLowerCase() === confirmText.toLowerCase();
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm(typed.trim());
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <h2 className="text-lg font-semibold tracking-tight pr-8">{title}</h2>
      <div className="mt-2 text-sm leading-relaxed text-neutral-600">{children}</div>
      {confirmText && (
        <label className="mt-4 block text-sm">
          Type <strong className="font-mono-geist">{confirmText}</strong> to confirm
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus className="mt-1.5 w-full h-10 rounded-lg border border-neutral-300 px-3 text-sm focus:outline-none focus:border-neutral-950" />
        </label>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-5 flex gap-2 justify-end">
        <button onClick={onClose} className="h-10 px-4 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">
          Cancel
        </button>
        <button
          onClick={go}
          disabled={!ok || busy}
          className={`h-10 px-4 rounded-lg text-sm font-medium text-white inline-flex items-center gap-2 disabled:opacity-40 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-neutral-950 hover:bg-neutral-800"}`}
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {cta}
        </button>
      </div>
    </Sheet>
  );
}

export function Table({ head, children }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2.5 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">{children}</tbody>
      </table>
    </div>
  );
}
