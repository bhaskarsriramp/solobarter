import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowRight, Check, Clock, Coins, Heart, Layers, Loader2, Lock, Plus, ShieldCheck, X } from "lucide-react";
import { Badge, SEAT_STATUS, Sheet, creditText, monthsText } from "../components/pool";
import { Sk, SkRegion, SkPageHead, SkRow } from "../components/Skeleton";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function money(n, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  } catch {
    return `$${n}`;
  }
}

/** "Your seats": offer coupon codes for your own product, see their review status. */
export default function Seats({ startup, pool, refreshPool }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const welcome = params.get("welcome") === "1";

  const [me, setMe] = useState(null);
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planName, setPlanName] = useState("");
  const [months, setMonths] = useState(3);
  const [code, setCode] = useState(""); // the code being typed
  const [staged, setStaged] = useState([]); // seats added to the list, not yet submitted: { id, planName, months, code }
  const [rowError, setRowError] = useState("");
  const [redeemUrl, setRedeemUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false); // review the seats before they're sent
  const [cancelling, setCancelling] = useState(null); // a seat, or "all", waiting for confirmation
  const [cancelBusy, setCancelBusy] = useState(false);
  const [manual, setManual] = useState({ name: "Pro", monthlyPrice: "", currency: "USD" });
  const [manualBusy, setManualBusy] = useState(false);
  const [manualError, setManualError] = useState("");

  // For founders whose paid plan we couldn't read: save the plan they type in.
  const saveManualPlan = async (e) => {
    e.preventDefault();
    setManualBusy(true);
    setManualError("");
    try {
      const r = await fetch("/api/pool/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manual),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Couldn't save the plan.");
      setPlanName(d.plans?.[0]?.name || "");
      await load();
    } catch (err) {
      setManualError(err.message);
    } finally {
      setManualBusy(false);
    }
  };

  const load = async () => {
    try {
      const [m, s] = await Promise.all([fetch("/api/pool/me").then((r) => r.json()), fetch("/api/pool/seats").then((r) => r.json())]);
      setMe(m);
      setSeats(Array.isArray(s) ? s : []);
      setPlanName((cur) => cur || m.plans?.[0]?.name || "");
    } catch {
      // keep last
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const plan = me?.plans?.find((p) => p.name === planName);
  const valueOf = (name, m) => {
    const p = me?.plans?.find((x) => x.name === name);
    return p ? Math.round(p.monthlyPrice * m * 100) : 0;
  };
  const totalValue = useMemo(() => staged.reduce((a, s) => a + valueOf(s.planName, s.months), 0), [staged, me]);

  /** Put the typed code in the list with the chosen plan and length; keep plan/length for the next one. */
  const addSeat = () => {
    const c = code.trim();
    setRowError("");
    if (!c || !plan) return;
    if (staged.some((s) => s.code === c)) return setRowError("That code is already in the list.");
    setStaged((cur) => [...cur, { id: `${Date.now()}-${cur.length}`, planName, months, code: c }]);
    setCode("");
    setAdded(0);
  };
  const removeStaged = (id) => setStaged((cur) => cur.filter((s) => s.id !== id));

  const submit = (e) => {
    e.preventDefault();
    if (!staged.length) return;
    setError("");
    setConfirmOpen(true);
  };

  const send = async () => {
    setBusy(true);
    setError("");
    setAdded(0);
    try {
      const res = await fetch("/api/pool/seats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seats: staged.map(({ planName: p, months: m, code: c }) => ({ planName: p, months: m, code: c })), redeemUrl }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Couldn't add these seats.");
      setAdded(d.added);
      setConfirmOpen(false);
      setStaged([]);
      await load();
      refreshPool?.();
    } catch (err) {
      setError(err.message);
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  // Seats can't be edited once submitted, only cancelled (after a confirmation).
  const cancelSeats = async () => {
    setCancelBusy(true);
    try {
      if (cancelling === "all") await fetch("/api/pool/seats/cancel-all", { method: "POST" });
      else await fetch(`/api/pool/seats/${cancelling._id}`, { method: "DELETE" });
      await load();
      refreshPool?.();
    } finally {
      setCancelBusy(false);
      setCancelling(null);
    }
  };

  if (loading) {
    return (
      <SkRegion label="Loading your seats" className="gutter py-10 sm:py-14">
        <SkPageHead wide />
        <div className="mt-6 flex flex-wrap gap-2">
          {[0, 1, 2].map((i) => <Sk key={i} className="h-8 w-24" rounded="rounded-full" />)}
        </div>
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 items-start">
          <div className="rounded-2xl border border-neutral-200 p-5 sm:p-7">
            <Sk className="h-5 w-28" />
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px] gap-3">
              <Sk className="h-11 w-full" rounded="rounded-lg" />
              <Sk className="h-11 w-full" rounded="rounded-lg" />
            </div>
            <Sk className="mt-3 h-11 w-full" rounded="rounded-lg" />
            <Sk className="mt-4 h-10 w-32" rounded="rounded-lg" />
            <Sk className="mt-6 h-11 w-full" rounded="rounded-lg" />
          </div>
          <div className="space-y-6">
            <div className="rounded-2xl border border-neutral-100 bg-[#f9f9f9] p-5 sm:p-7">
              <Sk className="h-5 w-36" />
              <div className="mt-4 space-y-2.5">
                <Sk className="h-3.5 w-11/12" />
                <Sk className="h-3.5 w-4/5" />
                <Sk className="h-3.5 w-3/4" />
              </div>
            </div>
            <div>
              <Sk className="h-5 w-28" />
              <div className="mt-3 space-y-2">
                <SkRow logo={false} />
                <SkRow logo={false} />
              </div>
            </div>
          </div>
        </div>
      </SkRegion>
    );
  }

  const counts = seats.reduce((a, s) => ((a[s.status] = (a[s.status] || 0) + 1), a), {});
  const verified = !!me?.verified;
  const noPlans = !me?.plans?.length;

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      {welcome && (
        <div className="mb-8 rounded-2xl bg-neutral-950 text-white px-5 py-5 sm:px-7 sm:py-6">
          <div className="text-sm text-neutral-400">Welcome to SoloSaaS</div>
          <div className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight">One last step: offer a seat of {startup?.name || "your product"}</div>
          <p className="mt-2 text-sm text-neutral-300 max-w-[60ch]">
            A seat is a coupon code or invite link for your paid plan. Founders claim seats with credits, and you spend the credits you earn on any tool here.
          </p>
        </div>
      )}

      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Your seats</h1>
      <p className="mt-2 text-[15px] text-neutral-500 max-w-[62ch]">
        Each seat is one code for your paid plan. When a founder claims one, you earn its value in credits to spend on any tool on SoloSaaS.
      </p>

      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        {[
          ["approved", "Live"],
          ["pending", "In review"],
          ["claimed", "Claimed"],
        ].map(([k, label]) => (
          <span key={k} className="px-3 py-1.5 rounded-full border border-neutral-200 text-neutral-600">
            <span className="font-semibold text-neutral-950 tabular-nums">{counts[k] || 0}</span> {label}
          </span>
        ))}
        {added > 0 && (
          <span className="px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> {added} {added === 1 ? "seat" : "seats"} submitted. We'll email you once verified.
          </span>
        )}
        {me?.wantCount > 0 && (
          <span className="px-3 py-1.5 rounded-full border border-rose-200 bg-rose-50 text-rose-700 inline-flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 fill-current" /> {me.wantCount} {me.wantCount === 1 ? "founder wants" : "founders want"} your seats
          </span>
        )}
        {pool?.paused && (
          <span className="px-3 py-1.5 rounded-full border border-amber-200 bg-amber-50 text-amber-900">
            Paused: your balance reached {creditText(pool.ceilingCents)}. Spend credits to un-pause.
          </span>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 items-start">
        {/* Add seats */}
        <form onSubmit={submit} className="rounded-2xl border border-neutral-200 p-5 sm:p-7">
          <h2 className="text-lg font-semibold">Add seats</h2>

          {!verified ? (
            <p className="mt-3 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
              Sign in with your email at @{startup?.domain} to offer seats.
            </p>
          ) : noPlans ? (
            <div className="mt-4">
              <p className="text-sm text-neutral-600 leading-relaxed">
                We couldn't read a paid plan on your website. Add the plan you'll offer seats for; we'll confirm the price when we verify your codes.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px_96px] gap-3">
                <label className="block">
                  <span className="text-sm font-medium">Plan name</span>
                  <input
                    value={manual.name}
                    onChange={(e) => setManual({ ...manual, name: e.target.value })}
                    placeholder="Pro"
                    className="mt-1.5 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Monthly price</span>
                  <input
                    value={manual.monthlyPrice}
                    onChange={(e) => setManual({ ...manual, monthlyPrice: e.target.value })}
                    inputMode="decimal"
                    placeholder="29"
                    className="mt-1.5 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Currency</span>
                  <select
                    value={manual.currency}
                    onChange={(e) => setManual({ ...manual, currency: e.target.value })}
                    className="mt-1.5 w-full h-11 rounded-lg border border-neutral-300 bg-white px-2.5 text-sm focus:border-neutral-950 outline-none"
                  >
                    {["USD", "INR", "EUR", "GBP"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              {manualError && <p className="mt-3 text-sm text-red-600">{manualError}</p>}
              <button
                type="button"
                onClick={saveManualPlan}
                disabled={manualBusy || !manual.name.trim() || !manual.monthlyPrice}
                className="mt-4 h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center gap-2 disabled:bg-neutral-200 disabled:text-neutral-400"
              >
                {manualBusy && <Loader2 className="w-4 h-4 animate-spin" />} Save plan and add seats
              </button>
            </div>
          ) : (
            <>
              <div className="mt-5 grid sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-sm font-medium">Plan</span>
                  <select
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    className="mt-1.5 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 outline-none"
                  >
                    {me.plans.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} · {money(p.monthlyPrice, p.currency)}/mo
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Length</span>
                  <select
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="mt-1.5 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 outline-none"
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {monthsText(m)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block mt-4">
                <span className="text-sm font-medium">Code or invite link</span>
                <span className="block text-xs text-neutral-500 mt-0.5">One code per seat. It must give {monthsText(months)} of {planName || "the plan"}.</span>
                <div className="mt-1.5 flex gap-2">
                  <input
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setRowError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSeat();
                      }
                    }}
                    placeholder="LAUNCH-3M-7KQ2"
                    className="min-w-0 flex-1 h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-mono-geist focus:border-neutral-950 outline-none"
                  />
                  <button
                    type="button"
                    onClick={addSeat}
                    disabled={!code.trim() || !plan}
                    className="h-11 px-4 rounded-lg border border-neutral-950 bg-white text-sm font-medium hover:bg-neutral-50 inline-flex items-center gap-1.5 shrink-0 disabled:border-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                {rowError && <span className="mt-1.5 block text-xs text-red-600">{rowError}</span>}
              </label>

              {staged.length > 0 && (
                <div className="mt-4">
                  <div className="text-xs font-medium text-neutral-500">Ready to submit</div>
                  <ul className="mt-1.5 rounded-xl border border-neutral-200 divide-y divide-neutral-100">
                    {staged.map((x) => (
                      <li key={x.id} className="flex items-center gap-3 px-3 py-2.5">
                        <code className="font-mono-geist text-sm truncate min-w-0 flex-1">{x.code}</code>
                        <span className="text-xs text-neutral-500 whitespace-nowrap">
                          {x.planName} · {monthsText(x.months)}
                        </span>
                        <span className="text-xs font-semibold tabular-nums whitespace-nowrap w-12 text-right">{creditText(valueOf(x.planName, x.months))}</span>
                        <button
                          type="button"
                          onClick={() => removeStaged(x.id)}
                          className="p-1 rounded-md text-neutral-400 hover:text-red-600 hover:bg-red-50"
                          aria-label={`Remove ${x.code}`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <label className="block mt-4">
                <span className="text-sm font-medium">Where to redeem</span>
                <span className="text-xs text-neutral-500"> (optional)</span>
                <input
                  value={redeemUrl}
                  onChange={(e) => setRedeemUrl(e.target.value)}
                  placeholder={`${startup?.domain || "yourapp.com"}/redeem`}
                  className="mt-1.5 w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 outline-none"
                />
              </label>

              <div className="mt-5 rounded-xl bg-neutral-50 border border-neutral-200 px-4 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-neutral-600">
                  {staged.length} {staged.length === 1 ? "seat" : "seats"}
                </span>
                <span className="font-semibold tabular-nums">You can earn {creditText(totalValue)}</span>
              </div>

              {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
              <div className="mt-4 flex gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-3 text-[13px] leading-relaxed text-emerald-900">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  We verify each code by hand and <strong className="font-semibold">never redeem or use it ourselves</strong>. Once confirmed, your seats
                  become visible to founders, usually within 4 hours.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy || !staged.length}
                className="mt-5 w-full h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} {staged.length > 1 ? "Submit seats for review" : "Submit seat for review"}
              </button>
              <p className="mt-3 text-xs text-neutral-500 leading-relaxed">
                Codes are stored encrypted and shown only to the founder who claims them. Offer about as many seats as you'd like to spend on other tools.
              </p>
            </>
          )}
        </form>

        {/* How it works + list. Once a founder has submitted seats, their list comes first. */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl bg-[#f9f9f9] border border-neutral-100 p-5 sm:p-7">
            <h2 className="text-lg font-semibold">How seats work</h2>
            <ol className="mt-4 space-y-3.5 text-sm text-neutral-700">
              {[
                [Layers, "Add codes", "One code per seat, any length from 1 to 12 months."],
                [Clock, "We verify them by hand", "Without redeeming them, usually within 4 hours. Then they show on your card for every founder."],
                [Coins, "Earn credits", "When a founder confirms your code works (or after 48 hours), the seat's value lands in your credits."],
                [ArrowRight, "Spend on any tool", `Claim other startups with your credits. You can start before you earn, down to ${creditText(pool?.floorCents ?? -20000)}.`],
              ].map(([Icon, t, b]) => (
                <li key={t} className="flex gap-3">
                  <span className="w-7 h-7 rounded-lg bg-white border border-neutral-200 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span>
                    <span className="font-medium text-neutral-950">{t}.</span> {b}
                  </span>
                </li>
              ))}
            </ol>
            {welcome && (
              <button onClick={() => navigate("/explore")} className="mt-5 text-sm text-neutral-500 underline underline-offset-2 hover:text-neutral-950">
                Skip for now and look around
              </button>
            )}
          </div>

          <section className={seats.length ? "order-first" : ""}>
            <h2 className="text-lg font-semibold">Your seats</h2>
            {seats.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-neutral-300 px-6 py-10 text-center text-sm text-neutral-500">No seats yet. Add your first code to get started.</div>
            ) : (
              <ul className="mt-3 rounded-2xl border border-neutral-200 divide-y divide-neutral-200">
                {seats.map((s) => (
                  <li key={s._id} className="flex items-center gap-3 px-4 py-3">
                    <span className="font-mono-geist text-sm text-neutral-500 w-[72px] shrink-0">••••{s.hint}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">
                        {s.plan.name} · {monthsText(s.months)}
                      </div>
                      <div className="text-xs text-neutral-500 truncate">
                        {creditText(s.valueCents)} credits{s.status === "rejected" && s.rejectReason ? ` · ${s.rejectReason}` : ""}
                      </div>
                    </div>
                    <Badge status={s.status} map={SEAT_STATUS} />
                    {s.status === "claimed" && s.claimId ? (
                      <Link to={`/claims/${s.claimId}`} className="text-xs text-neutral-500 underline underline-offset-2 hover:text-neutral-950">
                        View
                      </Link>
                    ) : (
                      <button onClick={() => setCancelling(s)} className="text-xs font-medium text-neutral-500 hover:text-red-600 underline-offset-2 hover:underline">
                        {s.status === "rejected" ? "Remove" : "Cancel"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {seats.some((s) => ["pending", "approved"].includes(s.status)) && (
              <div className="mt-3 flex items-center justify-between gap-3 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Submitted seats can't be edited, only cancelled.
                </span>
                <button onClick={() => setCancelling("all")} className="font-medium hover:text-red-600 hover:underline underline-offset-2">
                  Cancel all seats
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
      {/* Review before sending: read-only, explains manual checks and that seats can't be edited later. */}
      <Sheet open={confirmOpen} onClose={() => !busy && setConfirmOpen(false)} label="Confirm your seats" wide>
        <h2 className="text-xl font-semibold tracking-tight pr-8">Confirm your {staged.length === 1 ? "seat" : "seats"}</h2>
        <p className="mt-1.5 text-sm text-neutral-500">Check everything below. Once submitted, seats can't be edited, only cancelled.</p>
        <ul className="mt-5 rounded-xl border border-neutral-200 divide-y divide-neutral-100">
          {staged.map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-3.5 py-2.5">
              <code className="font-mono-geist text-sm truncate min-w-0 flex-1">{x.code}</code>
              <span className="text-xs text-neutral-500 whitespace-nowrap">
                {x.planName} · {monthsText(x.months)}
              </span>
              <span className="text-sm font-semibold tabular-nums w-14 text-right">{creditText(valueOf(x.planName, x.months))}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2.5 flex items-center justify-between text-sm">
          <span className="text-neutral-500">{redeemUrl ? `Redeem at ${redeemUrl}` : "No redeem link"}</span>
          <span className="font-semibold tabular-nums">You can earn {creditText(totalValue)}</span>
        </div>
        <ul className="mt-5 space-y-2.5 text-sm text-neutral-700">
          {[
            [ShieldCheck, "We verify each code by hand, to confirm it gives the plan and length shown. We never redeem or use your codes ourselves."],
            [Clock, "Verified seats become visible to founders, usually within 4 hours. We'll email you."],
            [Lock, "After you submit, seats can't be edited. You can cancel any seat nobody has claimed."],
          ].map(([Icon, t]) => (
            <li key={t} className="flex gap-2.5">
              <Icon className="w-4 h-4 mt-0.5 shrink-0 text-neutral-500" /> {t}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2">
          <button onClick={() => setConfirmOpen(false)} disabled={busy} className="h-11 flex-1 rounded-lg border border-neutral-300 text-sm font-medium hover:border-neutral-950">
            Back to edit
          </button>
          <button onClick={send} disabled={busy} className="h-11 flex-1 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2 disabled:opacity-60">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Confirm & submit
          </button>
        </div>
      </Sheet>

      {/* Cancelling a seat (or all of them) delists it; say what that means before doing it. */}
      <Sheet open={!!cancelling} onClose={() => !cancelBusy && setCancelling(null)} label="Cancel seats">
        {cancelling && (() => {
          const all = cancelling === "all";
          const liveNow = seats.filter((x) => x.status === "approved").length;
          const lastLive = all ? liveNow > 0 : cancelling.status === "approved" && liveNow === 1;
          const isRejected = !all && cancelling.status === "rejected";
          return (
            <>
              <div className="w-11 h-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-tight">
                {all ? "Cancel all your seats?" : isRejected ? "Remove this seat?" : "Cancel this seat?"}
              </h2>
              {!all && (
                <p className="mt-2 font-mono-geist text-sm text-neutral-500">
                  ••••{cancelling.hint} · {cancelling.plan?.name} · {monthsText(cancelling.months)}
                </p>
              )}
              <ul className="mt-4 space-y-2.5 text-sm text-neutral-700">
                {isRejected ? (
                  <li>It wasn't accepted, so no founder can see it. It will be removed from your list.</li>
                ) : (
                  <>
                    <li>{all ? "Every seat nobody has claimed" : "This seat"} will be delisted straight away. Founders won't see or claim {all ? "them" : "it"}.</li>
                    {cancelling.status === "pending" && !all && <li>It hasn't been verified yet, so it simply won't be reviewed.</li>}
                    {lastLive && (
                      <li className="font-medium text-red-700">
                        {startup?.name || "Your startup"} will have no live seats, so it won't be listed for other founders, and you won't be able to claim new tools until you add a new seat.
                      </li>
                    )}
                    <li>Seats already claimed stay with the founders who claimed them.</li>
                    <li>This can't be undone. To offer seats again, add new codes.</li>
                  </>
                )}
              </ul>
              <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2">
                <button onClick={() => setCancelling(null)} disabled={cancelBusy} className="h-11 flex-1 rounded-lg border border-neutral-300 text-sm font-medium hover:border-neutral-950">
                  Keep {all ? "my seats" : "it"}
                </button>
                <button onClick={cancelSeats} disabled={cancelBusy} className="h-11 flex-1 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 inline-flex items-center justify-center gap-2 disabled:opacity-60">
                  {cancelBusy && <Loader2 className="w-4 h-4 animate-spin" />} {all ? "Cancel all seats" : isRejected ? "Remove" : "Cancel seat"}
                </button>
              </div>
            </>
          );
        })()}
      </Sheet>
    </div>
  );
}
