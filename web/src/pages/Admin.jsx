import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Loader2, X } from "lucide-react";
import { StartupLogo } from "../components/trade";
import { creditText, monthsText } from "../components/pool";
import { Sk, SkRegion, SkRow, SkStat, SkTable } from "../components/Skeleton";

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
const day = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const SEAT_KEYS = [
  ["approved", "live", "text-emerald-700"],
  ["pending", "review", "text-amber-700"],
  ["claimed", "claimed", "text-brand-700"],
  ["rejected", "rejected", "text-red-600"],
  ["withdrawn", "cancelled", "text-neutral-400"],
];

/** Every startup: owner, verification, website score, seats by status, credits, claims, wants. */
function StartupsTab() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    fetch("/api/admin/startups").then((r) => r.json()).then((d) => setRows(Array.isArray(d) ? d : [])).catch(() => setRows([]));
  }, []);
  if (!rows) return <SkRegion label="Loading startups" className="mt-8"><Sk className="h-6 w-36" /><SkTable cols={9} /></SkRegion>;
  const shown = rows.filter((r) => !q || `${r.name} ${r.domain} ${r.owner?.email || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Startups · {rows.length}</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, domain or email" className="h-10 w-full sm:w-72 rounded-lg border border-neutral-300 px-3 text-sm" />
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              {["Startup", "Owner", "Site", "Plans", "Seats", "Credits", "Claims", "Wants", "Joined"].map((h) => (
                <th key={h} className="px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {shown.map((r) => (
              <tr key={r._id} className="align-top">
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <StartupLogo name={r.name} src={r.logoUrl} size="w-8 h-8" />
                    <div className="min-w-0">
                      <div className="font-medium flex items-center gap-1.5">
                        {r.name}
                        {r.status !== "active" && <span className="text-[10px] px-1 rounded bg-red-50 text-red-700 border border-red-200">{r.status}</span>}
                      </div>
                      <a href={r.website || `https://${r.domain}`} target="_blank" rel="noreferrer" className="text-xs text-neutral-500 hover:underline">{r.domain}</a>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-xs">
                  <div className="text-neutral-700">{r.owner?.email || "—"}</div>
                  <div className={r.verified ? "text-emerald-700" : "text-amber-700"}>{r.verified ? "Verified" : "Not verified"}{r.owner?.role === "admin" ? " · admin" : ""}</div>
                </td>
                <td className="px-3 py-3 text-xs whitespace-nowrap">
                  {r.quality?.score != null ? (
                    <span className={r.quality.level === "good" ? "text-emerald-700" : "text-amber-700"} title={(r.quality.flags || []).join(" · ")}>
                      {r.quality.score}/100{r.quality.level === "thin" ? " · thin" : ""}
                    </span>
                  ) : (
                    <span className="text-neutral-400">—</span>
                  )}
                  {r.reported > 0 && <div className="text-red-600">{r.reported} bad codes</div>}
                </td>
                <td className="px-3 py-3 text-xs text-neutral-700">
                  {r.plans.length ? r.plans.map((p) => <div key={p.name}>{p.name} {p.currency === "USD" ? "$" : p.currency + " "}{p.monthlyPrice}/mo{p.manual ? " ✎" : ""}</div>) : <span className="text-neutral-400">none read</span>}
                </td>
                <td className="px-3 py-3 text-xs whitespace-nowrap">
                  {SEAT_KEYS.filter(([k]) => r.seats[k]).map(([k, label, cls]) => (
                    <div key={k} className={cls}>{r.seats[k]} {label}</div>
                  ))}
                  {!Object.keys(r.seats).length && <span className="text-neutral-400">none</span>}
                </td>
                <td className={`px-3 py-3 text-xs tabular-nums whitespace-nowrap ${r.creditsCents > 0 ? "text-emerald-700" : ""}`}>{creditText(r.creditsCents)}</td>
                <td className="px-3 py-3 text-xs whitespace-nowrap">{r.claimsMade} made · {r.claimsGiven} given</td>
                <td className="px-3 py-3 text-xs">{r.wants || "—"}</td>
                <td className="px-3 py-3 text-xs text-neutral-500 whitespace-nowrap">{day(r.joinedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-neutral-500">✎ = plan price typed in by the founder.</p>
    </section>
  );
}

const CLAIM_LABEL = { active: "Checking code", disputed: "Reported", done: "Done", refunded: "Refunded" };

/** Recent claims across the platform. */
function ClaimsTab() {
  const [rows, setRows] = useState(null);
  const [state, setState] = useState("");
  useEffect(() => {
    setRows(null);
    fetch(`/api/admin/claims${state ? `?state=${state}` : ""}`).then((r) => r.json()).then((d) => setRows(Array.isArray(d) ? d : [])).catch(() => setRows([]));
  }, [state]);
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Claims</h2>
        <div className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
          {[["", "All"], ["active", "Checking"], ["disputed", "Reported"], ["done", "Done"], ["refunded", "Refunded"]].map(([k, l]) => (
            <button key={k} onClick={() => setState(k)} className={`px-3 h-8 rounded-md ${state === k ? "bg-white shadow-sm font-medium" : "text-neutral-600"}`}>{l}</button>
          ))}
        </div>
      </div>
      {!rows ? (
        <SkRegion label="Loading claims"><SkTable cols={7} /></SkRegion>
      ) : !rows.length ? (
        <div className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">No claims.</div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>{["Claimed by", "From", "Seat", "Credits", "Status", "Claimed", "Settled"].map((h) => <th key={h} className="px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((c) => (
                <tr key={c._id} className="align-top">
                  <td className="px-3 py-3 text-xs"><div className="font-medium text-sm">{c.claimer?.name}</div>{c.claimer?.domain}</td>
                  <td className="px-3 py-3 text-xs"><div className="font-medium text-sm">{c.giver?.name}</div>{c.giver?.domain}</td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap">{c.plan?.name} · {monthsText(c.months)}</td>
                  <td className="px-3 py-3 text-xs tabular-nums">{creditText(c.valueCents)}</td>
                  <td className="px-3 py-3 text-xs">
                    <div className={c.state === "disputed" ? "text-amber-700 font-medium" : c.state === "refunded" ? "text-red-600" : c.state === "done" ? "text-emerald-700" : ""}>{CLAIM_LABEL[c.state]}</div>
                    {c.report && <div className="text-neutral-500">{c.report.reason}{c.report.note ? `: ${c.report.note}` : ""}</div>}
                    {c.state === "disputed" && <div className="text-neutral-500">Fix by {day(c.cureBy)}</div>}
                    {c.state === "active" && <div className="text-neutral-500">Auto-completes {day(c.reportBy)}</div>}
                  </td>
                  <td className="px-3 py-3 text-xs text-neutral-500 whitespace-nowrap">{day(c.createdAt)}</td>
                  <td className="px-3 py-3 text-xs text-neutral-500 whitespace-nowrap">{day(c.settledAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Admin() {
  const [tab, setTab] = useState("seats");
  const [stats, setStats] = useState(null);
  const [seats, setSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(true);
  const [status, setStatus] = useState("pending");
  const [selected, setSelected] = useState(new Set());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [adj, setAdj] = useState({ domain: "", amountDollars: "", note: "" });

  const load = async () => {
    setSeatsLoading(true);
    const [p, s] = await Promise.all([fetch("/api/admin/pool").then((r) => r.json()), fetch(`/api/admin/seats?status=${status}`).then((r) => r.json())]);
    setStats(p);
    setSeats(Array.isArray(s) ? s : []);
    setSeatsLoading(false);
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

      {!stats && (
        <SkRegion label="Loading stats" className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <SkStat key={i} />)}
        </SkRegion>
      )}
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

      <div className="mt-10 flex gap-1 border-b border-neutral-200 overflow-x-auto">
        {[["seats", "Seat codes"], ["startups", "Startups"], ["claims", "Claims"], ["credits", "Adjust credits"]].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`h-11 px-4 -mb-px border-b-2 text-sm whitespace-nowrap transition ${tab === k ? "border-neutral-950 text-neutral-950 font-medium" : "border-transparent text-neutral-500 hover:text-neutral-950"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "startups" && <StartupsTab />}
      {tab === "claims" && <ClaimsTab />}

      {tab === "seats" && (
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Seat codes</h2>
          <div className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
            {["pending", "approved", "rejected", "claimed", "withdrawn"].map((s) => (
              <button key={s} onClick={() => setStatus(s)} className={`px-3 h-8 rounded-md capitalize ${status === s ? "bg-white shadow-sm font-medium" : "text-neutral-600"}`}>
                {s === "withdrawn" ? "cancelled" : s}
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

        {seatsLoading && groups.length === 0 ? (
          <SkRegion label="Loading seat codes" className="mt-4 space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 p-4">
                <div className="flex items-center gap-3">
                  <Sk className="w-9 h-9" rounded="rounded-lg" />
                  <div className="flex-1"><Sk className="h-4 w-32" /><Sk className="mt-1.5 h-3 w-24" /></div>
                </div>
                <div className="mt-4 space-y-2"><SkRow logo={false} /><SkRow logo={false} /></div>
              </div>
            ))}
          </SkRegion>
        ) : groups.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">Nothing {status === "withdrawn" ? "cancelled" : status}.</div>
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
                      <span className="text-[11px] text-neutral-400 whitespace-nowrap hidden lg:inline">
                        Submitted {day(s.createdAt)}
                        {s.reviewedAt ? ` · reviewed ${day(s.reviewedAt)}` : ""}
                        {s.withdrawnAt ? ` · cancelled ${day(s.withdrawnAt)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
                {list[0]?.redeemUrl && <div className="px-4 py-2 text-xs text-neutral-500 border-t border-neutral-100">Redeem at {list[0].redeemUrl}</div>}
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {tab === "credits" && (
      <section className="mt-8 max-w-xl">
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
      )}
    </div>
  );
}
