import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Loader2, X } from "lucide-react";
import { StartupLogo } from "../components/trade";
import { creditText, monthsText } from "../components/pool";

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-5">
      <div className="text-sm text-neutral-500">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-neutral-500">{hint}</div>}
    </div>
  );
}

/** Admin: review seat codes (check in the billing tool, don't redeem), watch pool health, fix balances. */
export default function Admin() {
  const [stats, setStats] = useState(null);
  const [seats, setSeats] = useState([]);
  const [status, setStatus] = useState("pending");
  const [selected, setSelected] = useState(new Set());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [adj, setAdj] = useState({ domain: "", amountDollars: "", note: "" });

  const load = async () => {
    const [p, s] = await Promise.all([fetch("/api/admin/pool").then((r) => r.json()), fetch(`/api/admin/seats?status=${status}`).then((r) => r.json())]);
    setStats(p);
    setSeats(Array.isArray(s) ? s : []);
    setSelected(new Set());
  };
  useEffect(() => {
    load();
  }, [status]);

  const groups = useMemo(() => {
    const m = new Map();
    for (const s of seats) {
      const k = s.startup?._id || "?";
      if (!m.has(k)) m.set(k, { startup: s.startup, seats: [] });
      m.get(k).seats.push(s);
    }
    return [...m.values()];
  }, [seats]);

  const toggle = (id) =>
    setSelected((cur) => {
      const n = new Set(cur);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const review = async (approve) => {
    setBusy(approve ? "approve" : "reject");
    setMsg("");
    const ids = [...selected];
    const r = await fetch("/api/admin/seats/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(approve ? { approve: ids } : { reject: ids, reason }),
    });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? `${ids.length} ${approve ? "approved" : "rejected"}. The founders were emailed.` : d.error);
    setBusy("");
    setReason("");
    load();
  };

  const adjust = async (e) => {
    e.preventDefault();
    setBusy("adjust");
    const r = await fetch("/api/admin/credits/adjust", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(adj) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? `Done. New balance: ${creditText(d.balanceCents)}` : d.error);
    setBusy("");
    if (r.ok) setAdj({ domain: "", amountDollars: "", note: "" });
    load();
  };

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Admin</h1>
      <p className="mt-2 text-[15px] text-neutral-500">Credit Pool {stats?.enabled ? "is on" : "is off"}.</p>

      {stats && (
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat
            label="Spent within 30 days"
            value={stats.spendRate30 == null ? "—" : `${stats.spendRate30}%`}
            hint={stats.spendRate30 == null ? "Needs founders who first earned 30+ days ago" : `of ${stats.spendRateBase} founders who earned · healthy above 60%`}
          />
          <Stat label="Seats" value={stats.seats.approved || 0} hint={`live · ${stats.seats.pending || 0} in review · ${stats.seats.claimed || 0} claimed`} />
          <Stat label="Claims" value={(stats.claims.active || 0) + (stats.claims.disputed || 0)} hint={`open · ${stats.claims.done || 0} done · ${stats.claims.refunded || 0} refunded`} />
          <Stat label="Credits held" value={creditText(stats.creditsInCirculationCents)} hint={`${stats.pausedSellers} paused sellers · ${stats.earners} earners`} />
        </div>
      )}

      <section className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Seat codes</h2>
          <div className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
            {["pending", "approved", "rejected", "claimed"].map((s) => (
              <button key={s} onClick={() => setStatus(s)} className={`px-3 h-8 rounded-md capitalize ${status === s ? "bg-white shadow-sm font-medium" : "text-neutral-600"}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-sm text-neutral-500">Check each code exists in the startup's billing tool and gives the plan and length shown. Don't redeem it.</p>

        {status === "pending" && selected.size > 0 && (
          <div className="mt-4 sticky top-20 z-10 rounded-xl border border-neutral-200 bg-white shadow-sm p-3 flex flex-col sm:flex-row gap-2 sm:items-center">
            <span className="text-sm font-medium px-1">{selected.size} selected</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason if rejecting (sent to founder)" className="flex-1 h-10 rounded-lg border border-neutral-300 px-3 text-sm" />
            <button onClick={() => review(true)} disabled={!!busy} className="h-10 px-4 rounded-lg bg-emerald-600 text-white text-sm font-medium inline-flex items-center gap-1.5">
              {busy === "approve" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Approve
            </button>
            <button onClick={() => review(false)} disabled={!!busy} className="h-10 px-4 rounded-lg border border-red-300 text-red-700 text-sm font-medium inline-flex items-center gap-1.5">
              {busy === "reject" ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />} Reject
            </button>
          </div>
        )}
        {msg && <p className="mt-3 text-sm text-neutral-700">{msg}</p>}

        {groups.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">Nothing {status}.</div>
        ) : (
          <div className="mt-4 space-y-4">
            {groups.map(({ startup, seats: list }) => (
              <div key={startup?._id} className="rounded-2xl border border-neutral-200 overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 bg-neutral-50 border-b border-neutral-200">
                  <StartupLogo name={startup?.name} src={startup?.logoUrl} size="w-8 h-8" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold flex items-center gap-2 flex-wrap">
                      {startup?.name}
                      {startup?.quality?.score != null && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium border ${
                            startup.quality.level === "good" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                          title="How much real product the website showed when scanned"
                        >
                          Site {startup.quality.score}/100{startup.quality.level === "thin" ? " · thin" : ""}
                        </span>
                      )}
                      {startup?.stats?.reported > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[11px] font-medium border bg-red-50 text-red-700 border-red-200">{startup.stats.reported} bad codes</span>
                      )}
                    </div>
                    <a href={startup?.website || `https://${startup?.domain}`} target="_blank" rel="noreferrer" className="text-xs text-neutral-500 hover:underline">
                      {startup?.domain}
                    </a>
                    {startup?.quality?.flags?.length > 0 && <div className="mt-0.5 text-xs text-amber-800">{startup.quality.flags.join(" · ")}</div>}
                  </div>
                  {status === "pending" && (
                    <button
                      onClick={() => setSelected((cur) => new Set([...cur, ...list.map((s) => s._id)]))}
                      className="text-xs text-neutral-600 underline underline-offset-2"
                    >
                      Select all
                    </button>
                  )}
                </div>
                <ul className="divide-y divide-neutral-100">
                  {list.map((s) => (
                    <li key={s._id} className="flex items-center gap-3 px-4 py-2.5">
                      {status === "pending" && <input type="checkbox" checked={selected.has(s._id)} onChange={() => toggle(s._id)} className="w-4 h-4 accent-neutral-950" />}
                      <code className="font-mono-geist text-sm break-all flex-1 min-w-0">{s.code}</code>
                      <button onClick={() => navigator.clipboard?.writeText(s.code)} className="p-1.5 rounded text-neutral-400 hover:text-neutral-950" aria-label="Copy code">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs text-neutral-500 whitespace-nowrap hidden sm:inline">
                        {s.plan.name} · {monthsText(s.months)} · {creditText(s.valueCents)}
                      </span>
                      {s.planManual && (
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200 whitespace-nowrap" title="The founder typed this plan and price; confirm it">
                          Price entered by founder
                        </span>
                      )}
                      {s.rejectReason && <span className="text-xs text-red-600 hidden md:inline">{s.rejectReason}</span>}
                    </li>
                  ))}
                </ul>
                {list[0]?.redeemUrl && <div className="px-4 py-2 text-xs text-neutral-500 border-t border-neutral-100">Redeem at {list[0].redeemUrl}</div>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12 max-w-xl">
        <h2 className="text-xl font-semibold">Adjust credits</h2>
        <p className="mt-1 text-sm text-neutral-500">For support only. Use a negative number to remove credits.</p>
        <form onSubmit={adjust} className="mt-4 grid sm:grid-cols-[1fr_120px] gap-2">
          <input required value={adj.domain} onChange={(e) => setAdj({ ...adj, domain: e.target.value })} placeholder="startup domain" className="h-10 rounded-lg border border-neutral-300 px-3 text-sm" />
          <input required value={adj.amountDollars} onChange={(e) => setAdj({ ...adj, amountDollars: e.target.value })} placeholder="± dollars" type="number" step="0.01" className="h-10 rounded-lg border border-neutral-300 px-3 text-sm" />
          <input value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="Note (shown in their history)" className="h-10 rounded-lg border border-neutral-300 px-3 text-sm sm:col-span-2" />
          <button disabled={busy === "adjust"} className="h-10 rounded-lg bg-neutral-950 text-white text-sm font-medium sm:col-span-2">
            Apply
          </button>
        </form>
      </section>
    </div>
  );
}
