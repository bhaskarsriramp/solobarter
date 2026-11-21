import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, BadgeCheck, ChevronLeft, ChevronRight, Ticket } from "lucide-react";
import { StartupLogo } from "../components/trade";
import { ClaimDialog, creditText } from "../components/pool";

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

// Card backgrounds per section: Matches = light biscuit, Recently added = faint grey, Browse all = white.
const CARD_BG = {
  biscuit: "bg-[#fdfbf8] border-[#f6eee3] hover:border-[#eadcc8]",
  grey: "bg-[#f9f9f9] border-neutral-100 hover:border-neutral-200",
  white: "bg-white border-neutral-200 hover:border-neutral-300",
};

function MatchCard({ m, onClaim, canTrade, bg = "white" }) {
  const p = m.partner;
  const giveYou = m.theyGiveYou?.length ? m.theyGiveYou : null;
  const giveThem = m.youGiveThem?.length ? m.youGiveThem : null;
  const from = fmtMonthly(p.fromPrice);
  const pool = p.pool;
  const seatsLeft = pool?.seatsLeft || 0;

  return (
    <article className={`h-full rounded-2xl border p-5 sm:p-6 flex flex-col transition ${CARD_BG[bg]}`}>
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
        {p.stats?.completed > 0 && <span className="text-[11px] font-medium text-purple-600 shrink-0 pt-1">{p.stats.completed} claims done</span>}
      </header>

      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}

      <div className="mt-5 space-y-4">
        <FitRow icon={ArrowDownLeft} label={giveYou ? "Helps you with" : "What they make"} items={giveYou || p.offers} tone="blue" />
        <FitRow icon={ArrowUpRight} label={giveThem ? "Gets from you" : "What they're looking for"} items={giveThem || p.needs} tone="purple" />
      </div>

      <div className="flex-1" />
      <footer className="mt-6 pt-5 border-t border-neutral-100 flex items-center gap-3">
        <div className="mr-auto min-w-0">
          {seatsLeft > 0 ? (
            <>
              <div className="text-sm">
                <span className="text-neutral-500">From </span>
                <span className="font-semibold tabular-nums">{creditText(pool.fromCents)}</span>
                <span className="text-neutral-500"> credits</span>
              </div>
              <div className="mt-0.5 text-xs text-emerald-700">
                {seatsLeft} {seatsLeft === 1 ? "seat" : "seats"} left
              </div>
            </>
          ) : (
            <>
              <div className="text-sm text-neutral-400">{pool?.paused ? "Not taking claims" : "No seats yet"}</div>
              {from && <div className="mt-0.5 text-xs text-neutral-400 tabular-nums">Plans from {from}/mo</div>}
            </>
          )}
        </div>
        <button
          onClick={() => onClaim(p)}
          disabled={!canTrade || seatsLeft === 0}
          title={!canTrade ? "Verify your work email to claim tools" : seatsLeft === 0 ? "No seats to claim yet" : undefined}
          className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition inline-flex items-center gap-1.5 shrink-0 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
        >
          <Ticket className="w-4 h-4" /> Claim now
        </button>
      </footer>
    </article>
  );
}

function SkeletonCard({ bg = "white" }) {
  return (
    <div className={`rounded-2xl border p-6 animate-pulse ${CARD_BG[bg]}`}>
      <div className="flex gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-neutral-100" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3.5 w-1/3 rounded bg-neutral-100" />
          <div className="h-3 w-1/4 rounded bg-neutral-100" />
        </div>
      </div>
      <div className="mt-5 h-3 w-5/6 rounded bg-neutral-100" />
      <div className="mt-6 space-y-3">
        <div className="h-6 w-2/3 rounded bg-neutral-100/70" />
        <div className="h-6 w-1/2 rounded bg-neutral-100/70" />
      </div>
      <div className="mt-6 h-10 rounded-lg bg-neutral-100/70" />
    </div>
  );
}

/* ───────────── layout helpers ───────────── */

const MOBILE_STEP = 7; // phones: cards stack, "Load more" adds 7 at a time
const ROWS = 2; // desktop carousels: 2 rows per slide

