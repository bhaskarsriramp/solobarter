import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, Coins, Layers, Loader2, X } from "lucide-react";
import { StartupLogo } from "./trade";
import { Sk, SkRegion } from "./Skeleton";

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
};

export function Badge({ status, map }) {
  const s = map[status] || { label: status, cls: "bg-neutral-100 text-neutral-600 border-neutral-200" };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

/** Shared bottom-sheet / centered dialog shell, same look as the sign-in dialog. */
export function Sheet({ open, onClose, label, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="sheet-backdrop fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-neutral-950/40 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div
        className={`sheet w-full ${wide ? "sm:max-w-lg" : "sm:max-w-md"} max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white text-neutral-950 border border-neutral-200 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] p-6 sm:p-7 relative`}
      >
        <div className="sheet-grab" aria-hidden="true" />
        <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100" aria-label="Close">
          <X className="w-4 h-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

function Row({ label, value, strong, muted }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-sm text-neutral-500">{label}</span>
      <span className={`text-sm tabular-nums ${strong ? "font-semibold text-neutral-950" : muted ? "text-neutral-500" : "text-neutral-950"}`}>{value}</span>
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
  const [error, setError] = useState("");
  const enrolled = !!pool?.enrolled;

  useEffect(() => {
    if (!open || !enrolled) return;
    setData(null);
    setPick(0);
    setLocked(false);
    setError("");
    fetch(`/api/pool/offers/${partner._id}`)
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
  }, [open, enrolled, partner?._id, chosen?.planName, chosen?.months]);

  if (!open) return null;

  // Not enrolled: explain, and send them to offer seats first.
  if (!enrolled) {
    const pending = (pool?.pending || 0) > 0;
    return (
      <Sheet open onClose={onClose} label="Offer your seats first">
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

  const offers = data?.offers || [];
  const offer = offers[pick];
  const balance = data?.me?.balanceCents ?? pool?.balanceCents ?? 0;
  const floor = data?.me?.floorCents ?? pool?.floorCents ?? -20000;
  const after = offer ? balance - offer.valueCents : balance;
  const overLimit = offer && after < floor;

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
        throw new Error(d.error || "Couldn't claim this seat.");
      }
      onClose();
      navigate(`/claims/${d.claimId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} label={`Claim ${partner.name}`}>
      <div className="flex items-center gap-3 pr-8">
        <StartupLogo name={partner.name} src={partner.logoUrl} size="w-11 h-11" />
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight truncate">Claim {partner.name}</h2>
          {partner.domain && <div className="text-xs text-neutral-500 truncate">{partner.domain}</div>}
        </div>
      </div>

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
              <Row label="Your balance" value={`${creditText(balance)} → ${creditText(after)}`} />            </div>
          )}

          {overLimit ? (
            <p className="mt-4 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
              This would take you below {creditText(floor)}. Earn credits when founders claim your seats, then come back.
            </p>
          ) : (
            <p className="mt-4 text-xs leading-relaxed text-neutral-500">
              You'll see the code straight away. You have 48 hours to report it if it doesn't work, and your credits come back if it's never fixed.
            </p>
          )}

          <button
            onClick={claim}
            disabled={!offer || overLimit || busy}
            className="mt-5 w-full h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Claim for {offer ? creditText(offer.valueCents) : ""} credits
          </button>
        </>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </Sheet>
  );
}
