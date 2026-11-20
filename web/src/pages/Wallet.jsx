import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";

const dollars = (cents) => `$${((cents || 0) / 100).toFixed(2)}`;

const TXN_LABEL = {
  topup: "Top-up",
  fee_hold: "Fee on hold",
  fee_capture: "Swap fee",
  refund: "Refund",
  credit: "Credit",
};

export default function Wallet({ setWalletBalance }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    try {
      const res = await fetch("/api/wallet");
      const d = await res.json();
      setData(d);
      setWalletBalance?.(d.balance || 0);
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

  const payments = !!data?.paymentsEnabled;
  const pass = !!data?.hasFoundingPass;

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Wallet</h1>
      <p className="mt-2 text-[15px] text-neutral-500 max-w-[56ch]">Swap fees come out of this balance, so your card isn't charged a few dollars at a time.</p>

      <div className="mt-10 grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5">
        {/* Balance */}
        <section className="rounded-2xl border border-neutral-200 p-6 sm:p-7">
          <div className="text-sm text-neutral-500">Balance</div>
          <div className="mt-2 text-5xl font-semibold tracking-[-0.03em] tabular-nums">{dollars(data?.balance)}</div>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            {pass && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700">
                <Check className="w-3.5 h-3.5" /> Founding Pass
              </span>
            )}
          </div>

          <div className="mt-7 pt-6 border-t border-neutral-100">
            <div className="text-sm font-medium">Add money</div>
            <div className="mt-3 grid grid-cols-2 gap-2 max-w-sm">
              {[20, 50].map((a) => (
                <button
                  key={a}
                  onClick={() => post("topup", { amountDollars: a }, `t${a}`)}
                  disabled={!payments || !!busy}
                  className="h-11 rounded-lg border border-neutral-300 text-sm font-medium hover:bg-neutral-50 disabled:text-neutral-400 disabled:bg-neutral-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {busy === `t${a}` && <Loader2 className="w-4 h-4 animate-spin" />} ${a}
                </button>
              ))}
            </div>
            {!payments && <p className="mt-3 text-xs text-neutral-500">Top-ups open soon.</p>}
          </div>
        </section>

        {/* Founding pass */}
        <section className="rounded-2xl bg-neutral-950 text-white p-6 sm:p-7 flex flex-col">
          <div className="text-sm text-neutral-400">Founding Pass</div>
          {pass ? (
            <>
              <div className="mt-2 text-2xl font-semibold tracking-tight">You're a founding member</div>
              <p className="mt-2 text-sm text-neutral-300">Unlimited swaps with no fees, and up to 10 open proposals.</p>
            </>
          ) : (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight">$69</span>
                <span className="text-neutral-400">once</span>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm">
                {["Unlimited swaps, no fees, for life", "Up to 10 open proposals", "For the first 200 startups"].map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <Check className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={2.5} /> {t}
                  </li>
                ))}
              </ul>
              <div className="flex-1" />
              <button
                onClick={() => post("founding-pass", null, "pass")}
                disabled={!payments || !!busy}
                className="mt-7 h-11 rounded-lg bg-white text-neutral-950 text-sm font-medium hover:bg-neutral-200 disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed"
              >
                {payments ? "Get the Founding Pass" : "Opens soon"}
              </button>
            </>
          )}
        </section>
      </div>

      {msg && <p className="mt-4 text-sm text-red-600">{msg}</p>}

      {/* History */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold">History</h2>
        {!data?.ledger?.length ? (
          <div className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">
            Nothing here yet. Fees and refunds from your swaps will show up here. <Link to="/matches" className="text-neutral-950 underline underline-offset-2">See matches</Link>
          </div>
        ) : (
          <ul className="mt-4 rounded-2xl border border-neutral-200 divide-y divide-neutral-200">
            {data.ledger.map((t) => (
              <li key={t._id} className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{TXN_LABEL[t.type] || t.description || t.type}</div>
                  <div className="text-xs text-neutral-500">{new Date(t.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</div>
                </div>
                <div className={`font-mono-geist text-sm ${t.amount > 0 ? "text-emerald-700" : "text-neutral-950"}`}>
                  {t.amount > 0 ? "+" : "−"}{dollars(Math.abs(t.amount))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
