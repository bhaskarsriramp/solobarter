import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck } from "lucide-react";
import { StartupLogo } from "../components/trade";

function fmtMonthly(p) {
  if (!p?.monthly) return null;
  const whole = Math.abs(p.monthly % 1) < 0.005;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency || "USD", maximumFractionDigits: whole ? 0 : 2 }).format(p.monthly);
  } catch {
    return `$${p.monthly}`;
  }
}

const TONES = {
  blue: { chip: "bg-brand-50 text-brand-700 border-brand-100", icon: "bg-brand-600 text-white" },
  purple: { chip: "bg-purple-50 text-purple-700 border-purple-100", icon: "bg-purple-600 text-white" },
};

function Chips({ items, tone }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <span key={x} className={`px-2 py-0.5 rounded-md text-xs font-medium border ${TONES[tone].chip}`}>
          {x}
        </span>
      ))}
    </div>
  );
}

/** One "what flows where" row: an arrow, a short label, and the categories. */
function FitRow({ icon: Icon, label, items, tone }) {
  if (!items?.length) return null;
  return (
    <div className="flex gap-3">
      <span className={`mt-0.5 w-6 h-6 rounded-md shrink-0 flex items-center justify-center ${TONES[tone].icon}`}>
        <Icon className="w-3.5 h-3.5" strokeWidth={2.25} />
      </span>
      <div className="min-w-0">
        <div className="text-xs text-neutral-500 mb-1.5">{label}</div>
        <Chips items={items} tone={tone} />
      </div>
    </div>
  );
}

function MatchCard({ m, onPropose, canTrade }) {
  const p = m.partner;
  const giveYou = m.theyGiveYou?.length ? m.theyGiveYou : null;
  const giveThem = m.youGiveThem?.length ? m.youGiveThem : null;
  const from = fmtMonthly(p.fromPrice);

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 flex flex-col hover:border-neutral-300 transition">
      <header className="flex items-start gap-3.5">
        <StartupLogo name={p.name} src={p.logoUrl} size="w-11 h-11" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-[17px] tracking-tight truncate">{p.name}</h3>
            {p.verified && <BadgeCheck className="w-4 h-4 shrink-0" aria-label="Verified founder" />}
          </div>
          <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs text-neutral-500 hover:text-neutral-950">
            {p.domain} <ArrowUpRight className="w-3 h-3" />
          </a>
        </div>
        {p.stats?.completed > 0 && <span className="text-[11px] font-medium text-purple-600 shrink-0 pt-1">{p.stats.completed} swaps done</span>}
      </header>

      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}

      <div className="mt-5 space-y-4">
        <FitRow icon={ArrowDownLeft} label={giveYou ? "Helps you with" : "What they make"} items={giveYou || p.offers} tone="blue" />
        <FitRow icon={ArrowUpRight} label={giveThem ? "Gets from you" : "What they're looking for"} items={giveThem || p.needs} tone="purple" />
      </div>

      <div className="flex-1" />
      <footer className="mt-6 pt-5 border-t border-neutral-100 flex items-center gap-3">
        <div className="mr-auto min-w-0 text-sm">
          {from ? (
            <>
              <span className="text-neutral-500">Plans from </span>
              <span className="font-medium tabular-nums">{from}/mo</span>
            </>
          ) : (
            <span className="text-neutral-400">Pricing not listed</span>
          )}
        </div>
        <button
          onClick={() => onPropose(m)}
          disabled={!canTrade}
          title={canTrade ? undefined : "Verify your work email to propose swaps"}
          className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition inline-flex items-center gap-1.5 shrink-0 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
        >
          <ArrowLeftRight className="w-4 h-4" /> Propose swap
        </button>
      </footer>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-neutral-200 p-6 animate-pulse">
      <div className="flex gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-neutral-100" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3.5 w-1/3 rounded bg-neutral-100" />
          <div className="h-3 w-1/4 rounded bg-neutral-100" />
        </div>
      </div>
      <div className="mt-5 h-3 w-5/6 rounded bg-neutral-100" />
      <div className="mt-6 space-y-3">
        <div className="h-6 w-2/3 rounded bg-neutral-50" />
        <div className="h-6 w-1/2 rounded bg-neutral-50" />
      </div>
      <div className="mt-6 h-10 rounded-lg bg-neutral-50" />
    </div>
  );
}

export default function Matches({ startup }) {
  const navigate = useNavigate();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    let alive = true;
    fetch("/api/matches")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => alive && Array.isArray(d) && setMatches(d))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const myNeeds = useMemo(() => [...new Set([...(startup?.chosenNeeds || []), ...(startup?.needs || [])])], [startup]);

  // Best match first (the score is used for order only, never shown).
  const sorted = useMemo(() => [...matches].sort((a, b) => (b.score || 0) - (a.score || 0)), [matches]);
  const shown = filter === "All" ? sorted : sorted.filter((m) => (m.partner.offers || []).includes(filter));
  const filters = ["All", ...myNeeds.filter((n) => matches.some((m) => (m.partner.offers || []).includes(n)))];
  const canTrade = !!startup?.verified;

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Matches</h1>
      <p className="mt-2 text-[15px] text-neutral-500 max-w-[60ch]">
        Startups whose product helps {startup?.name || "you"}, and who could use yours. Best fits first.
      </p>

      {startup && !startup.verified && (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Sign up with your email at @{startup.domain} to propose and accept swaps.
        </div>
      )}

      {!loading && filters.length > 2 && (
        <div className="mt-8 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-1">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`h-9 px-3.5 rounded-full text-sm whitespace-nowrap border transition ${
                filter === f ? "bg-brand-600 text-white border-brand-600" : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      <div className={filters.length > 2 ? "mt-5" : "mt-8"}>
        {loading ? (
          <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : !startup ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">Add your startup first</h2>
            <p className="mt-1.5 text-sm text-neutral-500">Paste your website and we'll build your profile.</p>
            <button onClick={() => navigate("/#start")} className="mt-5 h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">
              Add my startup
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">No matches yet</h2>
            <p className="mt-1.5 text-sm text-neutral-500 max-w-md mx-auto">New startups join every day. We'll email you when one needs what you make.</p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-neutral-500">
              {shown.length} {shown.length === 1 ? "startup" : "startups"}
            </p>
            <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-4">
              {shown.map((m) => (
                <MatchCard key={m.matchId} m={m} canTrade={canTrade} onPropose={() => navigate(`/swap/${m.partner._id}`)} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
