import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck, Check, Loader2 } from "lucide-react";
import { StartupLogo } from "../components/trade";

function fmt(amount, currency = "USD") {
  if (amount == null) return null;
  const whole = Math.abs(amount % 1) < 0.005;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amount);
  } catch {
    return `$${whole ? Math.round(amount) : amount.toFixed(2)}`;
  }
}

const monthsLabel = (m) => `${m} ${m === 1 ? "month" : "months"}`;
const valueFor = (p, months) => (p?.monthlyPrice ? Math.round(p.monthlyPrice * months) : null);

function PlanCard({ plan, selected, onSelect, name, months }) {
  const [open, setOpen] = useState(false);
  const features = plan.features || [];
  const shown = open ? features : features.slice(0, 5);
  return (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect())}
      className={`relative rounded-2xl border p-4 sm:p-5 cursor-pointer outline-none transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.995] focus-visible:ring-2 focus-visible:ring-brand-600/40 focus-visible:ring-offset-2 ${
        selected
          ? "border-transparent text-white bg-[linear-gradient(135deg,#1b17ff_0%,#3d22ff_55%,#6a3cff_100%)] shadow-[0_16px_36px_-18px_rgba(27,23,255,0.65)]"
          : "border-neutral-200 bg-white hover:border-brand-300"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 w-[18px] h-[18px] rounded-full shrink-0 flex items-center justify-center transition-colors ${
            selected ? "bg-white" : "border border-neutral-300 bg-white"
          }`}
        >
          {selected && <Check className="w-3 h-3 text-brand-600" strokeWidth={3.5} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{plan.name}</span>
            {plan.highlighted && (
              <span className={`text-[11px] px-1.5 py-0.5 rounded ${selected ? "bg-white/15 text-white" : "bg-brand-50 text-brand-700"}`}>Most popular</span>
            )}
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">{fmt(plan.monthlyPrice, plan.currency)}</span>
            <span className={`text-sm ${selected ? "text-white/70" : "text-neutral-500"}`}>/ month</span>
          </div>
          <div className={`mt-0.5 text-xs ${selected ? "text-white/75" : "text-neutral-500"}`}>
            {monthsLabel(months)} of {name} {plan.name} · {fmt(valueFor(plan, months), plan.currency)} value
          </div>
        </div>
      </div>

      {features.length > 0 ? (
        <ul className={`mt-4 pl-[30px] space-y-1.5 text-sm ${selected ? "text-white/90" : "text-neutral-700"}`}>
          {shown.map((f, i) => (
            <li key={i} className="flex gap-2">
              <Check className={`w-3.5 h-3.5 mt-[3px] shrink-0 ${selected ? "text-brand-200" : "text-brand-600"}`} strokeWidth={2.5} />
              <span>{f}</span>
            </li>
          ))}
          {features.length > 5 && (
            <li>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((o) => !o);
                }}
                className={`text-xs font-medium underline underline-offset-2 ${selected ? "text-white/80 hover:text-white" : "text-neutral-500 hover:text-neutral-950"}`}
              >
                {open ? "Show less" : `Show all ${features.length} features`}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <p className={`mt-3 pl-[30px] text-xs ${selected ? "text-white/60" : "text-neutral-400"}`}>The site doesn't list what's in this plan.</p>
      )}
    </div>
  );
}

function Side({ title, s, plans, selected, onSelect, mine, months }) {
  return (
    <section className="min-w-0">
      <div className="flex items-center gap-3">
        <StartupLogo name={s.name} src={s.logoUrl} size="w-10 h-10" dark={mine} />
        <div className="min-w-0">
          <div className="text-xs text-neutral-500">{title}</div>
          <div className="font-semibold truncate flex items-center gap-1.5">
            {s.name} {s.verified && <BadgeCheck className="w-4 h-4 shrink-0 text-brand-600" />}
          </div>
        </div>
        <a href={s.website} target="_blank" rel="noreferrer" className="ml-auto text-xs text-neutral-500 hover:text-brand-600 inline-flex items-center gap-0.5 shrink-0">
          {s.domain} <ArrowUpRight className="w-3 h-3" />
        </a>
      </div>

      <div role="radiogroup" aria-label={title} className="mt-4 space-y-3">
        {plans.length ? (
          plans.map((p) => <PlanCard key={p.name} plan={p} name={s.name} months={months} selected={selected === p.name} onSelect={() => onSelect(p.name)} />)
        ) : (
          <div className="rounded-2xl border border-dashed border-neutral-300 p-5 text-sm text-neutral-500">
            {mine
              ? "We couldn't find a paid plan on your website, so there's nothing to offer yet."
              : `We couldn't find a paid plan on ${s.domain}, so this swap can't be set up yet.`}
          </div>
        )}
      </div>
    </section>
  );
}

/** Segmented control for how long each side gets. */
function DurationPicker({ options, value, onChange, reason }) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-3 md:gap-6">
      <div className="md:w-56 shrink-0">
        <div className="text-sm font-semibold">How long?</div>
        <div className="text-xs text-neutral-500 mt-0.5">Both of you get the same length.</div>
      </div>
      <div className="min-w-0 flex-1">
        <div role="radiogroup" aria-label="Swap length" className="grid grid-flow-col auto-cols-fr gap-1 p-1 rounded-xl bg-neutral-100">
          {options.map((m) => {
            const on = m === value;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange(m)}
                className={`h-10 rounded-lg text-sm font-medium tabular-nums transition-[background-color,color,box-shadow] duration-200 ${
                  on ? "bg-white text-brand-700 shadow-[0_1px_2px_rgba(0,0,0,0.08),0_0_0_1px_rgba(27,23,255,0.25)]" : "text-neutral-600 hover:text-neutral-950"
                }`}
              >
                <span className="sm:hidden">{m} mo</span>
                <span className="hidden sm:inline">{monthsLabel(m)}</span>
              </button>
            );
          })}
        </div>
        {reason && (
          <p className="mt-2 text-xs text-neutral-500">
            {reason.name || "One of you"} already gives a {reason.trialDays}-day free trial, so shorter swaps aren't offered.
          </p>
        )}
      </div>
    </div>
  );
}

