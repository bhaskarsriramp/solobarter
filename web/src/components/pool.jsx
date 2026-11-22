import { createPortal } from "react-dom";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Clock, Coins, Layers, Loader2, ShieldAlert, Sparkles, X } from "lucide-react";
import { StartupLogo, timeLeft } from "./trade";
import { Sk, SkRegion } from "./Skeleton";
import { countryHint, money, pay } from "./pay";

/** Credits are shown in dollars: "$87", "−$78", "$12.50". */
export const creditText = (cents) => {
  const c = cents || 0;
  return `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toFixed(c % 100 ? 2 : 0)}`;
};
export const monthsText = (m) => `${m} ${m === 1 ? "month" : "months"}`;

export const SEAT_STATUS = {
  pending: { label: "In review", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  approved: { label: "Live", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  claimed: { label: "Claimed", cls: "bg-brand-50 text-brand-700 border-brand-100" },
  rejected: { label: "Not accepted", cls: "bg-red-50 text-red-700 border-red-200" },
};

export const CLAIM_STATUS = {
  active: { label: "Checking the code", cls: "bg-brand-50 text-brand-700 border-brand-100" },
  disputed: { label: "Code reported", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  done: { label: "Completed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  refunded: { label: "Refunded", cls: "bg-neutral-100 text-neutral-600 border-neutral-200" },
  lapse: { label: "Seat reported", cls: "bg-amber-50 text-amber-800 border-amber-200" },
};

/** The badge to show for a claim: a seat reported as stopped working outranks "Completed". */
export const claimBadge = (c) => (c.lapse === "open" || c.lapse?.status === "open" ? "lapse" : c.state);

export function Badge({ status, map }) {
  const s = map[status] || { label: status, cls: "bg-neutral-100 text-neutral-600 border-neutral-200" };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

/**
 * Shared bottom-sheet / centered dialog shell, same look as the sign-in dialog.
 * It closes only from its X, its own buttons, or Esc: never from a click outside, so nobody
 * loses what they were doing by tapping the page behind it.
 */
const SHEET_W = { md: "sm:max-w-md", lg: "sm:max-w-lg", xl: "sm:max-w-3xl lg:max-w-[1075px]" };
const SHEET_PAD = { xl: "p-6 sm:p-8 lg:px-11 lg:py-12" };

/** `full`: on phones the dialog takes the whole screen (no bottom sheet); from 640px up it's the usual centred dialog. */
export function Sheet({ open, onClose, label, children, wide = false, size, full = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  // The page behind doesn't scroll while a dialog is open.
  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [open]);
  if (!open) return null;
  // Rendered on <body> so no transformed or z-indexed parent (the navbar, page wrappers) can clip or cover it.
  return createPortal(
    <div
      className={`sheet-backdrop fixed inset-0 z-[60] flex ${full ? "items-stretch" : "items-end"} sm:items-center justify-center sm:p-4 bg-neutral-950/40 backdrop-blur-[2px]`}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div
        className={`sheet ${full ? "sheet-full h-[100dvh] max-h-[100dvh] rounded-none border-0 sm:h-auto sm:max-h-[92dvh] sm:border" : "max-h-[92dvh] rounded-t-2xl border"} w-full ${SHEET_W[size || (wide ? "lg" : "md")]} overflow-y-auto sm:rounded-2xl bg-white text-neutral-950 border-neutral-200 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] ${SHEET_PAD[size] || "p-6 sm:p-7"} relative`}
      >
        {!full && <div className="sheet-grab" aria-hidden="true" />}
        <button
          onClick={onClose}
          className={
            full
              ? "sheet-close fixed sm:absolute right-4 top-4 z-20 w-10 h-10 sm:w-auto sm:h-auto sm:p-1.5 rounded-full sm:rounded-md bg-neutral-100 sm:bg-white text-neutral-700 sm:text-neutral-400 hover:text-neutral-900 hover:bg-neutral-200 sm:hover:bg-neutral-100 inline-flex items-center justify-center"
              : "absolute right-4 top-4 z-10 p-1.5 rounded-md bg-white text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100"
          }
          aria-label="Close"
        >
          <X className={full ? "w-5 h-5 sm:w-4 sm:h-4" : "w-4 h-4"} />
        </button>
        {children}
      </div>
    </div>,
    document.body
  );
}

function Row({ label, value, strong, muted }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 lg:py-4">
      <span className="text-[15px] lg:text-base text-neutral-500">{label}</span>
      <span className={`text-[15px] lg:text-base tabular-nums text-right ${strong ? "font-semibold text-neutral-950" : muted ? "text-neutral-500" : "text-neutral-950"}`}>{value}</span>
    </div>
  );
}

/**
 * "Claim now" dialog. If the founder hasn't got a live seat yet, it explains why and sends
 * them to the seats page; otherwise it shows the offers, the cost and the balance after.
 */
export function ClaimDialog({ partner, offer: chosen, pool, onClose }) {
  const navigate = useNavigate();
  const open = !!partner;
  const [data, setData] = useState(null);
  const [pick, setPick] = useState(0);
  const [locked, setLocked] = useState(false); // the seat was picked on the card: just confirm it
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(""); // "fee" | "lifetime" while the Razorpay window is open
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [welcome, setWelcome] = useState(null); // Lifetime just bought: the member number
  const [version, setVersion] = useState(0);
  const enrolled = !!pool?.enrolled;
  const reload = () => setVersion((v) => v + 1);

  // A different startup: start clean.
  useEffect(() => {
    setData(null);
    setPick(0);
    setLocked(false);
    setError("");
    setNotice("");
    setWelcome(null);
  }, [partner?._id]);

  useEffect(() => {
    if (!open || !enrolled) return;
    const hint = countryHint();
    fetch(`/api/pool/offers/${partner._id}${hint ? `?country_hint=${hint}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        const i = chosen ? (d.offers || []).findIndex((o) => o.planName === chosen.planName && o.months === chosen.months) : -1;
        // If that seat type sold out in the meantime, fall back to showing every option.
        if (i >= 0) {
          setPick(i);
          setLocked(true);
        }
      })
      .catch(() => setError("Couldn't load this startup's seats."));
  }, [open, enrolled, partner?._id, chosen?.planName, chosen?.months, version]);

  if (!open) return null;

  // Not enrolled: explain, and send them to offer seats first.
  if (!enrolled) {
    const pending = (pool?.pending || 0) > 0;
    return (
      <Sheet open onClose={onClose} label="Offer your seats first" full>
        <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">{pending ? <Clock className="w-5 h-5" /> : <Layers className="w-5 h-5" />}</div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">{pending ? "Your seats are in review" : "Offer your seats first"}</h2>
        {pending ? (
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">
            We're checking your codes. As soon as one is approved you can claim {partner.name} and any other tool here. We'll email you.
          </p>
        ) : (
          <>
            <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">
              To claim {partner.name}, add at least one seat of your own product: a coupon code or invite link for your paid plan. We check it, then you can claim right away.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-neutral-700">
              {[
                "You earn credits each time a founder claims one of your seats.",
                `You can claim before you earn: your balance can go down to ${creditText(pool?.floorCents ?? -20000)}.`,
                "1 seat for 1 month is enough to start.",
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <Coins className="w-4 h-4 mt-0.5 shrink-0 text-brand-600" /> {t}
                </li>
              ))}
            </ul>
          </>
        )}
        <button
          onClick={() => {
            onClose();
            navigate("/seats");
          }}
          className="mt-6 w-full h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2"
        >
          {pending ? "View my seats" : "Offer my seats"} <ArrowRight className="w-4 h-4" />
        </button>
      </Sheet>
    );
  }

  // Claiming paused: someone reported a code or seat this founder gave, or SoloSaaS put a hold on.
  if (data?.blocked) {
    const b = data.blocked;
    const go = (path) => {
      onClose();
      navigate(path);
    };
    return (
      <Sheet open onClose={onClose} label="Claiming is paused" full>
        <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" />
        </div>
        {b.kind === "hold" ? (
          <>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">Claiming is paused on your account</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">
              {b.reason || "A code or seat you gave wasn't fixed in time."} Until this is sorted out, you can't claim {partner.name} or any other tool. Your seats stay live.
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-neutral-600">Write to us and we'll look at it with you. Once it's resolved, claiming opens again.</p>
            <button
              onClick={() => go("/contact")}
              className="mt-6 w-full h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2"
            >
              Contact SoloSaaS <ArrowRight className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">Fix your reported {b.claims.length === 1 ? "code" : "codes"} first</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">
              {b.claims.length === 1 ? "A founder who claimed one of your seats says it doesn't work." : `${b.claims.length} founders who claimed your seats say they don't work.`} Claiming is paused
              while this is being resolved. Send a working code or restore their access, and you can claim {partner.name} straight away.
            </p>
            <ul className="mt-5 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
              {b.claims.map((c) => (
                <li key={c._id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">
                      {c.claimer} · {c.plan} · {c.months} {c.months === 1 ? "month" : "months"}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {c.what === "code" ? "Code reported" : "Seat reported as stopped working"}
                      {c.fixBy ? ` · ${timeLeft(c.fixBy)} left to fix` : " · SoloSaaS is reviewing"}
                    </div>
                  </div>
                  <button
                    onClick={() => go(`/claims/${c._id}`)}
                    className="h-9 px-3.5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 shrink-0"
                  >
                    Fix it
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-neutral-500">
              If it isn't fixed in time, the founder gets their credits back and claiming stays paused until SoloSaaS reviews your account.
            </p>
          </>
        )}
      </Sheet>
    );
  }

  const offers = data?.offers || [];
  const offer = offers[pick];
  const balance = data?.me?.balanceCents ?? pool?.balanceCents ?? 0;
  const floor = data?.me?.floorCents ?? pool?.floorCents ?? -20000;
  const after = offer ? balance - offer.valueCents : balance;
  const overLimit = offer && after < floor;

  const billing = data?.billing;
  const fee = billing?.on ? offer?.fee : null;
  const coveredByWallet = !!fee && fee.dueCents > 0 && (billing?.walletCents || 0) >= fee.dueCents;
  const needPay = !!fee && fee.dueCents > 0 && !coveredByWallet;
  const usage = billing?.usage;
  const lifetime = billing?.lifetime;
  const showLifetime = !!(billing?.on && lifetime?.open && !usage?.member && offers.length && !data?.paused);
  const working = busy || paying;

  const goToClaim = (id) => {
    onClose();
    navigate(`/claims/${id}`);
  };

  const claim = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/pool/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giverId: partner._id, planName: offer.planName, months: offer.months }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (d.claimId) return navigate(`/claims/${d.claimId}`);
        // Paused while one of their own codes is reported (or held by SoloSaaS): show why instead.
        if (d.code === "claims_blocked") return setData((cur) => ({ ...(cur || {}), blocked: d.blocked }));
        // The fee changed since the dialog opened (e.g. the monthly limit was reached): show the new price.
        if (d.code === "fee") reload();
        throw new Error(d.error || "Couldn't claim this seat.");
      }
      goToClaim(d.claimId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const payFee = () => {
    setPaying("fee");
    setError("");
    pay(
      { kind: "fee", giverId: partner._id, planName: offer.planName, months: offer.months },
      {
        onDone: (r) => {
          if (r.claimId && !r.notice) return goToClaim(r.claimId);
          setNotice(r.notice || "");
          reload();
        },
        onError: setError,
        onEnd: () => setPaying(""),
      }
    );
  };

  const buyLifetime = () => {
    setPaying("lifetime");
    setError("");
    pay(
      { kind: "lifetime" },
      {
        onDone: (r) => {
          setWelcome(r.number || true);
          reload();
        },
        onError: setError,
        onEnd: () => setPaying(""),
      }
    );
  };

  return (
    <Sheet open onClose={onClose} label={`Claim ${partner.name}`} size={showLifetime ? "xl" : "md"} full>
      <div className={showLifetime ? "sm:grid sm:grid-cols-[minmax(0,1fr)_260px] lg:grid-cols-[minmax(0,1fr)_420px] sm:gap-7 lg:gap-11 sm:pr-8" : ""}>
        <div className="min-w-0">
          <div className="flex items-center gap-3 pr-8">
            <StartupLogo name={partner.name} src={partner.logoUrl} size="w-11 h-11" />
            <div className="min-w-0">
              <h2 className="text-lg lg:text-xl font-semibold tracking-tight truncate">Claim {partner.name}</h2>
              {partner.domain && <div className="text-xs text-neutral-500 truncate">{partner.domain}</div>}
            </div>
          </div>

          {welcome && (
            <div className="mt-5 flex gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
              <Sparkles className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                <strong className="font-semibold">You're Lifetime founder{typeof welcome === "number" ? ` #${welcome}` : ""}.</strong> No claim fees from now on, up to {usage?.limit || 10} claims a month.
              </span>
            </div>
          )}
          {notice && <p className="mt-5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">{notice}</p>}

          {!data && !error ? (
            <SkRegion label="Loading seats" className="mt-6">
              <Sk className="h-3.5 w-24" />
              <Sk className="mt-2 h-11 w-full" rounded="rounded-lg" />
              <div className="mt-5 rounded-xl border border-neutral-100 p-4 space-y-3">
                <div className="flex justify-between"><Sk className="h-3.5 w-24" /><Sk className="h-3.5 w-16" /></div>
                <div className="flex justify-between"><Sk className="h-3.5 w-28" /><Sk className="h-3.5 w-20" /></div>
                <div className="flex justify-between"><Sk className="h-3.5 w-20" /><Sk className="h-3.5 w-14" /></div>
              </div>
              <Sk className="mt-4 h-3 w-4/5" />
              <Sk className="mt-6 h-11 w-full" rounded="rounded-lg" />
            </SkRegion>
          ) : data?.paused || (data && offers.length === 0) ? (
            <p className="mt-6 rounded-xl bg-neutral-50 border border-neutral-200 px-4 py-4 text-sm text-neutral-600">
              {data?.paused ? `${partner.name} isn't taking claims right now. Check back soon.` : `${partner.name} has no seats left right now. Check back soon.`}
            </p>
          ) : (
            <>
              {offers.length > 1 && !locked && (
                <div className="mt-6">
                  <div className="text-sm font-medium">Pick a seat</div>
                  <div className="mt-2 space-y-2">
                    {offers.map((o, i) => (
                      <label
                        key={`${o.planName}-${o.months}`}
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition ${i === pick ? "border-neutral-950 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"}`}
                      >
                        <input type="radio" name="offer" checked={i === pick} onChange={() => setPick(i)} className="accent-neutral-950" />
                        <span className="flex-1 text-sm">
                          <span className="font-medium">{o.planName}</span> · {monthsText(o.months)}
                          <span className="block text-xs text-neutral-500">{o.seatsLeft} {o.seatsLeft === 1 ? "seat" : "seats"} left</span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">{creditText(o.valueCents)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {offer && (
                <div className="mt-6 rounded-xl border border-neutral-200 px-4 divide-y divide-neutral-100">
                  <Row label="You get" value={`${offer.planName} · ${monthsText(offer.months)}`} />
                  <Row label="Cost" value={`${creditText(offer.valueCents)} credits`} strong />
                  <Row
                    label="Your balance will be"
                    value={
                      <>
                        {creditText(after)} <span className="text-neutral-400 font-normal">(now {creditText(balance)})</span>
                      </>
                    }
                  />
                  {fee && <FeeRow fee={fee} usage={usage} covered={coveredByWallet} />}
                </div>
              )}

              {fee?.reason === "paid" && usage?.member && (
                <p className="mt-4 text-sm leading-relaxed text-neutral-600">
                  You've used all {usage.limit} Lifetime claims this month. They reset on {dayText(usage.resetsAt)}. This claim has the usual fee.
                </p>
              )}

              {overLimit ? (
                <p className="mt-4 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
                  This would take you below {creditText(floor)}. Earn credits when founders claim your seats, then come back.
                </p>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-neutral-500">
                  You'll see the code straight away. You have 48 hours to report it if it doesn't work. If it's never fixed, your credits{needPay ? " and fee" : ""} come back.
                </p>
              )}

              <button
                onClick={needPay ? payFee : claim}
                disabled={!offer || overLimit || working}
                className="group mt-6 w-full h-11 lg:h-12 rounded-lg border border-neutral-950 bg-white text-neutral-950 text-sm lg:text-[15px] font-medium transition-colors hover:bg-neutral-950 hover:text-white active:bg-neutral-950 active:text-white focus-visible:bg-neutral-950 focus-visible:text-white inline-flex items-center justify-center gap-2 disabled:bg-neutral-100 disabled:border-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
              >
                {(busy || paying === "fee") && <Loader2 className="w-4 h-4 animate-spin" />}
                <ClaimLabel fee={fee} needPay={needPay} covered={coveredByWallet} />
              </button>
              {fee?.reason === "first" && !overLimit && (
                <p className="mt-3 text-sm leading-relaxed text-emerald-800">
                  Your first claim is on us. After this, each claim has a 10% fee{lifetime?.open ? ", or get Lifetime and skip fees." : "."}
                </p>
              )}
              {needPay && offer && (
                <p className="mt-3 text-sm leading-relaxed text-neutral-500">
                  The {creditText(offer.valueCents)} comes from your credits. The {money(fee.due, fee.currency)} claim fee is a separate one-time payment by {fee.currency === "INR" ? "UPI or card" : "card"}, through Razorpay.
                </p>
              )}
            </>
          )}
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>

        {showLifetime && <LifetimeCard offer={lifetime} onBuy={buyLifetime} busy={paying === "lifetime"} disabled={working} />}
      </div>
    </Sheet>
  );
}

const dayText = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");

/** What the claim button says, so nobody confuses credits with the cash fee. */
function ClaimLabel({ fee, needPay, covered }) {
  if (needPay) return <span>Pay {money(fee.due, fee.currency)} fee and claim</span>;
  if (!fee || fee.reason === "off") return <span>Claim now</span>;
  const dot = <span className="opacity-40">·</span>;
  if (fee.reason === "first") {
    return (
      <span className="inline-flex items-center gap-2">
        Claim now {dot} <s className="opacity-50">{money(fee.list, fee.currency)} fee</s> <span className="font-semibold text-emerald-700 group-hover:text-emerald-300 group-active:text-emerald-300 group-focus-visible:text-emerald-300">Free</span>
      </span>
    );
  }
  if (fee.reason === "lifetime") return <span className="inline-flex items-center gap-2">Claim now {dot} No fee with Lifetime</span>;
  if (covered) return <span className="inline-flex items-center gap-2">Claim now {dot} Fee paid from your balance</span>;
  return <span>Claim now</span>;
}

/** The claim fee line: struck out on a first claim, "Included" for Lifetime, else the price. */
function FeeRow({ fee, usage, covered }) {
  let value;
  if (fee.reason === "first") {
    value = (
      <span className="inline-flex items-center gap-2">
        <s className="text-neutral-400">{money(fee.list, fee.currency)}</s>
        <span className="font-semibold text-emerald-700">Free · first claim</span>
      </span>
    );
  } else if (fee.reason === "lifetime") {
    value = (
      <span className="text-right">
        <span className="font-semibold text-emerald-700">Included</span>
        <span className="block text-xs text-neutral-500">
          Lifetime · {usage?.used || 0} of {usage?.limit || 10} used this month
        </span>
      </span>
    );
  } else {
    value = (
      <span className="text-right">
        <span className="font-semibold">{money(fee.due, fee.currency)}</span>
        {covered && <span className="block text-xs text-neutral-500">Paid from your balance</span>}
      </span>
    );
  }
  return (
    <div className="flex items-center justify-between gap-4 py-3 lg:py-4">
      <span className="text-[15px] lg:text-base text-neutral-500">Claim fee</span>
      <span className="text-[15px] lg:text-base tabular-nums">{value}</span>
    </div>
  );
}

/** The Lifetime deal, beside the claim. */
function LifetimeCard({ offer, onBuy, busy, disabled }) {
  return (
    <aside className="mt-7 sm:mt-0 rounded-2xl bg-neutral-950 text-white p-5 sm:p-6 lg:p-8 flex flex-col sm:self-stretch" aria-label="Lifetime deal">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">Lifetime deal</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-neutral-200">
          {offer.left} of {offer.total} left
        </span>
      </div>
      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="text-4xl lg:text-5xl font-semibold tracking-[-0.03em] tabular-nums">{money(offer.price, offer.currency)}</span>
        <span className="text-sm text-neutral-400">once</span>
      </div>
      <ul className="mt-5 lg:mt-7 space-y-2.5 lg:space-y-4 text-sm lg:text-base text-neutral-200">
        {["No claim fees", `Up to ${offer.monthlyClaims} ZERO-FEE claims every month for LIFE`, "Pay once, keep it for life", `Only for the first ${offer.total} supporters`].map((t) => (
          <li key={t} className="flex gap-2.5">
            <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" /> {t}
          </li>
        ))}
      </ul>
      <div className="hidden sm:block h-8 shrink-0" aria-hidden="true" />
      <button
        onClick={onBuy}
        disabled={disabled}
        className="mt-6 sm:mt-auto w-full h-11 lg:h-12 rounded-lg bg-white text-neutral-950 text-sm font-semibold hover:bg-neutral-200 inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Get Lifetime
      </button>
      <p className="mt-3 text-center text-xs text-neutral-400">
        <span className="font-semibold text-neutral-200 tabular-nums">{offer.left}</span> left is a real counter. No gimmick.
      </p>
    </aside>
  );
}
