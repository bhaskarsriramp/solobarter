import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { creditText } from "../components/pool";

const dollars = (cents) => `$${((cents || 0) / 100).toFixed(2)}`;
const day = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const CREDIT_LABEL = {
  hold: "On hold",
  release: "Hold released",
  spend: "Spent",
  earn: "Earned",
  adjust: "Adjustment",
};

const CASH_LABEL = {
  topup: "Top-up",
  fee_hold: "Fee on hold",
  fee_capture: "Claim fee",
  refund: "Refund",
  credit: "Credit",
};

/** Where the balance sits between the floor and the ceiling. */
function Gauge({ balance, floor, ceiling }) {
  const span = ceiling - floor;
  const pos = Math.min(100, Math.max(0, ((balance - floor) / span) * 100));
  const zero = ((0 - floor) / span) * 100;
  return (
    <div className="mt-6">
      <div className="relative h-2 rounded-full bg-neutral-100">
        <div className="absolute top-0 bottom-0 w-px bg-neutral-300" style={{ left: `${zero}%` }} />
        <div className="absolute -top-1 w-4 h-4 rounded-full bg-neutral-950 border-2 border-white shadow" style={{ left: `calc(${pos}% - 8px)` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-neutral-500 tabular-nums">
        <span>{creditText(floor)} limit</span>
        <span>$0</span>
        <span>{creditText(ceiling)} pause</span>
      </div>
    </div>
  );
}

export default function Wallet({ setWalletBalance }) {
  const [cash, setCash] = useState(null);
  const [credits, setCredits] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    try {
      const [w, c] = await Promise.all([fetch("/api/wallet").then((r) => r.json()), fetch("/api/pool/credits").then((r) => (r.ok ? r.json() : null))]);
      setCash(w);
      setCredits(c);
      setWalletBalance?.(w.balance || 0);
    } catch {
      // keep last
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const post = async (path, body, key) => {
    setBusy(key);
    setMsg("");
    try {
      const res = await fetch(`/api/wallet/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Something went wrong.");
      await load();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy("");
    }
  };

  if (loading) {
    return (
      <div className="gutter py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-neutral-400" />
      </div>
    );
  }

  const payments = !!cash?.paymentsEnabled;
  const pass = !!cash?.hasFoundingPass;
  const bal = credits?.balanceCents || 0;
  const onHold = (credits?.ledger || []).reduce((a, t) => a + (t.type === "hold" ? -t.amount : t.type === "release" ? -t.amount : 0), 0);

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Credits</h1>
      <p className="mt-2 text-[15px] text-neutral-500 max-w-[60ch]">Earn credits when founders claim your seats. Spend them on any tool on SoloSaaS. Credits can't be cashed out.</p>

      <div className="mt-10 grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5">
        {/* Credits */}
        <section className="rounded-2xl border border-neutral-200 p-6 sm:p-7">
          <div className="text-sm text-neutral-500">Credit balance</div>
          <div className={`mt-2 text-5xl font-semibold tracking-[-0.03em] tabular-nums ${bal < 0 ? "text-neutral-950" : ""}`}>{creditText(bal)}</div>
          {onHold > 0 && <div className="mt-1 text-sm text-neutral-500">{creditText(onHold)} on hold while founders check codes</div>}
          {credits && <Gauge balance={bal} floor={credits.floorCents} ceiling={credits.ceilingCents} />}
          <ul className="mt-6 space-y-2 text-sm text-neutral-600">
            <li>
              You can go down to <strong className="text-neutral-950">{creditText(credits?.floorCents)}</strong>, so you can claim before anyone claims you.
            </li>
            <li>
              At <strong className="text-neutral-950">{creditText(credits?.ceilingCents)}</strong> your seats pause until you spend some credits.
            </li>
          </ul>
          {credits?.paused && <p className="mt-4 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">Your seats are paused. Claim a tool to un-pause them.</p>}
          <Link to="/matches" className="mt-6 inline-flex h-11 px-5 items-center rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800">
            Find tools to claim
          </Link>
        </section>

        {/* Fees + Founding pass */}
        <section className="rounded-2xl bg-neutral-950 text-white p-6 sm:p-7 flex flex-col">
          <div className="text-sm text-neutral-400">Claim fees</div>
          <p className="mt-2 text-sm text-neutral-300">
            SoloSaaS charges the founder who claims 10% of the seat's value ($3 min, $19 max). Giving seats is always free.
            {!payments && <strong className="block mt-2 text-white">Fees are switched off for now: every claim is free.</strong>}
          </p>
          <div className="mt-5 pt-5 border-t border-neutral-800">
            <div className="text-sm text-neutral-400">Founding Pass</div>
            {pass ? (
              <div className="mt-2 text-lg font-semibold inline-flex items-center gap-2">
                <Check className="w-4 h-4" /> No claim fees
              </div>
            ) : (
              <>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight">$69</span>
                  <span className="text-neutral-400">once</span>
                </div>
                <p className="mt-1 text-sm text-neutral-300">No claim fees for a year.</p>
              </>
            )}
          </div>
          <div className="flex-1" />
          {!pass && (
            <button
              onClick={() => post("founding-pass", null, "pass")}
              disabled={!payments || !!busy}
              className="mt-6 h-11 rounded-lg bg-white text-neutral-950 text-sm font-medium hover:bg-neutral-200 disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed"
            >
              {payments ? "Get the Founding Pass" : "Opens soon"}
            </button>
          )}
          {payments && <div className="mt-3 text-xs text-neutral-400">Cash balance for fees: {dollars(cash?.balance)}</div>}
        </section>
      </div>

      {msg && <p className="mt-4 text-sm text-red-600">{msg}</p>}

      {/* Credit history */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold">History</h2>
        {!credits?.ledger?.length ? (
          <div className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">
            Nothing here yet. Credits you earn and spend will show up here.{" "}
            <Link to="/seats" className="text-neutral-950 underline underline-offset-2">
              Offer seats
            </Link>
          </div>
        ) : (
          <ul className="mt-4 rounded-2xl border border-neutral-200 divide-y divide-neutral-200">
            {credits.ledger.map((t) => (
              <li key={t._id} className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{t.description || CREDIT_LABEL[t.type]}</div>
                  <div className="text-xs text-neutral-500">
                    {CREDIT_LABEL[t.type]} · {day(t.at)}
                  </div>
                </div>
                <div className={`font-mono-geist text-sm shrink-0 ${t.amount > 0 ? "text-emerald-700" : "text-neutral-950"}`}>
                  {t.amount > 0 ? "+" : ""}
                  {creditText(t.amount)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {cash?.ledger?.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Fee history</h2>
          <ul className="mt-4 rounded-2xl border border-neutral-200 divide-y divide-neutral-200">
            {cash.ledger.map((t) => (
              <li key={t._id} className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{CASH_LABEL[t.type] || t.description || t.type}</div>
                  <div className="text-xs text-neutral-500">{day(t.at)}</div>
                </div>
                <div className={`font-mono-geist text-sm ${t.amount > 0 ? "text-emerald-700" : "text-neutral-950"}`}>
                  {t.amount > 0 ? "+" : "−"}
                  {dollars(Math.abs(t.amount))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
