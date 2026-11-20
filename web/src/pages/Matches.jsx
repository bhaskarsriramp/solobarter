import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, ArrowUpRight, BadgeCheck, Loader2, X } from "lucide-react";

const money = (n) => (n == null ? null : `$${Math.round(n)}`);

function Logo({ name, src, size = "w-11 h-11", dark = false }) {
  const [ok, setOk] = useState(!!src);
  return (
    <div className={`${size} rounded-xl shrink-0 overflow-hidden flex items-center justify-center ${ok ? "bg-white border border-neutral-200 p-1.5" : dark ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-700"}`}>
      {ok ? (
        <img src={src} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain" onError={() => setOk(false)} />
      ) : (
        <span className="text-sm font-semibold">{(name || "?").slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
}

function Chips({ items, tone = "plain", empty = "—" }) {
  if (!items?.length) return <span className="text-sm text-neutral-400">{empty}</span>;
  const cls = tone === "ink" ? "bg-neutral-950 text-white border-neutral-950" : "bg-white text-neutral-700 border-neutral-300";
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <span key={x} className={`px-2 py-0.5 rounded-md border text-xs font-medium ${cls}`}>{x}</span>
      ))}
    </div>
  );
}

function MatchCard({ m, me, onPropose, onDismiss, canTrade }) {
  const p = m.partner;
  const giveYou = m.theyGiveYou?.length ? m.theyGiveYou : null;
  const giveThem = m.youGiveThem?.length ? m.youGiveThem : null;
  const v = m.tradeValue || {};

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 flex flex-col hover:border-neutral-300 transition">
      <header className="flex items-start gap-3.5">
        <Logo name={p.name} src={p.logoUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-[17px] tracking-tight truncate">{p.name}</h3>
            {p.verified && <BadgeCheck className="w-4 h-4 shrink-0" aria-label="Verified founder" />}
          </div>
          <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs text-neutral-500 hover:text-neutral-950">
            {p.domain} <ArrowUpRight className="w-3 h-3" />
          </a>
        </div>
        {p.stats?.completed > 0 && (
          <span className="text-[11px] text-neutral-500 font-mono-geist shrink-0">{p.stats.completed} swaps</span>
        )}
      </header>

      {p.tagline && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600 line-clamp-2">{p.tagline}</p>}

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 rounded-xl border border-neutral-200 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200">
        <div className="p-4">
          <div className="text-xs text-neutral-500 mb-2">{giveYou ? "They give you" : "They make"}</div>
          <Chips items={giveYou || p.offers} tone={giveYou ? "ink" : "plain"} />
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500 mb-2">{giveThem ? "You give them" : "They need"}</div>
          <Chips items={giveThem || p.needs} tone={giveThem ? "ink" : "plain"} />
        </div>
      </div>

      {(v.youGet != null || v.youGive != null) && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-neutral-500">You get · 90 days</dt>
            <dd className={`mt-0.5 ${v.youGet != null ? "font-mono-geist" : "text-neutral-400"}`}>{money(v.youGet) || "Not listed"}</dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500">You give · 90 days</dt>
            <dd className={`mt-0.5 ${v.youGive != null ? "font-mono-geist" : "text-neutral-400"}`}>{money(v.youGive) || "Not listed"}</dd>
          </div>
        </dl>
      )}

      <div className="flex-1" />
      <footer className="mt-5 pt-5 border-t border-neutral-100 flex items-center gap-2">
        <span className="text-xs text-neutral-500 mr-auto">
          {v.yourFee === 0 ? "Free swap" : v.yourFee != null ? `Fee $${v.yourFee}` : ""}
        </span>
        <button onClick={() => onDismiss(m)} className="h-10 px-3.5 rounded-lg text-sm text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 transition">
          Not now
        </button>
        <button
          onClick={() => onPropose(m)}
          disabled={!canTrade}
          title={canTrade ? undefined : "Verify your work email to propose swaps"}
          className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition inline-flex items-center gap-1.5 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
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
      <div className="mt-5 h-24 rounded-xl bg-neutral-50 border border-neutral-100" />
      <div className="mt-5 h-10 rounded-lg bg-neutral-50" />
    </div>
  );
}