export default function Propose({ startup }) {
  const { startupId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [give, setGive] = useState("");
  const [get, setGet] = useState("");
  const [months, setMonths] = useState(3);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`/api/matches/with/${startupId}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "We couldn't load this startup.");
        return d;
      })
      .then((d) => {
        if (!alive) return;
        setData(d);
        // Defaults: their most popular (or cheapest) plan, your plan closest in price, and 3 months.
        const theirs = d.partner.plans.find((p) => p.highlighted) || d.partner.plans[0];
        if (theirs) setGet(theirs.name);
        const mine = [...d.me.plans].sort(
          (a, b) => Math.abs(a.monthlyPrice - (theirs?.monthlyPrice || 0)) - Math.abs(b.monthlyPrice - (theirs?.monthlyPrice || 0))
        )[0];
        if (mine) setGive(mine.name);
        const opts = d.durations?.length ? d.durations : [1, 3, 6, 9, 12];
        setMonths(opts.includes(3) ? 3 : opts[0]);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [startupId]);

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/matches"));

  const givePlan = useMemo(() => data?.me.plans.find((p) => p.name === give), [data, give]);
  const getPlan = useMemo(() => data?.partner.plans.find((p) => p.name === get), [data, get]);

  if (error) {
    return (
      <div className="gutter py-24 text-center text-neutral-950">
        <h1 className="text-xl font-semibold">{error}</h1>
        <Link to="/matches" className="mt-5 inline-flex h-11 px-5 items-center rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">Back to matches</Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="gutter py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
      </div>
    );
  }

  const { me, partner } = data;
  const durations = data.durations?.length ? data.durations : [1, 3, 6, 9, 12];
  const verified = !!startup?.verified;
  const canSend = verified && givePlan && getPlan && !data.openTradeId && !busy;

  const send = async () => {
    setBusy(true);
    setSendError("");
    try {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toStartupId: partner._id, givePlan: give, getPlan: get, months }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 409 && d.tradeId) return navigate(`/proposals/${d.tradeId}`);
      if (!res.ok) throw new Error(d.error || "We couldn't send this proposal.");
      navigate(`/proposals/${d._id}`);
    } catch (e) {
      setSendError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-neutral-950">
      <div className="gutter pt-6 sm:pt-8 pb-44 sm:pb-36">
        <button onClick={back} className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-950">
          <ArrowLeft className="w-4 h-4" /> Matches
        </button>

        {/* Header */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
          <div className="flex items-center gap-2">
            <StartupLogo name={me.name} src={me.logoUrl} size="w-12 h-12" dark />
            <span className="w-7 h-7 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center">
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </span>
            <StartupLogo name={partner.name} src={partner.logoUrl} size="w-12 h-12" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">Swap with {partner.name}</h1>
            <p className="mt-1 text-sm sm:text-[15px] text-neutral-500">Choose how long, the plan you want, and the plan you'll give.</p>
          </div>
        </div>

        {data.openTradeId && (
          <div className="mt-6 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-900 flex flex-wrap items-center justify-between gap-2">
            <span>You already have an open swap with {partner.name}.</span>
            <Link to={`/proposals/${data.openTradeId}`} className="font-medium underline underline-offset-2">Open it</Link>
          </div>
        )}
        {!verified && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Sign up with your email at @{startup?.domain} to propose swaps.
          </div>
        )}

        <div className="mt-8">
          <DurationPicker options={durations} value={months} onChange={setMonths} reason={data.reason} />
        </div>

        {/* Plans */}
        <div className="mt-8 grid lg:grid-cols-2 gap-8 lg:gap-10">
          <Side title="You get" s={partner} plans={partner.plans} selected={get} onSelect={setGet} months={months} />
          <Side title="You give" s={me} plans={me.plans} selected={give} onSelect={setGive} months={months} mine />
        </div>
      </div>

      {/* Summary bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="gutter py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
          <div className="min-w-0 flex-1 grid grid-cols-2 gap-3 sm:flex sm:items-center sm:gap-6 text-sm">
            <div className="min-w-0">
              <div className="text-xs text-neutral-500">You get</div>
              <div className="font-medium truncate">{getPlan ? `${partner.name} ${getPlan.name}` : "—"}</div>
            </div>
            <ArrowLeftRight className="hidden sm:block w-4 h-4 text-brand-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs text-neutral-500">You give</div>
              <div className="font-medium truncate">{givePlan ? `${me.name} ${givePlan.name}` : "—"}</div>
            </div>
            <span className="hidden md:inline-flex shrink-0 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">
              {monthsLabel(months)} each
            </span>
          </div>
          <div className="flex flex-col items-stretch sm:items-end gap-1 shrink-0">
            <button
              onClick={send}
              disabled={!canSend}
              className="h-11 px-6 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition-colors disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeftRight className="w-4 h-4" />} Send proposal
              <span className="md:hidden font-normal opacity-80">· {monthsLabel(months)}</span>
            </button>
            {sendError ? (
              <span className="text-xs text-red-600">{sendError}</span>
            ) : (
              <span className="text-[11px] text-neutral-500 text-center sm:text-right">{partner.name} can accept or decline.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
