import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building,
  Layers,
  ArrowLeftRight,
} from "lucide-react";

export default function Matches({ user, startup }) {
  const navigate = useNavigate();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [proposingTrade, setProposingTrade] = useState(null);
  const [pitch, setPitch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchMatches();
  }, []);

  const fetchMatches = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/matches");
      const data = await res.json();
      if (Array.isArray(data)) setMatches(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handlePropose = async (partner) => {
    setProposingTrade(partner);
    setPitch(`Let's swap 90-day Pro plans: ${startup?.name} for ${partner.name}!`);
  };

  const submitProposal = async (e) => {
    e.preventDefault();
    if (!proposingTrade) return;

    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStartupId: proposingTrade._id,
          pitch,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to propose trade");

      setProposingTrade(null);
      navigate(`/trades/${data._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-7 h-7 text-amber-400" />
            Your Barter Matches
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Paired by mutual need: your product provides what they need, and their product accelerates your growth.
          </p>
        </div>

        {startup && !startup.verified && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Verify your domain email ({startup.domain}) to send and accept swaps.</span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-20 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Scoring bilateral barter matches...</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="py-20 text-center space-y-4 bg-slate-900/40 rounded-3xl border border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">No active matches found yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            We are continuously indexing new SaaS startups. Check back shortly or share Solo Barter with other founders!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {matches.map((m) => (
            <div
              key={m.matchId}
              className="p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-blue-500/50 flex flex-col justify-between transition-all shadow-xl space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {m.partner.logoUrl ? (
                      <img
                        src={m.partner.logoUrl}
                        alt={m.partner.name}
                        onError={(e) => (e.target.style.display = "none")}
                        className="w-10 h-10 rounded-xl object-contain bg-white/5 p-1"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-sm">
                        {m.partner.name?.slice(0, 2)}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-white text-base flex items-center gap-1.5">
                        {m.partner.name}
                        {m.partner.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                      </h3>
                      <div className="text-[11px] text-slate-400">{m.partner.domain}</div>
                    </div>
                  </div>

                  <div className="px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs">
                    {m.score}% Match
                  </div>
                </div>

                {/* AI Why Line */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
                  <strong className="text-blue-400">Why swap: </strong>
                  {m.why}
                </div>

                {/* What they offer & need */}
                <div className="text-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>They offer:</span>
                    <span className="text-slate-200 font-medium">
                      {(m.partner.offers || []).join(", ")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>They need:</span>
                    <span className="text-slate-200 font-medium">
                      {(m.partner.needs || []).join(", ")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Value & CTA */}
              <div className="pt-4 border-t border-slate-800 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="text-slate-400">90-Day Swap Value</div>
                    <div className="font-bold text-white text-sm">
                      ${m.tradeValue.youGet} <span className="text-slate-500 font-normal">for</span> ${m.tradeValue.youGive}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400">Your Fee</div>
                    <div className="font-bold text-emerald-400 text-sm">
                      {m.tradeValue.yourFee === 0 ? "FREE" : `$${m.tradeValue.yourFee}`}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handlePropose(m.partner)}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-1.5"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Propose Swap
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Propose Swap Modal */}
      {proposingTrade && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full p-6 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold text-white">Propose 90-Day Swap</h3>
                <p className="text-xs text-slate-400 mt-1">
                  with <strong>{proposingTrade.name}</strong> ({proposingTrade.domain})
                </p>
              </div>
              <button
                onClick={() => setProposingTrade(null)}
                className="text-slate-500 hover:text-white"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
                {error}
              </div>
            )}

            <form onSubmit={submitProposal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Note to Founder (Optional)
                </label>
                <textarea
                  rows={3}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1.5 text-slate-400">
                <div className="flex justify-between">
                  <span>Duration:</span>
                  <span className="text-white font-semibold">90 Days</span>
                </div>
                <div className="flex justify-between">
                  <span>You give:</span>
                  <span className="text-white">${(startup?.proPrice?.monthly || 29) * 3} value</span>
                </div>
                <div className="flex justify-between">
                  <span>You receive:</span>
                  <span className="text-white">${(proposingTrade.proPrice?.monthly || 29) * 3} value</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setProposingTrade(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/30 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Proposal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
