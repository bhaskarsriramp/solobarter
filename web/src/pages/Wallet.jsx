import React, { useState, useEffect } from "react";
import { Wallet as WalletIcon, ArrowUpRight, ShieldCheck, Sparkles, Check, Loader2 } from "lucide-react";

export default function Wallet({ user, startup, walletBalance, setWalletBalance }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toppingUp, setToppingUp] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetchWallet();
  }, []);

  const fetchWallet = async () => {
    try {
      const res = await fetch("/api/wallet");
      const d = await res.json();
      setData(d);
      if (setWalletBalance) setWalletBalance(d.balance || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleTopup = async (amountDollars) => {
    setToppingUp(true);
    setMsg("");
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountDollars }),
      });
      const resData = await res.json();
      if (res.ok) {
        setMsg(`Successfully added $${amountDollars} to your wallet!`);
        fetchWallet();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setToppingUp(false);
    }
  };

  const handleFoundingPass = async () => {
    try {
      const res = await fetch("/api/wallet/founding-pass", { method: "POST" });
      if (res.ok) {
        setMsg("Founding Pass activated! Unlimited swaps with $0 fees.");
        fetchWallet();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
      </div>
    );
  }

  const balanceDollars = ((data?.balance || 0) / 100).toFixed(2);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
          <WalletIcon className="w-7 h-7 text-emerald-400" />
          Prepaid Swap Wallet
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Barter fees come out of a prepaid balance so you never have to enter a credit card for $3 at a time.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400">
          {msg}
        </div>
      )}

      {/* Balance Card & Founding Pass Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-6">
          <div className="text-xs text-slate-400">Current Wallet Balance</div>
          <div className="text-4xl font-black text-white">${balanceDollars}</div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">Quick Top-Up:</div>
            <div className="flex gap-3">
              <button
                disabled={toppingUp}
                onClick={() => handleTopup(20)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition"
              >
                + $20 Top-up
              </button>
              <button
                disabled={toppingUp}
                onClick={() => handleTopup(50)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition"
              >
                + $50 Top-up
              </button>
            </div>
          </div>

          <div className="text-[11px] text-slate-500">
            Note: Wallet balance is reserved for swap fees and does not expire.
          </div>
        </div>

        {/* Founding Pass Card */}
        <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-950/60 to-purple-950/40 border border-indigo-500/30 flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Founding Pass
            </div>
            <h3 className="text-xl font-bold text-white">Unlimited Swaps. 0% Fees.</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              $69 one-time for the first 200 startups. Swap unlimited 90-day Pro plans with 10 open invites and zero transaction fees.
            </p>
          </div>

          <div>
            {data?.hasFoundingPass ? (
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                <Check className="w-4 h-4" /> Founding Pass Active
              </div>
            ) : (
              <button
                onClick={handleFoundingPass}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md shadow-indigo-600/30"
              >
                Get Founding Pass ($69)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Ledger History */}
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-base font-bold text-white">Transaction Ledger</h3>

        {(!data?.ledger || data.ledger.length === 0) ? (
          <div className="text-xs text-slate-500 py-6 text-center">
            No transactions yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800 text-xs">
            {data.ledger.map((txn) => (
              <div key={txn._id} className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-200">{txn.description || txn.type}</div>
                  <div className="text-[10px] text-slate-500">{new Date(txn.at).toLocaleDateString()}</div>
                </div>
                <div
                  className={`font-mono font-bold ${
                    txn.amount > 0 ? "text-emerald-400" : "text-slate-300"
                  }`}
                >
                  {txn.amount > 0 ? "+" : ""}${(txn.amount / 100).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
