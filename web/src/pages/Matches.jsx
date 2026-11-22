import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Heart, Lock, Plus, Ticket } from "lucide-react";
import { StartupLogo } from "../components/trade";
import { Badge, ClaimDialog, SEAT_STATUS, Sheet, creditText } from "../components/pool";
import { Sk, SkRegion, SkStartupCard } from "../components/Skeleton";

function fmtMonthly(p) {
  if (!p?.monthly) return null;
  const whole = Math.abs(p.monthly % 1) < 0.005;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency || "USD", maximumFractionDigits: whole ? 0 : 2 }).format(p.monthly);
  } catch {
    return `$${p.monthly}`;
  }
}

const monthsText = (m) => `${m} ${m === 1 ? "month" : "months"}`;
const offerLabel = (o) => `${o.planName} plan · ${monthsText(o.months)}`;

/** "You get" dropdown, shown when a startup offers more than one plan or length. */
function SeatPicker({ offers, pick, onPick }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const cur = offers[pick];
  return (
    <div ref={ref} className="relative mt-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-lg border bg-white px-3 h-10 text-left transition ${open ? "border-neutral-950" : "border-neutral-300 hover:border-neutral-500"}`}
      >
        <span className="font-semibold truncate">{offerLabel(cur)}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs text-neutral-500">{offers.length} options</span>
          <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && (
        <ul role="listbox" className="absolute z-20 left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-[0_12px_32px_-12px_rgba(0,0,0,0.25)] p-1.5">
          {offers.map((o, i) => (
            <li key={`${o.planName}-${o.months}`}>
              <button
                type="button"
                role="option"
                aria-selected={i === pick}
                onClick={() => {
                  onPick(i);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${i === pick ? "bg-neutral-100" : "hover:bg-neutral-50"}`}
              >
                <span className="w-4 shrink-0">{i === pick && <Check className="w-4 h-4" strokeWidth={2.5} />}</span>
                <span className="flex-1 min-w-0 text-sm">
                  <span className="font-medium">{offerLabel(o)}</span>
                  <span className={`block text-xs ${o.seatsLeft === 1 ? "text-amber-700" : "text-neutral-500"}`}>
                    {o.seatsLeft} {o.seatsLeft === 1 ? "seat" : "seats"} left
                  </span>
                </span>
                <span className="text-sm font-semibold tabular-nums">{creditText(o.valueCents)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Card backgrounds per section: Matches = light biscuit, Recently added = faint grey, Browse all = white.
const CARD_BG = {
  biscuit: "bg-[#fdfbf8] border-[#f6eee3] hover:border-[#eadcc8]",
  grey: "bg-[#f9f9f9] border-neutral-100 hover:border-neutral-200",
  white: "bg-white border-neutral-200 hover:border-neutral-300",
};

/**
 * A startup card built around what the founder would get: the seat (plan + length), that
 * plan's top features, the price in credits and seats left. Several seat types → a dropdown.
 */
function CardHead({ p, right }) {
  return (
    <header className="flex items-start gap-3.5">
      <StartupLogo name={p.name} src={p.logoUrl} size="w-11 h-11" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <h3 className="font-semibold text-[17px] tracking-tight truncate">{p.name}</h3>
          {p.verified && <BadgeCheck className="w-4 h-4 shrink-0" aria-label="Verified founder" />}
        </div>
        {p.domain && (
          <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs text-neutral-500 hover:text-neutral-950">
            {p.domain} <ArrowUpRight className="w-3 h-3" />
          </a>
        )}
      </div>
      {right}
    </header>
  );
}

const BAR = "block rounded-md bg-neutral-300/90 blur-[3px]";

/**
 * Locked card, for a founder who hasn't got an approved seat yet. The server sends no plan,
 * length, features or price for these, so the blurred bars are placeholders, not hidden text.
 */
function LockedCard({ p, bg, onUnlock }) {
  return (
    <article className={`h-full rounded-2xl border p-5 sm:p-6 flex flex-col transition ${CARD_BG[bg]}`}>
      <CardHead p={p} />
      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}
      <div className="mt-5 relative rounded-xl bg-white border border-neutral-200 p-4 overflow-hidden">
        <div aria-hidden="true">
          <div className="text-xs text-neutral-500">You get</div>
          <span className={`${BAR} mt-1.5 h-5 w-40`} />
          <div className="mt-3.5 space-y-2.5">
            {["w-44", "w-36", "w-48"].map((w) => (
              <div key={w} className="flex items-center gap-2">
                <span className={`${BAR} h-3.5 w-3.5`} />
                <span className={`${BAR} h-3.5 ${w} max-w-[70%]`} />
              </div>
            ))}
          </div>
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 text-white text-xs font-medium px-3 py-1.5 shadow-lg">
            <Lock className="w-3.5 h-3.5" /> Unlock to see seats
          </span>
        </div>
      </div>
      <div className="flex-1" />
      <footer className="mt-5 pt-5 border-t border-neutral-100 flex items-center gap-3">
        <div className="mr-auto min-w-0">
          <div className="flex items-center gap-1.5 text-sm">
            <span className={`${BAR} h-4 w-10`} aria-hidden="true" />
            <span className="text-neutral-500">credits</span>
          </div>
          <div className="mt-1 text-xs text-neutral-500">Offer a seat to see it</div>
        </div>
        <button
          onClick={onUnlock}
          className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition inline-flex items-center gap-1.5 shrink-0"
        >
          <Lock className="w-4 h-4" /> Unlock
        </button>
      </footer>
    </article>
  );
}

const CLAIM_STATE_TEXT = { active: "Check the code works", disputed: "Code reported, waiting for a new one", done: "Active" };

/** A startup the founder has already claimed from: no second "Claim now" while that plan runs. */
function ClaimedCard({ p, bg }) {
  const navigate = useNavigate();
  const c = p.pool.claimed;
  const until = c.endsAt ? new Date(c.endsAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  return (
    <article className={`h-full rounded-2xl border p-5 sm:p-6 flex flex-col transition ${CARD_BG[bg]}`}>
      <CardHead
        p={p}
        right={
          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> Claimed
          </span>
        }
      />
      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}
      <div className="mt-5 rounded-xl bg-white border border-neutral-200 p-4 text-sm">
        <div className="text-xs text-neutral-500">You claimed</div>
        <div className="mt-0.5 font-semibold">
          {c.planName} · {c.months} {c.months === 1 ? "month" : "months"}
        </div>
        <div className="mt-1 text-xs text-neutral-500">{c.state === "done" ? `Active until ${until}` : CLAIM_STATE_TEXT[c.state]}</div>
      </div>
      <div className="flex-1" />
      <footer className="mt-5 pt-5 border-t border-neutral-100 flex items-center gap-3">
        <div className="mr-auto min-w-0 text-xs text-neutral-500">Your code is on the claim page</div>
        <button
          onClick={() => navigate(`/claims/${c.claimId}`)}
          className="h-10 px-4 rounded-lg border border-neutral-300 bg-white text-sm font-medium text-neutral-950 hover:border-neutral-950 transition inline-flex items-center gap-1.5 shrink-0"
        >
          View claim <ArrowUpRight className="w-4 h-4" />
        </button>
      </footer>
    </article>
  );
}

/** A startup that joined but hasn't offered seats, seen by a founder who has. */
function ComingSoonCard({ p, bg, onWant }) {
  const [busy, setBusy] = useState(false);
  const wanted = !!p.pool?.wantedByMe;
  const count = p.pool?.wantCount || 0;
  const features = p.features || [];
  return (
    <article className={`h-full rounded-2xl border p-5 sm:p-6 flex flex-col transition ${CARD_BG[bg]}`}>
      <CardHead
        p={p}
        right={
          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 pt-1">
            <Clock className="w-3.5 h-3.5" /> Just joined
          </span>
        }
      />
      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}
      <div className="mt-5 rounded-xl bg-white border border-dashed border-neutral-300 p-4">
        <div className="text-xs text-neutral-500">Seats coming soon</div>
        {features.length > 0 && (
          <ul className="mt-2 space-y-2 text-sm text-neutral-700">
            {features.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" strokeWidth={2.5} />
                <span className="min-w-0">{f}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex-1" />
      <footer className="mt-5 pt-5 border-t border-neutral-100 flex items-center gap-3">
        <div className="mr-auto min-w-0 text-xs text-neutral-500">
          {count > 0 ? (
            <>
              <span className="font-semibold text-neutral-950">
                {count} {count === 1 ? "founder" : "founders"}
              </span>{" "}
              {count === 1 ? "wants" : "want"} this
            </>
          ) : (
            "Be the first to ask"
          )}
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onWant(p, !wanted);
            setBusy(false);
          }}
          aria-pressed={wanted}
          className={`h-10 px-4 rounded-lg text-sm font-medium transition inline-flex items-center gap-1.5 shrink-0 border ${
            wanted ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-white border-neutral-300 text-neutral-950 hover:border-neutral-950"
          }`}
        >
          <Heart className={`w-4 h-4 ${wanted ? "fill-current" : ""}`} /> {wanted ? "Wanted" : "I want this"}
        </button>
      </footer>
    </article>
  );
}

/**
 * Shown when a locked founder taps Unlock but has already submitted seats: what's in review,
 * and what was turned down (with the reason), instead of sending them to add seats again.
 */
function UnlockStatusDialog({ open, onClose }) {
  const navigate = useNavigate();
  const [seats, setSeats] = useState(null);
  useEffect(() => {
    if (!open) return;
    setSeats(null);
    fetch("/api/pool/seats")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSeats(Array.isArray(d) ? d : []))
      .catch(() => setSeats([]));
  }, [open]);
  const pending = (seats || []).filter((s) => s.status === "pending");
  const rejected = (seats || []).filter((s) => s.status === "rejected");
  const go = () => {
    onClose();
    navigate("/seats");
  };
  return (
    <Sheet open={open} onClose={onClose} label="Your seats">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${pending.length ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}>
        {pending.length ? <Clock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
      </div>
      {!seats ? (
        <SkRegion label="Loading your seats" className="mt-4">
          <Sk className="h-6 w-3/4" />
          <Sk className="mt-3 h-3.5 w-full" />
          <Sk className="mt-2 h-3.5 w-5/6" />
          <div className="mt-5 space-y-2">
            <Sk className="h-12 w-full" rounded="rounded-xl" />
            <Sk className="h-12 w-full" rounded="rounded-xl" />
          </div>
          <Sk className="mt-5 h-11 w-full" rounded="rounded-lg" />
        </SkRegion>
      ) : (
        <>
          <h2 className="mt-4 text-xl font-semibold tracking-tight">{pending.length ? "Your seats are being verified" : "Some codes need a fix"}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">
            {pending.length
              ? "We're checking each code by hand, without redeeming it. Seats usually go live within 4 hours, and we'll email you as soon as they do. Everything here unlocks then."
              : "We couldn't confirm these codes. Add a new code for each and we'll check it again."}
          </p>
          <ul className="mt-5 rounded-xl border border-neutral-200 divide-y divide-neutral-100">
            {[...pending, ...rejected].map((s) => (
              <li key={s._id} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="font-mono-geist text-xs text-neutral-500 w-16 shrink-0">••••{s.hint}</span>
                <span className="min-w-0 flex-1 text-sm">
                  {s.plan?.name} · {monthsText(s.months)}
                  {s.status === "rejected" && s.rejectReason && <span className="block text-xs text-red-600">{s.rejectReason}</span>}
                </span>
                <Badge status={s.status} map={SEAT_STATUS} />
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col sm:flex-row gap-2">
            <button onClick={rejected.length ? go : onClose} className="h-11 flex-1 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800">
              {rejected.length ? "Fix my seats" : "Got it"}
            </button>
            {!rejected.length && (
              <button onClick={go} className="h-11 flex-1 rounded-lg border border-neutral-300 text-sm font-medium hover:border-neutral-950">
                Add more seats
              </button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

function MatchCard({ m, onClaim, onUnlock, onWant, canTrade, bg = "white" }) {
  const p = m.partner;
  const from = fmtMonthly(p.fromPrice);
  const offers = p.pool?.offers || [];
  const [pick, setPick] = useState(0);
  const offer = offers[Math.min(pick, offers.length - 1)];
  const features = (offer && p.planFeatures?.[offer.planName]?.length ? p.planFeatures[offer.planName] : p.features) || [];

  if (p.pool?.locked) return <LockedCard p={p} bg={bg} onUnlock={onUnlock} />;
  if (p.pool?.claimed) return <ClaimedCard p={p} bg={bg} />;
  if (p.pool?.comingSoon) return <ComingSoonCard p={p} bg={bg} onWant={onWant} />;

  return (
    <article className={`h-full rounded-2xl border p-5 sm:p-6 flex flex-col transition ${CARD_BG[bg]}`}>
      <header className="flex items-start gap-3.5">
        <StartupLogo name={p.name} src={p.logoUrl} size="w-11 h-11" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-[17px] tracking-tight truncate">{p.name}</h3>
            {p.verified && <BadgeCheck className="w-4 h-4 shrink-0" aria-label="Verified founder" />}
          </div>
          {p.domain && (
            <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs text-neutral-500 hover:text-neutral-950">
              {p.domain} <ArrowUpRight className="w-3 h-3" />
            </a>
          )}
        </div>
        {p.stats?.completed > 0 && <span className="text-[11px] font-medium text-purple-600 shrink-0 pt-1">{p.stats.completed} claims done</span>}
      </header>

      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}

      <div className="mt-5 rounded-xl bg-white border border-neutral-200 p-4">
        {offer ? (
          <>
            <div className="text-xs text-neutral-500">You get</div>
            {offers.length > 1 ? <SeatPicker offers={offers} pick={pick} onPick={setPick} /> : <div className="mt-0.5 font-semibold">{offerLabel(offer)}</div>}
          </>
        ) : (
          <>
            <div className="text-xs text-neutral-500">{p.pool?.paused ? "Not taking claims right now" : "No seats on offer yet"}</div>
            {from && <div className="mt-0.5 font-semibold text-neutral-400">Plans from {from}/mo</div>}
          </>
        )}
        {features.length > 0 && (
          <ul className={`mt-3 space-y-2 text-sm ${offer ? "text-neutral-700" : "text-neutral-500"}`}>
            {features.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className={`w-4 h-4 mt-0.5 shrink-0 ${offer ? "text-emerald-600" : "text-neutral-400"}`} strokeWidth={2.5} />
                <span className="min-w-0">{f}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex-1" />
      <footer className="mt-5 pt-5 border-t border-neutral-100 flex items-center gap-3">
        <div className="mr-auto min-w-0">
          {offer ? (
            <>
              <div className="text-sm">
                <span className="font-semibold tabular-nums">{creditText(offer.valueCents)}</span>
                <span className="text-neutral-500"> credits</span>
              </div>
              <div className={`mt-0.5 text-xs ${offer.seatsLeft === 1 ? "text-amber-700" : "text-emerald-700"}`}>
                {offer.seatsLeft} {offer.seatsLeft === 1 ? "seat" : "seats"} left
              </div>
            </>
          ) : (
            <div className="text-sm text-neutral-400">No seats yet</div>
          )}
        </div>
        <button
          onClick={() => onClaim(p, offer)}
          disabled={!canTrade || !offer}
          title={!canTrade ? "Verify your work email to claim tools" : !offer ? "No seats to claim yet" : undefined}
          className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition inline-flex items-center gap-1.5 shrink-0 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
        >
          <Ticket className="w-4 h-4" /> Claim now
        </button>
      </footer>
    </article>
  );
}

function SkeletonCard({ bg = "white" }) {
  return <SkStartupCard className={CARD_BG[bg]} />;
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
  const [claiming, setClaiming] = useState(null); // { partner, offer } from the card's "Claim now"
  const [statusOpen, setStatusOpen] = useState(false); // review status, for founders whose seats are submitted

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
  // Already claimed go last; otherwise best match first.
  const sorted = useMemo(
    () => [...matches].sort((a, b) => Number(!!a.partner.pool?.claimed) - Number(!!b.partner.pool?.claimed) || (b.score || 0) - (a.score || 0)),
    [matches]
  );
  const shown = useMemo(() => (filter === "All" ? sorted : sorted.filter((m) => (m.partner.offers || []).includes(filter))), [sorted, filter]);
  const filters = ["All", ...myNeeds.filter((n) => matches.some((m) => (m.partner.offers || []).includes(n)))];
  const canTrade = !!startup?.verified;

  // Founders without an approved seat see every card locked.
  const locked = !!startup && !!pool && (!startup.verified || !pool.enrolled);
  const submitted = (pool?.pending || 0) > 0 || (pool?.rejected || 0) > 0;
  // Unlock: seats already submitted → show their review status; otherwise go add some.
  const unlock = () => (startup?.verified && submitted ? setStatusOpen(true) : navigate("/seats"));

  // "I want this": save it, then update that startup's card in every list.
  const want = async (partner, on) => {
    const r = await fetch(`/api/pool/want/${partner._id}`, { method: on ? "POST" : "DELETE" });
    if (!r.ok) return;
    const d = await r.json();
    const patch = (list) => list.map((m) => (m.partner._id === partner._id ? { ...m, partner: { ...m.partner, pool: { ...m.partner.pool, wantCount: d.wantCount, wantedByMe: d.wantedByMe } } } : m));
    setMatches(patch);
    setDiscover((cur) => ({ recent: patch(cur.recent), all: patch(cur.all) }));
  };

  const card = (bg) => (m) => (
    <MatchCard
      key={m.matchId}
      m={m}
      bg={bg}
      canTrade={canTrade}
      onClaim={(partner, offer) => setClaiming({ partner, offer })}
      onUnlock={unlock}
      onWant={want}
    />
  );

  if (!loading && !startup) {
    return (
      <div className="gutter py-10 sm:py-14 text-neutral-950">
        <SectionHeader as="h1" title="Explore" subtitle="Tools from SaaS founders you can claim with credits." />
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
      {startup?.verified && !pool && <Sk className="mt-6 h-[84px] w-full" rounded="rounded-2xl" />}
      {startup?.verified && locked && (
        <div className="mt-6 rounded-2xl bg-neutral-950 text-white px-5 py-5 sm:px-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="min-w-0">
            <div className="text-base sm:text-lg font-semibold">
              {pool.pending > 0 ? "Your seats are being verified." : `Offer 1 seat of ${startup.name} to unlock prices and start claiming.`}
            </div>
            {pool.pending > 0 && <p className="mt-1 text-sm text-neutral-400">Usually live within 4 hours. Everything here unlocks then.</p>}
          </div>
          <button
            onClick={unlock}
            className="h-10 px-4 rounded-lg bg-white text-neutral-950 text-sm font-medium hover:bg-neutral-200 inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
          >
            {pool.pending > 0 ? (
              <>View status</>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Offer a seat
              </>
            )}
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
        title="Picked for you"
        subtitle={`Tools picked for ${startup?.name || "you"}, best fits first.`}
        items={shown}
        renderCard={card("biscuit")}
        cols={cols}
        loading={loading}
        bg="biscuit"
        top={matchesTop}
        resetKey={filter}
        empty={
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">Nothing to claim yet</h2>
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

      <ClaimDialog partner={claiming?.partner} offer={claiming?.offer} pool={pool} onClose={() => setClaiming(null)} />
      <UnlockStatusDialog open={statusOpen} onClose={() => setStatusOpen(false)} />
    </div>
  );
}