function ProposeDialog({ m, me, onClose, onSent }) {
  const p = m.partner;
  const v = m.tradeValue || {};
  const [note, setNote] = useState(`Hi! I think ${me?.name || "our product"} and ${p.name} could help each other. Want to swap 90 days of Pro?`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toStartupId: p._id, pitch: note.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't send this proposal.");
      onSent(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-neutral-950/40 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label={`Propose a swap with ${p.name}`}>
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white text-neutral-950 border border-neutral-200 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] p-6 sm:p-7 relative max-h-[92vh] overflow-y-auto">
        <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100" aria-label="Close">
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 pr-8">
          <Logo name={me?.name} src={me?.logoUrl} size="w-9 h-9" dark />
          <ArrowLeftRight className="w-4 h-4 text-neutral-400" />
          <Logo name={p.name} src={p.logoUrl} size="w-9 h-9" />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-tight">Propose a swap with {p.name}</h2>
        <p className="mt-1.5 text-sm text-neutral-500">They get an email and can accept or decline. Nothing is shared until both of you submit codes.</p>

        <div className="mt-5 rounded-xl border border-neutral-200 divide-y divide-neutral-200 text-sm">
          <div className="flex items-center justify-between gap-4 p-3.5">
            <span className="text-neutral-500">You get</span>
            <span className="text-right">90 days of {p.name} Pro{v.youGet != null && <span className="text-neutral-500 font-mono-geist"> · {money(v.youGet)}</span>}</span>
          </div>
          <div className="flex items-center justify-between gap-4 p-3.5">
            <span className="text-neutral-500">You give</span>
            <span className="text-right">90 days of {me?.name || "your"} Pro{v.youGive != null && <span className="text-neutral-500 font-mono-geist"> · {money(v.youGive)}</span>}</span>
          </div>
          <div className="flex items-center justify-between gap-4 p-3.5">
            <span className="text-neutral-500">Fee</span>
            <span>{v.yourFee === 0 ? "Free" : v.yourFee != null ? `$${v.yourFee}` : "Shown when they accept"}</span>
          </div>
        </div>

        <form onSubmit={send} className="mt-5">
          <label htmlFor="swap-note" className="text-sm font-medium">Note to the founder <span className="text-neutral-400 font-normal">(optional)</span></label>
          <textarea
            id="swap-note"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-2 w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm leading-relaxed focus:outline-none focus:border-neutral-950 resize-none"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <div className="mt-5 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-60 inline-flex items-center justify-center gap-2">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send proposal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Matches({ startup }) {
  const navigate = useNavigate();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [proposing, setProposing] = useState(null);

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

  // Two-way fits first, then one-way, then the rest (score breaks ties).
  const sorted = useMemo(() => {
    const rank = (m) => (m.theyGiveYou?.length ? 2 : 0) + (m.youGiveThem?.length ? 1 : 0);
    return [...matches].sort((a, b) => rank(b) - rank(a) || (b.score || 0) - (a.score || 0));
  }, [matches]);

  const shown = filter === "All" ? sorted : sorted.filter((m) => (m.partner.offers || []).includes(filter));
  const filters = ["All", ...myNeeds.filter((n) => matches.some((m) => (m.partner.offers || []).includes(n)))];
  const canTrade = !!startup?.verified;

  const dismiss = async (m) => {
    setMatches((list) => list.filter((x) => x.matchId !== m.matchId));
    fetch(`/api/matches/${m.matchId}/dismiss`, { method: "POST" }).catch(() => {});
  };

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      {/* Heading + your profile */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-8 lg:gap-12 items-start">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Matches</h1>
          <p className="mt-2 text-[15px] text-neutral-500 max-w-[52ch]">
            Startups that need what {startup?.name || "you"} makes, and make what you need. Propose a swap of 90 days of Pro.
          </p>
        </div>

        {startup && (
          <div className="rounded-2xl border border-neutral-200 p-5">
            <div className="flex items-center gap-3">
              <Logo name={startup.name} src={startup.logoUrl} size="w-9 h-9" dark />
              <div className="min-w-0">
                <div className="font-medium truncate flex items-center gap-1.5">
                  {startup.name} {startup.verified && <BadgeCheck className="w-4 h-4 shrink-0" />}
                </div>
                <div className="text-xs text-neutral-500 truncate">{startup.domain}</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-neutral-500 mb-1.5">You offer</div>
                <Chips items={startup.offers} tone="ink" />
              </div>
              <div>
                <div className="text-xs text-neutral-500 mb-1.5">You need</div>
                <Chips items={myNeeds} />
              </div>
            </div>
          </div>
        )}
      </div>

      {startup && !startup.verified && (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Sign up with your email at @{startup.domain} to propose and accept swaps.
        </div>
      )}

      {/* Filters */}
      {!loading && filters.length > 2 && (
        <div className="mt-10 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-1">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`h-9 px-3.5 rounded-full text-sm whitespace-nowrap border transition ${
                filter === f ? "bg-neutral-950 text-white border-neutral-950" : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {/* List */}
      <div className={filters.length > 2 ? "mt-5" : "mt-10"}>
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
            <button onClick={() => navigate("/#start")} className="mt-5 h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800">
              Add my startup
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">No matches yet</h2>
            <p className="mt-1.5 text-sm text-neutral-500 max-w-md mx-auto">
              New startups join every day. We'll email you when one needs what you make.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-neutral-500">{shown.length} {shown.length === 1 ? "startup" : "startups"}</p>
            <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-4">
              {shown.map((m) => (
                <MatchCard key={m.matchId} m={m} me={startup} canTrade={canTrade} onPropose={setProposing} onDismiss={dismiss} />
              ))}
            </div>
          </>
        )}
      </div>

      {proposing && (
        <ProposeDialog
          m={proposing}
          me={startup}
          onClose={() => setProposing(null)}
          onSent={(trade) => {
            setProposing(null);
            if (trade?._id) navigate(`/trades/${trade._id}`);
          }}
        />
      )}
    </div>
  );
}