/** Columns for the current width: 1 on phones (stacked list), 2 on tablets, 3 on desktop. */
function useCols() {
  const get = () => {
    if (typeof window === "undefined") return 3;
    if (window.matchMedia("(min-width: 1280px)").matches) return 3;
    if (window.matchMedia("(min-width: 768px)").matches) return 2;
    return 1;
  };
  const [cols, setCols] = useState(get);
  useEffect(() => {
    const on = () => setCols(get());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return cols;
}

const GRID_COLS = { 2: "grid-cols-2", 3: "grid-cols-3" };

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

function ArrowButton({ dir, disabled, onClick }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous" : "Next"}
      className="w-11 h-11 rounded-full flex items-center justify-center transition bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 disabled:cursor-default"
    >
      <Icon className="w-5 h-5" />
    </button>
  );
}

function SectionHeader({ as: H = "h2", title, subtitle, right }) {
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="min-w-0">
        <H className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em]">{title}</H>
        {subtitle && <p className="mt-2 text-[15px] text-neutral-500 max-w-[70ch]">{subtitle}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

function LoadMore({ onClick }) {
  return (
    <div className="mt-5 flex justify-center">
      <button
        onClick={onClick}
        className="h-11 px-6 rounded-lg border border-neutral-300 bg-white text-sm font-medium hover:border-neutral-950 transition"
      >
        Load more
      </button>
    </div>
  );
}

/** Phones: a top-to-bottom list that grows by `step` cards per "Load more". */
function StackedList({ items, renderCard, step = MOBILE_STEP, resetKey }) {
  const [count, setCount] = useState(step);
  useEffect(() => setCount(step), [resetKey, step]);
  return (
    <>
      <div className="space-y-4">{items.slice(0, count).map(renderCard)}</div>
      {count < items.length && <LoadMore onClick={() => setCount((c) => c + step)} />}
    </>
  );
}

/**
 * A titled section whose cards slide in pages of 2 rows (arrows in the header) on
 * tablet/desktop, and stack with "Load more" on phones.
 */
function CarouselSection({ as, title, subtitle, items, renderCard, cols, loading, bg, top, empty, resetKey }) {
  const perPage = cols * ROWS;
  const pages = useMemo(() => chunk(items, perPage), [items, perPage]);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [resetKey, perPage]);
  const last = Math.max(0, pages.length - 1);
  const mobile = cols === 1;
  const showArrows = !mobile && !loading && pages.length > 1;

  return (
    <section>
      <SectionHeader
        as={as}
        title={title}
        subtitle={subtitle}
        right={
          showArrows && (
            <div className="flex gap-2.5">
              <ArrowButton dir="prev" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} />
              <ArrowButton dir="next" disabled={page === last} onClick={() => setPage((p) => Math.min(last, p + 1))} />
            </div>
          )
        }
      />
      {top}
      <div className="mt-6">
        {loading ? (
          <div className={mobile ? "space-y-4" : `grid ${GRID_COLS[cols]} gap-4`}>
            {Array.from({ length: mobile ? 2 : cols }).map((_, i) => (
              <SkeletonCard key={i} bg={bg} />
            ))}
          </div>
        ) : items.length === 0 ? (
          empty
        ) : mobile ? (
          <StackedList items={items} renderCard={renderCard} resetKey={resetKey} />
        ) : (
          <>
            <div className="overflow-hidden">
              <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${page * 100}%)` }}>
                {pages.map((group, i) => (
                  <div key={i} className={`w-full shrink-0 grid ${GRID_COLS[cols]} gap-4 content-start`} aria-hidden={i !== page}>
                    {group.map(renderCard)}
                  </div>
                ))}
              </div>
            </div>
            {pages.length > 1 && (
              <div className="mt-6 flex justify-center gap-1.5">
                {pages.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setPage(i)}
                    aria-label={`Page ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all ${i === page ? "w-7 bg-neutral-950" : "w-1.5 bg-neutral-300 hover:bg-neutral-400"}`}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Browse all: category tabs over a plain grid. Phones stack with "Load more"; wider screens add rows. */
function BrowseAll({ items, renderCard, cols }) {
  const [cat, setCat] = useState("All");
  const cats = useMemo(() => {
    const counts = {};
    for (const m of items) {
      const c = (m.partner.category || "").trim();
      if (c) counts[c] = (counts[c] || 0) + 1;
    }
    return ["All", ...Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))];
  }, [items]);
  const shown = cat === "All" ? items : items.filter((m) => (m.partner.category || "").trim() === cat);
  const step = cols === 1 ? MOBILE_STEP : cols * 3;
  const [count, setCount] = useState(step);
  useEffect(() => setCount(step), [cat, step]);

  return (
    <section>
      <SectionHeader title="Browse all" subtitle="Every startup on SoloSaaS, by category." />
      {cats.length > 2 && (
        <div className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto sm:flex-wrap pb-1">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`h-10 px-4 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                cat === c ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-800 hover:bg-neutral-200"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <div className="mt-6">
        <div className={cols === 1 ? "space-y-4" : `grid ${GRID_COLS[cols]} gap-4`}>{shown.slice(0, count).map(renderCard)}</div>
        {count < shown.length && <LoadMore onClick={() => setCount((c) => c + step)} />}
      </div>
    </section>
  );
}

/* ───────────── page ───────────── */

export default function Matches({ startup, pool }) {
  const navigate = useNavigate();
  const cols = useCols();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [discover, setDiscover] = useState({ recent: [], all: [] });
  const [discoverLoading, setDiscoverLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [claiming, setClaiming] = useState(null); // startup whose "Claim now" was clicked

  useEffect(() => {
    let alive = true;
    fetch("/api/matches")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => alive && Array.isArray(d) && setMatches(d))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    fetch("/api/matches/discover")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setDiscover({ recent: d.recent || [], all: d.all || [] }))
      .catch(() => {})
      .finally(() => alive && setDiscoverLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const myNeeds = useMemo(() => [...new Set([...(startup?.chosenNeeds || []), ...(startup?.needs || [])])], [startup]);

  // Best match first (the score is used for order only, never shown).
  const sorted = useMemo(() => [...matches].sort((a, b) => (b.score || 0) - (a.score || 0)), [matches]);
  const shown = useMemo(() => (filter === "All" ? sorted : sorted.filter((m) => (m.partner.offers || []).includes(filter))), [sorted, filter]);
  const filters = ["All", ...myNeeds.filter((n) => matches.some((m) => (m.partner.offers || []).includes(n)))];
  const canTrade = !!startup?.verified;

  const card = (bg) => (m) => (
    <MatchCard key={m.matchId} m={m} bg={bg} canTrade={canTrade} onClaim={setClaiming} />
  );

  if (!loading && !startup) {
    return (
      <div className="gutter py-10 sm:py-14 text-neutral-950">
        <SectionHeader as="h1" title="Matches" subtitle="Startups whose product helps you, and who could use yours. Best fits first." />
        <div className="mt-8 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
          <h2 className="text-lg font-semibold">Add your startup first</h2>
          <p className="mt-1.5 text-sm text-neutral-500">Paste your website and we'll build your profile.</p>
          <button onClick={() => navigate("/#start")} className="mt-5 h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">
            Add my startup
          </button>
        </div>
      </div>
    );
  }

  const matchesTop = (
    <>
      {startup && !startup.verified && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Sign up with your email at @{startup.domain} to offer seats and claim tools.
        </div>
      )}
      {startup?.verified && pool && !pool.enrolled && (
        <div className="mt-6 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="text-sm text-brand-900">
            {pool.pending > 0
              ? "Your seats are in review. You can claim tools as soon as one is approved."
              : `Offer at least one seat of ${startup.name} to start claiming tools with credits.`}
          </p>
          <button
            onClick={() => navigate("/seats")}
            className="h-9 px-3.5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
          >
            {pool.pending > 0 ? "View my seats" : "Offer my seats"} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
      {!loading && filters.length > 2 && (
        <div className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-1">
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
      {!loading && shown.length > 0 && (
        <p className="mt-5 -mb-2 text-sm text-neutral-500">
          {shown.length} {shown.length === 1 ? "startup" : "startups"}
        </p>
      )}
    </>
  );

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950 space-y-16 sm:space-y-20">
      <CarouselSection
        as="h1"
        title="Matches"
        subtitle={`Startups whose product helps ${startup?.name || "you"}, and who could use yours. Best fits first.`}
        items={shown}
        renderCard={card("biscuit")}
        cols={cols}
        loading={loading}
        bg="biscuit"
        top={matchesTop}
        resetKey={filter}
        empty={
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">No matches yet</h2>
            <p className="mt-1.5 text-sm text-neutral-500 max-w-md mx-auto">New startups join every day. We'll email you when one needs what you make.</p>
          </div>
        }
      />

      {(discoverLoading || discover.recent.length > 0) && (
        <CarouselSection
          title="Recently added"
          subtitle="The newest startups to join SoloSaaS."
          items={discover.recent}
          renderCard={card("grey")}
          cols={cols}
          loading={discoverLoading}
          bg="grey"
        />
      )}

      {!discoverLoading && discover.all.length > 0 && <BrowseAll items={discover.all} renderCard={card("white")} cols={cols} />}

      <ClaimDialog partner={claiming} pool={pool} onClose={() => setClaiming(null)} />
    </div>
  );
}
