import React, { useState } from "react";
import { Link } from "react-router-dom";
import { StartupLogo } from "../../components/trade";
import { api, useApi, PageHead, Chips, Badge, Empty, ErrorNote, Confirm, Table, usd, dateOnly, ago } from "./ui";

const until = (d) => {
  const h = Math.max(0, Math.round((new Date(d) - Date.now()) / 3600e3));
  return h >= 48 ? `${Math.round(h / 24)}d` : `${h}h`;
};
const STATUS_TONE = { open: "warn", restored: "info", refunded: "bad", dismissed: "" };
const STATUS_TEXT = { open: "Open", restored: "Restored by giver", refunded: "Refunded", dismissed: "Dismissed" };

function Who({ s, label }) {
  if (!s) return <span className="text-neutral-400">Deleted startup</span>;
  return (
    <div className="flex items-center gap-2 min-w-0">
      <StartupLogo name={s.name} src={s.logoUrl} size="w-7 h-7" />
      <div className="min-w-0">
        <div className="text-sm truncate">{s.name}</div>
        <div className="text-xs text-neutral-500 truncate">
          {label}
          {s.ownerId ? (
            <>
              {" · "}
              <Link to={`/admin/users/${s.ownerId}`} className="hover:underline">
                account
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Seats reported as stopped working before the plan ended. If the giver doesn't restore access within
 * 3 days, the worker refunds the unused months by itself; a second report after "restored" waits here for you.
 */
export default function Reports() {
  const [status, setStatus] = useState("");
  const { data, error, reload } = useApi(`/lapses?status=${status}`);
  const [act, setAct] = useState(null); // { row, action }

  return (
    <div className="space-y-5">
      <PageHead
        title="Seat reports"
        sub="Seats that stopped working before their plan ended. Not restored in 3 days: refunded automatically. Reported again after the giver said it was fixed: you decide."
      />
      <Chips options={[["", "Needs a look"], ["refunded", "Refunded"], ["dismissed", "Dismissed"], ["all", "All"]]} value={status} onChange={setStatus} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <div className="h-40 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />
      ) : !data.length ? (
        <Empty>{status ? "No reports here." : "No seats reported as stopped working."}</Empty>
      ) : (
        <Table head={["Founders", "Plan", "Report", "Status", ""]}>
          {data.map((r) => {
            const live = ["open", "restored"].includes(r.lapse.status);
            return (
              <tr key={r._id} className="align-top">
                <td className="px-3 py-3 min-w-[170px]">
                  <Who s={r.claimer} label="claimed it" />
                  <div className="h-2" />
                  <Who s={r.giver} label="gave the seat" />
                  {(r.giver?.stats?.lapsed > 0 || r.giver?.stats?.reported > 0) && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {r.giver.stats.lapsed > 0 && <Badge tone="bad">{r.giver.stats.lapsed} stopped working</Badge>}
                      {r.giver.stats.reported > 0 && <Badge tone="warn">{r.giver.stats.reported} bad codes</Badge>}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <div>
                    {r.plan?.name} · {r.months} mo · {usd(r.valueCents)}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {dateOnly(r.createdAt)} to {dateOnly(r.termEndsAt)}
                  </div>
                </td>
                <td className="px-3 py-3 min-w-[220px]">
                  <div className="text-sm">{r.lapse.reason}</div>
                  {r.lapse.note && <div className="text-xs text-neutral-600 mt-0.5">"{r.lapse.note}"</div>}
                  <div className="text-xs text-neutral-400 mt-0.5">
                    {ago(r.lapse.at)}
                    {r.lapse.reports > 1 ? ` · reported ${r.lapse.reports} times` : ""}
                  </div>
                  {r.lapse.restoredAt && (
                    <div className="text-xs text-neutral-600 mt-1">
                      Giver restored {ago(r.lapse.restoredAt)}
                      {r.lapse.restoreNote ? `: "${r.lapse.restoreNote}"` : ""}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <Badge tone={STATUS_TONE[r.lapse.status]}>{STATUS_TEXT[r.lapse.status]}</Badge>
                  <div className="text-xs text-neutral-700 mt-1 tabular-nums">
                    {usd(r.refundCents)} for {r.unusedMonths} unused mo
                  </div>
                  {r.lapse.status === "open" && (
                    <div className="text-xs text-neutral-500 mt-1">
                      {r.lapse.restoreBy ? (r.overdue ? "Refunding on next run" : `Auto-refund in ${until(r.lapse.restoreBy)}`) : "Reported again: your call"}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3">
                  {live && (
                    <div className="flex flex-col gap-1.5">
                      <button onClick={() => setAct({ row: r, action: "refund" })} className="h-8 px-3 rounded-lg bg-neutral-950 text-white text-xs font-medium whitespace-nowrap">
                        Refund {usd(r.refundCents)}
                      </button>
                      <button onClick={() => setAct({ row: r, action: "dismiss" })} className="h-8 px-3 rounded-lg border border-neutral-300 text-xs font-medium whitespace-nowrap">
                        Dismiss
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}

      <Confirm
        open={!!act}
        title={act?.action === "refund" ? `Refund ${usd(act?.row.refundCents)} to ${act?.row.claimer?.name}?` : "Dismiss this report?"}
        cta={act?.action === "refund" ? "Refund" : "Dismiss"}
        danger={act?.action === "refund"}
        onClose={() => setAct(null)}
        onConfirm={async () => {
          await api(`/claims/${act.row._id}/lapse`, { method: "POST", body: { action: act.action } });
          reload();
        }}
      >
        {act?.action === "refund" ? (
          <>
            {act.row.claimer?.name} gets {usd(act.row.refundCents)} credits back for {act.row.unusedMonths} unused months, and the same amount is taken from {act.row.giver?.name}'s balance. Both are
            emailed. To pause or ban {act.row.giver?.name}, open their account afterwards.
          </>
        ) : (
          <>Use this when you checked and the seat works. No credits move, and {act?.row.claimer?.name} sees that SoloSaaS found it working.</>
        )}
      </Confirm>
    </div>
  );
}
