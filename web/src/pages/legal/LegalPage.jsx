import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { BRAND, LAST_UPDATED, LEGAL_LINKS, ORG, SUPPORT_EMAIL } from "./company";

/**
 * The frame every policy page sits in: light, narrow and quiet, because people come here
 * to read (a payment provider checking us, or a founder deciding whether to trust us).
 * One frame for all six pages so they read as one document set.
 */
export default function LegalPage({ title, subtitle, updated = LAST_UPDATED, children }) {
  useEffect(() => {
    const prev = document.title;
    document.title = `${title} · ${BRAND}`;
    window.scrollTo(0, 0);
    return () => {
      document.title = prev;
    };
  }, [title]);

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <article className="mx-auto max-w-[760px]">
        <h1 className="text-[28px] sm:text-[38px] font-semibold leading-[1.12] tracking-[-0.035em]">{title}</h1>
        {subtitle && <p className="mt-3 max-w-[60ch] text-[15px] sm:text-[16.5px] leading-relaxed text-neutral-600">{subtitle}</p>}

        <div className="mt-4 mb-8 pb-6 border-b border-neutral-200 flex flex-wrap items-center gap-2.5 text-[12.5px] text-neutral-500">
          <span className="px-2.5 py-1 rounded-full border border-[#f6eee3] bg-[#fdfbf8] text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-700">{ORG}</span>
          {updated && <span>Last updated {updated}</span>}
        </div>

        {children}

        <div className="mt-11 rounded-2xl border border-neutral-200 bg-[#f9f9f9] p-5 sm:p-6">
          <div className="text-[15px] font-semibold">Still need a person?</div>
          <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
            Email{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-neutral-950 underline-offset-2 hover:underline">
              {SUPPORT_EMAIL}
            </a>{" "}
            and the founder will answer. Include the email address on your account so we can find it without asking twice.
          </p>
        </div>

        <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-500" aria-label="Policies">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-neutral-950">
              {l.label}
            </Link>
          ))}
        </nav>
      </article>
    </div>
  );
}

/* ── Shared pieces ── */

export function Section({ n, title, children }) {
  return (
    <section className="mb-9">
      <h2 className="mb-3 flex items-baseline gap-2.5 text-[19px] font-semibold tracking-[-0.02em]">
        {n && <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-neutral-400">{n}</span>}
        {title}
      </h2>
      <div className="text-[15px] leading-[1.75] text-neutral-600">{children}</div>
    </section>
  );
}

export const P = ({ children }) => <p className="mb-3 max-w-[68ch]">{children}</p>;
export const List = ({ children }) => <ul className="mb-3 max-w-[68ch] list-disc pl-5 marker:text-neutral-400">{children}</ul>;
export const LI = ({ children }) => <li className="mb-1.5">{children}</li>;
export const B = ({ children }) => <strong className="font-semibold text-neutral-950">{children}</strong>;
export const A = ({ href, to, children }) =>
  to ? (
    <Link to={to} className="font-semibold text-neutral-950 underline underline-offset-2">
      {children}
    </Link>
  ) : (
    <a href={href} className="font-semibold text-neutral-950 underline underline-offset-2">
      {children}
    </a>
  );

/** A fact worth pulling out of the prose, because someone is scanning for it. */
export function Callout({ children, tone = "neutral" }) {
  const cls = tone === "warn" ? "border-amber-200 bg-amber-50/70" : "border-[#f6eee3] bg-[#fdfbf8]";
  return <div className={`mb-3.5 max-w-[68ch] rounded-xl border px-4 py-3.5 text-[14.5px] leading-relaxed text-neutral-700 ${cls}`}>{children}</div>;
}

/** Label/value rows. */
export function Facts({ rows }) {
  return (
    <div className="mb-3.5 max-w-[68ch] overflow-hidden rounded-xl border border-neutral-200 divide-y divide-neutral-200">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-1 sm:gap-3.5 sm:grid-cols-[minmax(140px,34%)_1fr] bg-white px-4 py-3 text-[14.5px]">
          <span className="font-medium text-neutral-500">{k}</span>
          <span className="leading-relaxed text-neutral-700">{v}</span>
        </div>
      ))}
    </div>
  );
}
