import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Loader2, X } from "lucide-react";
import { api, Confirm } from "./admin/ui";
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
export function StartupsTab() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [pending, setPending] = useState(null); // { row, action }
  const [n, setN] = useState(0);
  useEffect(() => {
    fetch("/api/admin/startups").then((r) => r.json()).then((d) => setRows(Array.isArray(d) ? d : [])).catch(() => setRows([]));
  }, [n]);
  const run = async (row, action, confirm) => {
    await api(`/startups/${row._id}/action`, { method: "POST", body: { action, confirm } });
    setN((x) => x + 1);
  };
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
              {["Startup", "Owner", "Site", "Plans", "Seats", "Credits", "Claims", "Wants", "Joined", ""].map((h) => (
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
                  {r.owner ? (
                    <Link to={`/admin/users/${r.owner._id}`} className="text-neutral-700 hover:underline">
                      {r.owner.email}
                    </Link>
                  ) : (
                    <div className="text-neutral-400">No owner</div>
                  )}
                  {r.lifetime && <div className="text-sky-700">Lifetime</div>}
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
                <td className="px-3 py-3 text-xs whitespace-nowrap">
                  {r.owner?.role !== "admin" && r.status !== "deleted" && (
                    <div className="flex flex-col items-start gap-1">
                      {r.status === "paused" ? (
                        <button onClick={() => setPending({ row: r, action: "activate" })} className="underline underline-offset-2">Activate</button>
                      ) : r.status === "active" ? (
                        <button onClick={() => setPending({ row: r, action: "pause" })} className="underline underline-offset-2">Pause</button>
                      ) : null}
                      <button onClick={() => setPending({ row: r, action: r.lifetime ? "revoke_lifetime" : "grant_lifetime" })} className="underline underline-offset-2">
                        {r.lifetime ? "Remove Lifetime" : "Grant Lifetime"}
                      </button>
                      <button onClick={() => setPending({ row: r, action: "delete" })} className="text-red-600 underline underline-offset-2">Delete</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-neutral-500">✎ = plan price typed in by the founder.</p>
      <Confirm
        open={!!pending}
        title={pending ? { pause: `Pause ${pending.row.name}?`, activate: `Activate ${pending.row.name}?`, grant_lifetime: `Grant Lifetime to ${pending.row.name}?`, revoke_lifetime: `Remove Lifetime from ${pending.row.name}?`, delete: `Delete ${pending.row.name}?` }[pending.action] : ""}
        cta={pending?.action === "delete" ? "Delete for good" : "Confirm"}
        danger={pending?.action === "delete" || pending?.action === "revoke_lifetime"}
        confirmText={pending?.action === "delete" ? pending.row.domain : ""}
        onClose={() => setPending(null)}
        onConfirm={(typed) => run(pending.row, pending.action, typed)}
      >
        {pending?.action === "pause" && "It disappears from Explore and can't claim or be claimed. Open claims carry on."}
        {pending?.action === "activate" && "It shows on SoloSaaS again and can claim."}
        {pending?.action === "grant_lifetime" && "No claim fees, up to 10 claims a month, without paying. It doesn't use up one of the 100 paid deals."}
        {pending?.action === "revoke_lifetime" && "They pay the claim fee again from their next claim."}
        {pending?.action === "delete" && (
          <>
            This can't be undone. {pending.row.owner ? `The owner's account (${pending.row.owner.email}) is deleted too. ` : ""}Its seats and credits are removed. If it had claims with other founders, its name stays on those claims; payments are kept.
          </>
        )}
      </Confirm>
    </section>
  );
}

const CLAIM_LABEL = { active: "Checking code", disputed: "Reported", done: "Done", refunded: "Refunded" };

/** Recent claims across the platform. */
export function ClaimsTab() {
  const [rows, setRows] = useState(null);
  const [state, setState] = useState("");
  const [deciding, setDeciding] = useState(null); // { claim, decision }
  const [n, setN] = useState(0);
  useEffect(() => {
    setRows(null);
    fetch(`/api/admin/claims${state ? `?state=${state}` : ""}`).then((r) => r.json()).then((d) => setRows(Array.isArray(d) ? d : [])).catch(() => setRows([]));
  }, [state, n]);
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
              <tr>{["Claimed by", "From", "Seat", "Credits", "Status", "Claimed", "Settled", ""].map((h) => <th key={h} className="px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr>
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
                  <td className="px-3 py-3 text-xs whitespace-nowrap">
                    {["active", "disputed"].includes(c.state) && (
                      <div className="flex flex-col items-start gap-1">
                        <button onClick={() => setDeciding({ claim: c, decision: "settle" })} className="underline underline-offset-2">Complete</button>
                        <button onClick={() => setDeciding({ claim: c, decision: "refund" })} className="text-red-600 underline underline-offset-2">Refund</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Confirm
        open={!!deciding}
        title={deciding?.decision === "settle" ? "Complete this claim now?" : "Refund this claim?"}
        cta={deciding?.decision === "settle" ? "Complete" : "Refund"}
        danger={deciding?.decision === "refund"}
        onClose={() => setDeciding(null)}
        onConfirm={async () => {
          await api(`/claims/${deciding.claim._id}/${deciding.decision}`, { method: "POST" });
          setN((x) => x + 1);
        }}
      >
        {deciding?.decision === "settle"
          ? `${deciding.claim.giver?.name} earns ${creditText(deciding.claim.valueCents)} and ${deciding.claim.claimer?.name}'s credits are spent, as if the code was confirmed.`
          : `${deciding?.claim.claimer?.name} gets their credits${" "}back (and any claim fee, into their balance). The seat is marked as not working.`}
      </Confirm>
    </section>
  );
}

/** Seat codes waiting for review (and the history of reviewed ones). */
export function SeatCodes() {
  const [seats, setSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(true);
  const [status, setStatus] = useState("pending");
  const [selected, setSelected] = useState(new Set());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const load = async () => {
    setSeatsLoading(true);
    const s = await fetch(`/api/admin/seats?status=${status}`).then((r) => r.json());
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

  return (
    <div className="text-neutral-950">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">Seat codes</h1>
          <div className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
            {["pending", "approved", "rejected", "claimed", "withdrawn"].map((s) => (
              <button key={s} onClick={() => setStatus(s)} className={`px-3 h-8 rounded-md capitalize ${status === s ? "bg-white shadow-sm font-medium" : "text-neutral-600"}`}>
                {s === "withdrawn" ? "cancelled" : s}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-sm text-neutral-500">Test every code at the startup's own checkout, the same way a customer would, and stop before paying.</p>
        {status === "pending" && (
          <ol className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700 space-y-1 list-decimal list-inside">
            <li>Open the startup's checkout ("Open checkout" on each startup below) and pick the plan shown on the seat.</li>
            <li>Apply the code. It must be accepted and give that plan for the length shown (for example Pro, 3 months, 100% off).</li>
            <li>Stop at the payment step. Never pay or finish checkout, so the code stays unused.</li>
            <li>Invite links: open in a private window and check the invite page shows the right plan, without accepting it.</li>
            <li>All good: Approve. Anything wrong: Reject with a short reason, which is emailed to the founder.</li>
          </ol>
        )}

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
                    <span className="text-xs text-neutral-500">
                      <a href={startup?.website || `https://${startup?.domain}`} target="_blank" rel="noreferrer" className="hover:underline">
                        {startup?.domain}
                      </a>
                      {" · "}
                      <a
                        href={list[0]?.redeemUrl || startup?.website || `https://${startup?.domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-neutral-950 underline underline-offset-2"
                      >
                        Open checkout ↗
                      </a>
                    </span>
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
    </div>
  );
}
