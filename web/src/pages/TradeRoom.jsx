import React, { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, ArrowLeftRight, ArrowUpRight, Check, Copy, Loader2, Lock, X } from "lucide-react";
import { STEPS, StartupLogo, stepIndex, timeLeft, tradeStatus } from "../components/trade";

const money = (n) => (n ? `$${Math.round(n)}` : null);

function Stepper({ state }) {
  const at = stepIndex(state);
  const closed = state === "cancelled" || state === "banned";
  return (
    <ol className="flex items-center gap-2 overflow-x-auto pb-1">
      {STEPS.map((s, i) => {
        const done = !closed && i < at;
        const now = !closed && i === at;
        return (
          <li key={s} className="flex items-center gap-2 shrink-0">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-medium ${
                done ? "bg-brand-600 text-white" : now ? "border-2 border-brand-600 text-brand-600" : "border border-neutral-300 text-neutral-400"
              }`}
            >
              {done ? <Check className="w-3 h-3" strokeWidth={3} /> : i + 1}
            </span>
            <span className={`text-sm ${done || now ? "text-neutral-950" : "text-neutral-400"}`}>{s}</span>
            {i < STEPS.length - 1 && <span className="w-6 h-px bg-neutral-300" />}
          </li>
        );
      })}
    </ol>
  );
}

function CodeForm({ domain, onSubmit, busy, error, cta = "Add code", note, plan = "Pro", length = "3 months" }) {
  const [code, setCode] = useState("");
  const [url, setUrl] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const ready = code.trim().length >= 3 && confirmed;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSubmit({ code: code.trim(), redeemUrl: url.trim(), confirmed });
      }}
      noValidate
      className="space-y-4"
    >
      <div>
        <label htmlFor="code" className="text-sm font-medium">Coupon code or invite link</label>
        <input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. SOLOSAAS-SWAP"
          className="mt-2 w-full h-11 px-3.5 rounded-lg border border-neutral-300 font-mono-geist text-sm focus:outline-none focus:border-brand-600"
        />
      </div>
      <div>
        <label htmlFor="url" className="text-sm font-medium">Where to redeem it <span className="text-neutral-400 font-normal">(optional)</span></label>
        <input
          id="url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={`https://${domain}/pricing`}
          className="mt-2 w-full h-11 px-3.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-brand-600"
        />
      </div>
      <label className="flex items-start gap-3 cursor-pointer select-none">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 w-4 h-4 accent-neutral-950 shrink-0" />
        <span className="text-sm text-neutral-600">This code gives 100% off our {plan} plan for {length} and works once.</span>
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <button
          type="submit"
          disabled={!ready || busy}
          className="h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition inline-flex items-center justify-center gap-2 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} {cta}
        </button>
        {note && <span className="text-xs text-neutral-500">{note}</span>}
      </div>
      <p className="text-xs text-neutral-500">
        Not sure how to make one? <Link to="/#codes" className="underline underline-offset-2">See the 1-minute guide</Link>.
      </p>
    </form>
  );
}

function ReportDialog({ partner, onClose, onSubmit, busy }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="sheet-backdrop fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-neutral-950/40 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Report a problem">
      <div className="sheet w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white border border-neutral-200 p-6 sm:p-7 relative">
        <div className="sheet-grab" aria-hidden="true" />
        <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100" aria-label="Close">
          <X className="w-4 h-4" />
        </button>
        <h2 className="text-xl font-semibold tracking-tight pr-8">The code doesn't work?</h2>
        <p className="mt-1.5 text-sm text-neutral-500">{partner} gets 24 hours to send a working one. If they don't, they're removed.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {["Expired", "Not 100% off", "Wrong plan", "Already used"].map((r) => (
            <button
              key={r}
              onClick={() => setReason(r)}
              className={`h-9 px-3.5 rounded-full text-sm border transition ${reason === r ? "bg-brand-600 text-white border-brand-600" : "border-neutral-300 text-neutral-600 hover:border-neutral-500"}`}
            >
              {r}
            </button>
          ))}
        </div>
        <textarea
          rows={2}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything to add? (optional)"
          className="mt-4 w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-brand-600 resize-none"
        />
        <div className="mt-5 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
          <button onClick={onClose} className="h-11 px-4 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Cancel</button>
          <button
            onClick={() => onSubmit({ reason, note })}
            disabled={!reason || busy}
            className="h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:bg-neutral-200 disabled:text-neutral-400 inline-flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Report
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TradeRoom({ startup }) {
  const { id } = useParams();
  const [trade, setTrade] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [reporting, setReporting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/trades/${id}`);
      if (res.ok) setTrade(await res.json());
      else if (res.status === 404 || res.status === 403) setTrade(null);
    } catch {
      // keep the last state
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (path, body, key = path) => {
    setBusy(key);
    setError("");
    try {
      const res = await fetch(`/api/trades/${id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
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
  if (!trade) {
    return (
      <div className="gutter py-24 text-center">
        <h1 className="text-xl font-semibold">This proposal isn't available</h1>
        <p className="mt-1.5 text-sm text-neutral-500">It may belong to another startup.</p>
        <Link to="/proposals" className="mt-5 inline-flex h-11 px-5 items-center rounded-lg bg-brand-600 text-white text-sm font-medium">Back to proposals</Link>
      </div>
    );
  }

  const isFrom = trade.myRole === "from";
  const me = isFrom ? trade.fromStartup : trade.toStartup;
  const partner = isFrom ? trade.toStartup : trade.fromStartup;
  const status = tradeStatus(trade);
  const myFee = isFrom ? trade.terms?.feeFrom : trade.terms?.feeTo;
  const youGet = isFrom ? trade.terms?.valueTo : trade.terms?.valueFrom;
  const youGive = isFrom ? trade.terms?.valueFrom : trade.terms?.valueTo;
  const getPlanName = (isFrom ? trade.terms?.planTo?.name : trade.terms?.planFrom?.name) || "Pro";
  const givePlanName = (isFrom ? trade.terms?.planFrom?.name : trade.terms?.planTo?.name) || "Pro";
  const ml = (m) => `${m} ${m === 1 ? "month" : "months"}`;
  const fallbackM = Math.round((trade.terms?.daysEach || 90) / 30);
  const getLength = ml((isFrom ? trade.terms?.monthsTo : trade.terms?.monthsFrom) || fallbackM);
  const giveLength = ml((isFrom ? trade.terms?.monthsFrom : trade.terms?.monthsTo) || fallbackM);

  const copy = () => {
    if (!trade.partnerCode) return;
    navigator.clipboard?.writeText(trade.partnerCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="gutter py-8 sm:py-12 text-neutral-950">
      <Link to="/proposals" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-950">
        <ArrowLeft className="w-4 h-4" /> Proposals
      </Link>

      {/* Header */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-2">
          <StartupLogo name={me?.name || startup?.name} src={me?.logoUrl} size="w-12 h-12" dark />
          <ArrowLeftRight className="w-4 h-4 text-neutral-400" />
          <StartupLogo name={partner?.name} src={partner?.logoUrl} size="w-12 h-12" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
            {me?.name} <span className="text-neutral-400 font-normal">×</span> {partner?.name}
          </h1>
          <p className={`mt-1 text-sm ${status.yourTurn ? "text-neutral-950 font-medium" : "text-neutral-500"}`}>{status.label}</p>
        </div>
      </div>

      <div className="mt-8">
        <Stepper state={trade.state} />
      </div>

      <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-10 items-start">
        {/* Action panel */}
        <section className="rounded-2xl border border-neutral-200 p-5 sm:p-7">
          {trade.state === "invited" &&
            (isFrom ? (
              <div>
                <h2 className="text-lg font-semibold">Proposal sent</h2>
                <p className="mt-1.5 text-sm text-neutral-500">
                  {partner?.name} has until {trade.deadlines?.inviteBy ? new Date(trade.deadlines.inviteBy).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "next week"} to accept.
                </p>
                <button onClick={() => act("cancel")} disabled={!!busy} className="mt-5 h-10 px-4 rounded-lg border border-neutral-300 text-sm hover:bg-neutral-50 disabled:opacity-60">
                  {busy === "cancel" ? "Withdrawing…" : "Withdraw proposal"}
                </button>
              </div>
            ) : (
              <div>
                <h2 className="text-lg font-semibold">{partner?.name} wants to swap</h2>
                <p className="mt-1.5 text-sm text-neutral-500">{getLength} of their {getPlanName} plan for {giveLength} of your {givePlanName} plan. Codes stay hidden until you both add them.</p>
                <div className="mt-5 flex flex-col sm:flex-row gap-2">
                  <button onClick={() => act("accept")} disabled={!!busy} className="h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-60 inline-flex items-center justify-center gap-2">
                    {busy === "accept" && <Loader2 className="w-4 h-4 animate-spin" />} Accept swap
                  </button>
                  <button onClick={() => act("decline")} disabled={!!busy} className="h-11 px-4 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100 disabled:opacity-60">
                    Decline
                  </button>
                </div>
              </div>
            ))}

          {["accepted", "fee_cleared", "codes_in"].includes(trade.state) && (
            <div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  [`${me?.name || "You"}`, trade.mySubmitted],
                  [`${partner?.name}`, trade.partnerSubmitted],
                ].map(([n, ok]) => (
                  <div key={n} className="rounded-xl border border-neutral-200 p-3.5">
                    <div className="text-xs text-neutral-500 truncate">{n}</div>
                    <div className={`mt-1 text-sm font-medium flex items-center gap-1.5 ${ok ? "text-neutral-950" : "text-neutral-400"}`}>
                      {ok ? <><Lock className="w-3.5 h-3.5" /> Code added</> : "Not yet"}
                    </div>
                  </div>
                ))}
              </div>
              {trade.deadlines?.codeBy && (
                <p className="mt-3 text-xs text-neutral-500">
                  {trade.mySubmitted ? `${partner?.name} has` : "You have"} {timeLeft(trade.deadlines.codeBy)} to add a code, or the swap closes.
                </p>
              )}
              <div className="mt-6 pt-6 border-t border-neutral-100">
                {trade.mySubmitted ? (
                  <div>
                    <h2 className="text-lg font-semibold">Your code is locked in</h2>
                    <p className="mt-1.5 text-sm text-neutral-500">Nobody can see it yet. Both codes unlock the moment {partner?.name} adds theirs.</p>
                  </div>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold">Add your code</h2>
                    <p className="mt-1.5 mb-5 text-sm text-neutral-500">It stays hidden from {partner?.name} until they add theirs.</p>
                    <CodeForm domain={me?.domain || startup?.domain} plan={givePlanName} length={giveLength} busy={busy === "code"} error={error} onSubmit={(b) => act("code", b, "code")} />
                  </>
                )}
              </div>
            </div>
          )}

          {["revealed", "done"].includes(trade.state) && (
            <div>
              <h2 className="text-lg font-semibold">{trade.state === "done" ? "Swap complete" : `Your ${partner?.name} code`}</h2>
              <p className="mt-1.5 text-sm text-neutral-500">{getLength} of {partner?.name} {getPlanName}. {partner?.name} got your code at the same moment.</p>
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-neutral-950 p-2 pl-4">
                <code className="flex-1 min-w-0 truncate font-mono-geist text-base sm:text-lg">{trade.partnerCode}</code>
                <button onClick={copy} className="h-10 px-3.5 rounded-lg bg-brand-600 text-white text-sm font-medium inline-flex items-center gap-1.5 shrink-0">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy"}
                </button>
              </div>
              {trade.partnerRedeemUrl && (
                <a href={trade.partnerRedeemUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline underline-offset-2">
                  Redeem on {partner?.name} <ArrowUpRight className="w-4 h-4" />
                </a>
              )}
              {trade.state === "revealed" && trade.deadlines?.reportBy && new Date(trade.deadlines.reportBy) > new Date() && (
                <div className="mt-6 pt-5 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <span className="text-neutral-500">Code not working? You have {timeLeft(trade.deadlines.reportBy)} to report it.</span>
                  <button onClick={() => setReporting(true)} className="self-start sm:self-auto font-medium underline underline-offset-2">Report a problem</button>
                </div>
              )}
            </div>
          )}

          {trade.state === "disputed" &&
            (trade.reportedByMe ? (
              <div>
                <h2 className="text-lg font-semibold">We asked {partner?.name} for a working code</h2>
                <p className="mt-1.5 text-sm text-neutral-500">
                  They have {timeLeft(trade.deadlines?.cureBy) || "24 hours"}. Their current code: <span className="font-mono-geist text-neutral-950">{trade.partnerCode}</span>
                </p>
                {trade.report?.replacedAt && <p className="mt-3 text-sm text-neutral-950">They sent a new code. Try it, then confirm.</p>}
                <button onClick={() => act("works")} disabled={!!busy} className="mt-5 h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-60">
                  The code works now
                </button>
              </div>
            ) : (
              <div>
                <h2 className="text-lg font-semibold">{partner?.name} says your code doesn't work</h2>
                <p className="mt-1.5 mb-5 text-sm text-neutral-500">
                  Reason: {trade.report?.reason || "not given"}. Send a working code within {timeLeft(trade.deadlines?.cureBy) || "24 hours"} to keep your account active.
                </p>
                {trade.report?.replacedAt ? (
                  <p className="text-sm text-neutral-950">New code sent. Waiting for {partner?.name} to confirm.</p>
                ) : (
                  <CodeForm domain={me?.domain} plan={givePlanName} length={giveLength} busy={busy === "code"} error={error} cta="Send new code" onSubmit={(b) => act("code", b, "code")} />
                )}
              </div>
            ))}

          {["cancelled", "banned"].includes(trade.state) && (
            <div>
              <h2 className="text-lg font-semibold">This swap is closed</h2>
              <p className="mt-1.5 text-sm text-neutral-500">No codes were shared. You can propose a new swap from your matches.</p>
              <Link to="/explore" className="mt-5 inline-flex h-10 px-4 items-center rounded-lg border border-neutral-300 text-sm hover:bg-neutral-50">Explore tools</Link>
            </div>
          )}

          {error && !["accepted", "fee_cleared", "codes_in", "disputed"].includes(trade.state) && <p className="mt-4 text-sm text-red-600">{error}</p>}
        </section>

        {/* Terms */}
        <aside className="rounded-2xl border border-neutral-200 divide-y divide-neutral-200 text-sm">
          <div className="p-4 sm:p-5">
            <div className="text-xs text-neutral-500">You get</div>
            <div className="mt-1 font-medium">{getLength} of {partner?.name} {getPlanName}</div>
            {money(youGet) && <div className="mt-0.5 text-xs text-neutral-500 font-mono-geist">{money(youGet)} value</div>}
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-neutral-500">You give</div>
            <div className="mt-1 font-medium">{giveLength} of {me?.name} {givePlanName}</div>
            {money(youGive) && <div className="mt-0.5 text-xs text-neutral-500 font-mono-geist">{money(youGive)} value</div>}
          </div>
          {trade.state !== "invited" && myFee > 0 && (
            <div className="p-4 sm:p-5 flex items-center justify-between">
              <span className="text-neutral-500">Your fee</span>
              <span className="font-medium">${myFee}</span>
            </div>
          )}
          <div className="p-4 sm:p-5 text-xs text-neutral-500 leading-relaxed">
            Codes are revealed to both of you at the same moment. You have 48 hours after that to report a code that doesn't work.
          </div>
        </aside>
      </div>

      {reporting && (
        <ReportDialog
          partner={partner?.name}
          busy={busy === "report"}
          onClose={() => setReporting(false)}
          onSubmit={async (b) => {
            if (await act("report", b, "report")) setReporting(false);
          }}
        />
      )}
    </div>
  );
}
