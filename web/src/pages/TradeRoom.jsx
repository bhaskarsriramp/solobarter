import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Copy,
  ExternalLink,
  ShieldCheck,
  Loader2,
  ArrowRight,
  Check,
} from "lucide-react";

export default function TradeRoom({ user, startup }) {
  const { id } = useParams();
  const [trade, setTrade] = useState(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [redeemUrl, setRedeemUrl] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submittingCode, setSubmittingCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  // Report state
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState("Expired");
  const [reportNote, setReportNote] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    fetchTrade();
    const interval = setInterval(fetchTrade, 5000);
    return () => clearInterval(interval);
  }, [id]);

  const fetchTrade = async () => {
    try {
      const res = await fetch(`/api/trades/${id}`);
      const data = await res.json();
      if (res.ok) setTrade(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    try {
      const res = await fetch(`/api/trades/${id}/accept`, { method: "POST" });
      if (res.ok) fetchTrade();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmitCode = async (e) => {
    e.preventDefault();
    if (!code || !confirmed) return;

    setSubmittingCode(true);
    setError("");

    try {
      const res = await fetch(`/api/trades/${id}/code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, redeemUrl, confirmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit code");

      setCode("");
      fetchTrade();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingCode(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await fetch(`/api/trades/${id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason, note: reportNote }),
      });
      if (res.ok) {
        setReporting(false);
        fetchTrade();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingReport(false);
    }
  };

  const copyPartnerCode = () => {
    if (!trade?.partnerCode) return;
    navigator.clipboard.writeText(trade.partnerCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
      </div>
    );
  }

  if (!trade) {
    return (
      <div className="py-24 text-center text-slate-400">
        Trade not found or access denied.
      </div>
    );
  }

  const isFrom = trade.myRole === "from";
  const partner = isFrom ? trade.toStartup : trade.fromStartup;
  const isRevealed = ["revealed", "done"].includes(trade.state);

  const steps = ["Invited", "Accepted", "Codes In", "Revealed", "Done"];
  const currentStepIndex =
    trade.state === "invited"
      ? 0
      : trade.state === "accepted"
      ? 1
      : trade.state === "codes_in"
      ? 2
      : trade.state === "revealed"
      ? 3
      : trade.state === "done"
      ? 4
      : 2;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header and Lifecycle Tracker */}
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
              90-Day Barter Trade Room
            </span>
            <h1 className="text-2xl font-extrabold text-white mt-1">
              {startup?.name} <span className="text-slate-500 font-normal">⇄</span> {partner?.name}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs px-3 py-1 rounded-full font-semibold uppercase bg-slate-800 text-slate-300">
              State: {trade.state.replace("_", " ")}
            </span>
          </div>
        </div>

        {/* Progress Tracker */}
        <div className="grid grid-cols-5 gap-2 pt-2">
          {steps.map((st, i) => (
            <div key={st} className="space-y-2 text-center">
              <div
                className={`h-2 rounded-full ${
                  i <= currentStepIndex ? "bg-blue-500 shadow-sm shadow-blue-500/50" : "bg-slate-800"
                }`}
              />
              <span
                className={`text-[11px] block font-medium ${
                  i <= currentStepIndex ? "text-blue-300" : "text-slate-500"
                }`}
              >
                {st}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Trade Interaction Card */}
      <div className="p-8 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl space-y-8">
        {/* State: Invited */}
        {trade.state === "invited" && (
          <div className="space-y-6 text-center py-4">
            <h3 className="text-xl font-bold text-white">Trade Proposal Pending</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {isFrom
                ? `Waiting for ${partner.name} to accept your 90-day swap proposal.`
                : `${partner.name} has proposed to swap 90-day Pro plans with you!`}
            </p>

            {!isFrom && (
              <div className="flex justify-center gap-3">
                <button
                  onClick={handleAccept}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-md shadow-blue-600/30"
                >
                  Accept Proposal
                </button>
              </div>
            )}
          </div>
        )}

        {/* State: Accepted or Codes In */}
        {["accepted", "codes_in"].includes(trade.state) && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-start gap-3">
              <Lock className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300">
                <strong className="text-white">AES-256 Encrypted Blind Code Vault: </strong>
                Your coupon code is encrypted on entry. It will NOT be revealed to {partner.name} until both of you have submitted your codes.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400">Your Submission Status:</div>
                <div className="font-bold text-white flex items-center gap-1.5">
                  {trade.mySubmitted ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Code Submitted & Encrypted
                    </>
                  ) : (
                    <span className="text-amber-400">Awaiting your code</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400">{partner.name}'s Submission:</div>
                <div className="font-bold text-white flex items-center gap-1.5">
                  {trade.partnerSubmitted ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Code Submitted (Locked)
                    </>
                  ) : (
                    <span className="text-slate-400">Waiting for partner</span>
                  )}
                </div>
              </div>
            </div>

            {!trade.mySubmitted && (
              <form onSubmit={handleSubmitCode} className="space-y-4 pt-4 border-t border-slate-800">
                <h4 className="text-sm font-bold text-white">Enter Your 90-Day Coupon Code</h4>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Single-Use 100% Off Code
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. BARTER-90D-XYZ"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Redemption URL
                    </label>
                    <input
                      type="url"
                      placeholder={`https://${startup?.domain}/pricing`}
                      value={redeemUrl}
                      onChange={(e) => setRedeemUrl(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="confirmCode"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="rounded bg-slate-950 border-slate-700 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="confirmCode" className="text-xs text-slate-300">
                    I confirm this code grants 100% off for 90 days on our Pro plan.
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submittingCode}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/30 flex items-center justify-center gap-2"
                >
                  {submittingCode ? <Loader2 className="w-4 h-4 animate-spin" /> : "Encrypt & Submit Code"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* State: Revealed or Done */}
        {isRevealed && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-blue-500/10 to-purple-500/10 border border-emerald-500/30 text-center space-y-4">
              <Unlock className="w-8 h-8 text-emerald-400 mx-auto" />
              <div>
                <h3 className="text-xl font-black text-white">Codes Successfully Unlocked!</h3>
                <p className="text-xs text-slate-300 mt-1">
                  Both founders submitted their codes. Here is your 90-day Pro coupon for <strong>{partner.name}</strong>:
                </p>
              </div>

              {/* Revealed Code Card */}
              <div className="max-w-md mx-auto p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <code className="text-base sm:text-lg font-mono font-bold text-emerald-400">
                  {trade.partnerCode || "BARTER-PRO-REVEALED"}
                </code>
                <button
                  onClick={copyPartnerCode}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>

              {trade.partnerRedeemUrl && (
                <div>
                  <a
                    href={trade.partnerRedeemUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold"
                  >
                    Redeem on {partner.name} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            {/* 48-Hour Report Window */}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-4 border-t border-slate-800">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-400" />
                48-hour inspection period active.
              </span>
              <button
                onClick={() => setReporting(true)}
                className="text-rose-400 hover:text-rose-300 font-semibold"
              >
                Report Invalid Code
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Report Modal */}
      {reporting && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full p-6 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              Report Invalid Code
            </h3>
            <p className="text-xs text-slate-400">
              Reporting pauses the startup and gives them 24 hours to provide a working code or face a permanent domain ban.
            </p>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Reason Chip
                </label>
                <div className="flex flex-wrap gap-2">
                  {["Expired", "Not 100% off", "Wrong plan", "Already used"].map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setReportReason(r)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        reportReason === r
                          ? "bg-rose-500/20 text-rose-300 border-rose-500"
                          : "bg-slate-950 text-slate-400 border-slate-800"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReporting(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
