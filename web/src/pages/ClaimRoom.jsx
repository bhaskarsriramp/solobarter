import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, Copy, Flag, Loader2 } from "lucide-react";
import { StartupLogo, timeLeft } from "../components/trade";
import { Badge, CLAIM_STATUS, claimBadge, creditText, monthsText } from "../components/pool";
import { Sk, SkRegion } from "../components/Skeleton";

const REASONS = ["Code is invalid", "Code already used", "Gives the wrong plan or length", "Other"];
const LAPSE_REASONS = ["My access was removed", "Downgraded to a lower plan", "The account was closed", "Other"];
const dateText = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const monthsLeft = (n) => `${n} unused ${n === 1 ? "month" : "months"}`;

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="h-10 px-3.5 rounded-lg border border-neutral-300 bg-white text-sm font-medium hover:border-neutral-950 inline-flex items-center gap-1.5 shrink-0"
    >
      {done ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />} {done ? "Copied" : "Copy"}
    </button>
  );
}

/** One claim: the claimer sees the code and confirms or reports it; the giver can send a new code. */
export default function ClaimRoom({ refreshPool }) {
  const { id } = useParams();
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [lapsing, setLapsing] = useState(false);
  const [lapseReason, setLapseReason] = useState(LAPSE_REASONS[0]);
  const [lapseNote, setLapseNote] = useState("");
  const [restoreCode, setRestoreCode] = useState("");
  const [restoreNote, setRestoreNote] = useState("");

  const load = async () => {
    const r = await fetch(`/api/pool/claims/${id}`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setError(d.error || "Claim not found.");
    else setC(d);
  };
  useEffect(() => {
    load();
  }, [id]);

  const post = async (path, body, key) => {
    setBusy(key);
    setError("");
    try {
      const r = await fetch(`/api/pool/claims/${id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      setReporting(false);
      setLapsing(false);
      await load();
      refreshPool?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  if (!c && !error) {
    return (
      <SkRegion label="Loading claim" className="gutter py-10 sm:py-14 max-w-3xl">
        <Sk className="h-4 w-20" />
        <div className="mt-6 flex items-start gap-4">
          <Sk className="w-12 h-12 shrink-0" rounded="rounded-xl" />
          <div className="flex-1">
            <Sk className="h-8 w-[min(380px,90%)]" />
            <Sk className="mt-2.5 h-3.5 w-[min(260px,70%)]" />
          </div>
          <Sk className="h-6 w-20 shrink-0" rounded="rounded-full" />
        </div>
        <div className="mt-8 rounded-2xl border border-neutral-200 p-5 sm:p-6">
          <Sk className="h-3.5 w-20" />
          <div className="mt-3 flex gap-2">
            <Sk className="h-11 flex-1" rounded="rounded-lg" />
            <Sk className="h-11 w-24" rounded="rounded-lg" />
          </div>
          <Sk className="mt-3 h-3.5 w-48" />
        </div>
        <div className="mt-6 rounded-2xl border border-neutral-200 p-5 sm:p-6">
          <Sk className="h-5 w-40" />
          <div className="mt-4 space-y-2.5">
            <Sk className="h-3.5 w-11/12" />
            <Sk className="h-3.5 w-4/5" />
          </div>
          <div className="mt-5 flex gap-2">
            <Sk className="h-11 w-32" rounded="rounded-lg" />
            <Sk className="h-11 w-40" rounded="rounded-lg" />
          </div>
        </div>
      </SkRegion>
    );
  }

  if (!c) {
    return (
      <div className="gutter py-24 flex flex-col items-center gap-4">
        {error ? (
          <>
            <p className="text-neutral-600">{error}</p>
            <Link to="/claims" className="text-sm underline underline-offset-2">
              Back to claims
            </Link>
          </>
        ) : null}
      </div>
    );
  }

  const isClaimer = c.role === "claimer";
  const other = isClaimer ? c.giver : c.claimer;
  const title = `${c.giver.name} ${c.plan?.name || ""} · ${monthsText(c.months)}`;

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950 max-w-3xl">
      <Link to="/claims" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-950">
        <ArrowLeft className="w-4 h-4" /> Claims
      </Link>

      <div className="mt-6 flex items-start gap-4">
        <StartupLogo name={other?.name} src={other?.logoUrl} size="w-12 h-12" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em]">{title}</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {isClaimer ? `You claimed this from ${c.giver.name}` : `${c.claimer.name} claimed one of your seats`} · {creditText(c.valueCents)} credits
          </p>
        </div>
        {claimBadge(c) !== "active" && !(isClaimer && claimBadge(c) === "done") && <Badge status={claimBadge(c)} map={CLAIM_STATUS} />}
      </div>

      {/* ── Claimer ── */}
      {isClaimer && (
        <>
          {c.code && c.state !== "refunded" && (
            <section className="mt-8 rounded-2xl border border-neutral-200 p-5 sm:p-6">
              <div className="text-sm text-neutral-500">Your code{c.replacedAt ? " (replacement)" : ""}</div>
              <div className="mt-2 flex flex-col sm:flex-row gap-2 sm:items-center">
                <code className="flex-1 min-w-0 break-all rounded-lg bg-neutral-50 border border-neutral-200 px-3.5 py-2.5 font-mono-geist text-[15px]">{c.code}</code>
                <CopyButton text={c.code} />
              </div>
              {(() => {
                const url = c.redeemUrl || c.giver.website || (c.giver.domain ? `https://${c.giver.domain}` : "");
                if (!url) return null;
                return (
                  <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                    Apply this code at checkout or when choosing a plan on{" "}
                    <a href={url} target="_blank" rel="noreferrer" className="font-medium text-brand-700 hover:underline inline-flex items-center gap-0.5 break-all">
                      {url.replace(/^https?:\/\//, "").replace(/\/$/, "")} <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </p>
                );
              })()}
            </section>
          )}

          {c.state === "active" && (
            <section className="mt-5 rounded-2xl bg-[#f9f9f9] border border-neutral-100 p-5 sm:p-6">
              <h2 className="font-semibold">Does it work?</h2>
              <p className="mt-1 text-sm text-neutral-600">
                Redeem it and check you got {monthsText(c.months)} of {c.plan?.name}. If you don't answer, it's marked as working in {timeLeft(c.reportBy)}.
              </p>
              {!reporting ? (
                <div className="mt-4 flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={() => post("works", null, "works")}
                    disabled={!!busy}
                    className="h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {busy === "works" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} It works
                  </button>
                  <button
                    onClick={() => setReporting(true)}
                    className="h-11 px-5 rounded-lg border border-neutral-300 bg-white text-sm font-medium hover:border-neutral-950 inline-flex items-center justify-center gap-2"
                  >
                    <Flag className="w-4 h-4" /> Report a problem
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm">
                    {REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="What happened? (optional)"
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm resize-y"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => post("report", { reason, note }, "report")}
                      disabled={!!busy}
                      className="h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center gap-2 disabled:opacity-60"
                    >
                      {busy === "report" && <Loader2 className="w-4 h-4 animate-spin" />} Send report
                    </button>
                    <button onClick={() => setReporting(false)} className="h-11 px-4 rounded-lg text-sm text-neutral-600 hover:text-neutral-950">
                      Cancel
                    </button>
                  </div>
                  <p className="text-xs text-neutral-500">{c.giver.name} gets 24 hours to send a working code. If they don't, your credits come back.</p>
                </div>
              )}
            </section>
          )}

          {c.state === "disputed" && (
            <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
              You reported this code ({c.report?.reason}). {c.giver.name} has {timeLeft(c.cureBy)} to send a new one. If they don't, your {creditText(c.valueCents)} come back.
            </p>
          )}
          {c.state === "done" && !c.lapse && (
            <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
              All set. Enjoy {monthsText(c.months)} of {c.plan?.name} plan
              {(() => {
                const site = c.giver.website || (c.giver.domain ? `https://${c.giver.domain}` : "");
                if (!site) return null;
                return (
                  <>
                    {" "}on{" "}
                    <a href={site} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2 break-all">
                      {site.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </a>
                  </>
                );
              })()}
              .
            </p>
          )}
          {c.lapse?.status === "open" && (
            <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
              You reported this seat stopped working ({c.lapse.reason}).{" "}
              {c.lapse.restoreBy
                ? `${c.giver.name} has ${timeLeft(c.lapse.restoreBy)} to restore your access. If they don't, you get ${creditText(c.lapse.refundCents)} credits back for the ${monthsLeft(c.lapse.unusedMonths)}.`
                : `SoloSaaS is looking into it. If your access isn't back, you get ${creditText(c.lapse.refundCents)} credits back for the ${monthsLeft(c.lapse.unusedMonths)}.`}
            </p>
          )}
          {c.lapse?.status === "restored" && (
            <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
              {c.giver.name} says your access is back{c.lapse.restoreNote ? `: "${c.lapse.restoreNote}"` : "."} Check it works. If it still doesn't, report it again below and SoloSaaS will look into it.
            </p>
          )}
          {c.lapse?.status === "refunded" && (
            <p className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-sm text-neutral-700">
              This seat stopped working, so {creditText(c.lapse.refundCents)} credits came back to you for the {monthsLeft(c.lapse.unusedMonths)}.
            </p>
          )}
          {c.lapse?.status === "dismissed" && (
            <p className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-sm text-neutral-700">
              SoloSaaS checked your report and found the seat working. Still a problem? Reply to any SoloSaaS email and we'll look again.
            </p>
          )}
          {c.canReportLapse &&
            (!lapsing ? (
              <button onClick={() => setLapsing(true)} className="mt-4 inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:text-neutral-950 underline underline-offset-2">
                <Flag className="w-3.5 h-3.5" /> {c.lapse?.status === "restored" ? "Still not working? Report it again" : `Stopped working before ${dateText(c.termEndsAt)}? Report it`}
              </button>
            ) : (
              <section className="mt-5 rounded-2xl bg-[#f9f9f9] border border-neutral-100 p-5 sm:p-6">
                <h2 className="font-semibold">Seat stopped working</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  Seats must stay active for the whole {monthsText(c.months)}.{" "}
                  {c.lapse?.status === "restored"
                    ? "SoloSaaS will look into it."
                    : `${c.giver.name} gets 3 days to restore your access. If they don't, you get credits back for the unused months (${creditText(c.lapseIfNow?.refundCents || 0)} if reported today).`}
                </p>
                <div className="mt-4 space-y-3">
                  <select value={lapseReason} onChange={(e) => setLapseReason(e.target.value)} className="w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm">
                    {LAPSE_REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <textarea
                    value={lapseNote}
                    onChange={(e) => setLapseNote(e.target.value)}
                    rows={3}
                    placeholder="What happened? (optional)"
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm resize-y"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => post("lapse", { reason: lapseReason, note: lapseNote }, "lapse")}
                      disabled={!!busy}
                      className="h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center gap-2 disabled:opacity-60"
                    >
                      {busy === "lapse" && <Loader2 className="w-4 h-4 animate-spin" />} Send report
                    </button>
                    <button onClick={() => setLapsing(false)} className="h-11 px-4 rounded-lg text-sm text-neutral-600 hover:text-neutral-950">
                      Cancel
                    </button>
                  </div>
                </div>
              </section>
            ))}
          {c.state === "refunded" && (
            <p className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-sm text-neutral-700">
              {c.giver.name} didn't send a working code in time. Your {creditText(c.valueCents)} credits are back.
            </p>
          )}
        </>
      )}

      {/* ── Giver ── */}
      {!isClaimer && (
        <>
          <section className="mt-8 rounded-2xl border border-neutral-200 p-5 sm:p-6 text-sm text-neutral-700 space-y-2">
            <div className="flex justify-between gap-4">
              <span className="text-neutral-500">Code given</span>
              <span className="font-mono-geist">••••{c.hint}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-neutral-500">You earn</span>
              <span className="font-semibold text-neutral-950">{creditText(c.valueCents)} credits</span>
            </div>
          </section>

          {c.state === "active" && (
            <p className="mt-5 rounded-xl border border-neutral-200 bg-[#f9f9f9] px-4 py-3.5 text-sm text-neutral-700">
              {c.claimer.name} is checking your code. Your credits land when they confirm, or automatically in {timeLeft(c.reportBy)}.
            </p>
          )}
          {c.state === "done" && !["open", "refunded"].includes(c.lapse?.status) && (
            <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
              +{creditText(c.valueCents)} credits landed. <Link to="/explore" className="underline underline-offset-2">Spend them on a tool</Link>. Keep this seat active until{" "}
              {dateText(c.termEndsAt)}.
            </p>
          )}
          {c.lapse?.status === "open" && (
            <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
              <h2 className="font-semibold text-amber-950">{c.claimer.name} says their seat stopped working</h2>
              <p className="mt-1 text-sm text-amber-900">
                {c.lapse.reason}
                {c.lapse.note ? `: "${c.lapse.note}"` : ""}.{" "}
                {c.lapse.restoreBy
                  ? `Restore their access within ${timeLeft(c.lapse.restoreBy)}, or ${creditText(c.lapse.refundCents)} credits for the ${monthsLeft(c.lapse.unusedMonths)} go back to them from your balance.`
                  : `SoloSaaS is looking into it. If their access isn't back, ${creditText(c.lapse.refundCents)} credits go back to them from your balance.`}
              </p>
              <input
                value={restoreCode}
                onChange={(e) => setRestoreCode(e.target.value)}
                placeholder="New code (optional)"
                className="mt-4 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-mono-geist"
              />
              <input
                value={restoreNote}
                onChange={(e) => setRestoreNote(e.target.value)}
                placeholder="Note for them (optional)"
                className="mt-2 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm"
              />
              <button
                onClick={() => post("lapse-restore", { code: restoreCode, note: restoreNote }, "restore")}
                disabled={!!busy}
                className="mt-3 h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center gap-2 disabled:opacity-60"
              >
                {busy === "restore" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Access is restored
              </button>
            </section>
          )}
          {c.lapse?.status === "restored" && (
            <p className="mt-3 text-sm text-neutral-600">You restored this seat after {c.claimer.name} reported it stopped working.</p>
          )}
          {c.lapse?.status === "refunded" && (
            <p className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-sm text-neutral-700">
              This seat stopped working with {monthsLeft(c.lapse.unusedMonths)}, so {creditText(c.lapse.refundCents)} credits went back to {c.claimer.name} from your balance.
            </p>
          )}
          {c.state === "refunded" && (
            <p className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-sm text-neutral-700">
              No working code arrived in time, so {c.claimer.name}'s credits went back to them.
            </p>
          )}
          {c.state === "disputed" && (
            <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
              <h2 className="font-semibold text-amber-950">{c.claimer.name} says the code didn't work</h2>
              <p className="mt-1 text-sm text-amber-900">
                {c.report?.reason}
                {c.report?.note ? `: "${c.report.note}"` : ""}. Send a working code within {timeLeft(c.cureBy)} or the credits go back to them.
              </p>
              <input
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="New code or invite link"
                className="mt-4 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-mono-geist"
              />
              <input
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="Where to redeem (optional)"
                className="mt-2 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm"
              />
              <button
                onClick={() => post("replace", { code: newCode, ...(newUrl ? { redeemUrl: newUrl } : {}) }, "replace")}
                disabled={!newCode.trim() || !!busy}
                className="mt-3 h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center gap-2 disabled:bg-neutral-200 disabled:text-neutral-400"
              >
                {busy === "replace" && <Loader2 className="w-4 h-4 animate-spin" />} Send new code
              </button>
            </section>
          )}
        </>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
    </div>
  );
}
