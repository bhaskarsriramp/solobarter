import React from "react";

/**
 * Skeletons shown while data loads, shaped like the real UI so nothing jumps when it arrives.
 * `Sk` is the base block (soft shimmer; a still grey block for reduced motion).
 */
export function Sk({ className = "", rounded = "rounded-md" }) {
  return <span aria-hidden="true" className={`sk block ${rounded} ${className}`} />;
}

/** Wraps a skeleton region so screen readers hear one "Loading" instead of empty boxes. */
export function SkRegion({ label = "Loading", className = "", children }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Page title + one line of subtitle. */
export function SkPageHead({ wide = false }) {
  return (
    <>
      <Sk className="h-9 sm:h-10 w-48" />
      <Sk className={`mt-3 h-4 ${wide ? "w-[min(560px,90%)]" : "w-[min(420px,80%)]"}`} />
    </>
  );
}

/** A startup card (Explore). */
export function SkStartupCard({ className = "" }) {
  return (
    <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col ${className || "bg-white border-neutral-200"}`}>
      <div className="flex items-start gap-3.5">
        <Sk className="w-11 h-11" rounded="rounded-xl" />
        <div className="flex-1 pt-1">
          <Sk className="h-4 w-32" />
          <Sk className="mt-2 h-3 w-20" />
        </div>
      </div>
      <Sk className="mt-5 h-3.5 w-11/12" />
      <Sk className="mt-2 h-3.5 w-3/5" />
      <div className="mt-5 rounded-xl border border-neutral-100 p-4">
        <Sk className="h-3 w-14" />
        <Sk className="mt-2 h-5 w-40" />
        <div className="mt-4 space-y-2.5">
          <Sk className="h-3.5 w-44 max-w-[80%]" />
          <Sk className="h-3.5 w-36 max-w-[70%]" />
          <Sk className="h-3.5 w-48 max-w-[85%]" />
        </div>
      </div>
      <div className="mt-5 pt-5 border-t border-neutral-100 flex items-center justify-between">
        <div>
          <Sk className="h-4 w-20" />
          <Sk className="mt-1.5 h-3 w-16" />
        </div>
        <Sk className="h-10 w-28" rounded="rounded-lg" />
      </div>
    </div>
  );
}

/** A list row: logo, two lines, a pill on the right (claims, seats). */
export function SkRow({ logo = true, pill = true }) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-neutral-100 px-4 py-3.5">
      {logo && <Sk className="w-10 h-10 shrink-0" rounded="rounded-xl" />}
      <div className="flex-1 min-w-0">
        <Sk className="h-4 w-[min(220px,60%)]" />
        <Sk className="mt-2 h-3 w-[min(160px,45%)]" />
      </div>
      {pill && <Sk className="h-6 w-20 shrink-0" rounded="rounded-full" />}
    </div>
  );
}

/** A stat tile (Admin). */
export function SkStat() {
  return (
    <div className="rounded-2xl border border-neutral-200 p-5">
      <Sk className="h-3.5 w-24" />
      <Sk className="mt-2.5 h-8 w-16" />
      <Sk className="mt-2 h-3 w-32" />
    </div>
  );
}

/** Table body rows (Admin). */
export function SkTable({ cols = 6, rows = 5 }) {
  return (
    <div className="mt-4 rounded-2xl border border-neutral-200 overflow-hidden">
      <div className="bg-neutral-50 px-3 py-3 flex gap-6">
        {Array.from({ length: cols }).map((_, i) => <Sk key={i} className="h-3 w-16" />)}
      </div>
      <div className="divide-y divide-neutral-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="px-3 py-3.5 flex items-center gap-6">
            <div className="flex items-center gap-2.5 w-40 shrink-0">
              <Sk className="w-8 h-8 shrink-0" rounded="rounded-lg" />
              <div className="flex-1">
                <Sk className="h-3.5 w-20" />
                <Sk className="mt-1.5 h-3 w-16" />
              </div>
            </div>
            {Array.from({ length: cols - 1 }).map((_, i) => <Sk key={i} className="h-3.5 w-14" />)}
          </div>
        ))}
      </div>
    </div>
  );
}
