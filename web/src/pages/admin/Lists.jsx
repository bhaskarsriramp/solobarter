import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { StartupLogo } from "../../components/trade";
import { SkTable, SkRow } from "../../components/Skeleton";
import { useApi, PageHead, Chips, Badge, Table, Empty, ErrorNote, Card, BarList, num, usd, money, dateTime, ago, countryName } from "./ui";

const PAY_TONE = { success: "ok", failed: "bad", abandoned: "warn", initiated: "" };
const PAY_LABEL = { success: "Paid", failed: "Failed", abandoned: "Closed checkout", initiated: "Opened checkout" };

export function Payments() {
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const { data, error, reload } = useApi(`/payments?status=${status}&kind=${kind}`);
  const totalUsd = (data?.revenue || []).reduce((a, r) => a + r.usdCents, 0);
  return (
    <div className="space-y-5">
      <PageHead title="Payments" sub="Every Razorpay checkout: claim fees and Lifetime." />
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-neutral-200 bg-white p-4">
            <div className="text-xs text-neutral-500">Revenue (in $)</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(totalUsd)}</div>
          </div>
          {["fee", "lifetime"].map((k) => {
            const rows = data.revenue.filter((r) => r.kind === k);
            return (
              <div key={k} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <div className="text-xs text-neutral-500">{k === "fee" ? "Claim fees" : "Lifetime"}</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{rows.length ? rows.map((r) => money(r.amount, r.currency)).join(" + ") : "—"}</div>
                <div className="text-xs text-neutral-500">{num(rows.reduce((a, r) => a + r.n, 0))} paid</div>
              </div>
            );
          })}
          <div className="rounded-2xl border border-neutral-200 bg-white p-4">
            <div className="text-xs text-neutral-500">Checkouts closed without paying</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{num(data.byStatus.abandoned || 0)}</div>
            <div className="text-xs text-neutral-500">{num(data.byStatus.failed || 0)} failed</div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Chips options={[["", "All"], ["success", "Paid"], ["initiated", "Opened"], ["abandoned", "Closed"], ["failed", "Failed"]]} value={status} onChange={setStatus} />
        <Chips options={[["", "Both"], ["fee", "Claim fees"], ["lifetime", "Lifetime"]]} value={kind} onChange={setKind} />
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <SkTable cols={6} />
      ) : !data.rows.length ? (
        <Empty>No payments.</Empty>
      ) : (
        <Table head={["Founder", "What", "Amount", "Status", "Country", "Razorpay", "When"]}>
          {data.rows.map((p) => (
            <tr key={p._id}>
              <td className="px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <StartupLogo name={p.startup?.name || "?"} src={p.startup?.logoUrl} size="w-7 h-7" />
                  <div className="min-w-0">
                    <div className="text-sm truncate">{p.startup?.name || "Deleted startup"}</div>
                    {p.owner ? (
                      <Link to={`/admin/users/${p.owner._id}`} className="text-xs text-neutral-500 hover:underline">
                        {p.owner.email}
                      </Link>
                    ) : (
                      <span className="text-xs text-neutral-400">—</span>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-3 py-2.5">{p.kind === "lifetime" ? "Lifetime" : "Claim fee"}</td>
              <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">{money(p.amount, p.currency)}</td>
              <td className="px-3 py-2.5">
                <Badge tone={PAY_TONE[p.status]}>{PAY_LABEL[p.status]}</Badge>
                {p.failureReason && <div className="text-xs text-red-600 mt-0.5">{p.failureReason}</div>}
              </td>
              <td className="px-3 py-2.5 text-xs">{countryName(p.country) || "—"}</td>
              <td className="px-3 py-2.5 text-xs font-mono-geist text-neutral-500">{p.rzpPaymentId || p.rzpOrderId}</td>
              <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(p.paidAt || p.createdAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

export function Scans() {
  const { data, error, reload } = useApi("/scans");
  return (
    <div className="space-y-5">
      <PageHead title="Website checks" sub={data ? `${num(data.today)} paid checks in the last 24 hours, of a ${num(data.cap)} daily cap. Cached checks are free and not listed.` : "Every paid website check from the home page."} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <SkTable cols={5} />
      ) : !data.rows.length ? (
        <Empty>No website checks yet.</Empty>
      ) : (
        <Table head={["Website", "Result", "Signed up", "Took", "From", "When"]}>
          {data.rows.map((s) => (
            <tr key={s._id}>
              <td className="px-3 py-2.5">
                <a href={`https://${s.domain}`} target="_blank" rel="noreferrer" className="hover:underline">
                  {s.domain}
                </a>
              </td>
              <td className="px-3 py-2.5">
                <Badge tone={s.status === "done" ? "ok" : s.status === "failed" ? "bad" : "warn"}>{s.status}</Badge>
                {s.error && <div className="text-xs text-red-600 mt-0.5 max-w-xs truncate" title={s.error}>{s.error}</div>}
              </td>
              <td className="px-3 py-2.5 text-xs">{s.signedUp ? <Badge tone="ok">Yes</Badge> : <span className="text-neutral-400">No</span>}</td>
              <td className="px-3 py-2.5 text-xs tabular-nums">{s.seconds != null && s.status !== "queued" ? `${s.seconds}s` : "—"}</td>
              <td className="px-3 py-2.5 text-xs font-mono-geist text-neutral-500">{s.ip || "—"}</td>
              <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(s.createdAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

export function Emails() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const { data, error, reload } = useApi(`/emails?q=${encodeURIComponent(query)}`);
  return (
    <div className="space-y-5">
      <PageHead title="Emails" sub="Every email SoloSaaS sent.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
          className="relative w-full sm:w-72"
        >
          <Search className="w-4 h-4 absolute left-3 top-3 text-neutral-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipient" className="w-full h-10 rounded-lg border border-neutral-300 pl-9 pr-3 text-sm" />
        </form>
      </PageHead>
      {error && <ErrorNote message={error} onRetry={reload} />}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        {!data ? (
          <SkTable cols={3} />
        ) : !data.rows.length ? (
          <Empty>No emails.</Empty>
        ) : (
          <Table head={["To", "Email", "Sent"]}>
            {data.rows.map((m) => (
              <tr key={m._id}>
                <td className="px-3 py-2.5 break-all">{m.to}</td>
                <td className="px-3 py-2.5 capitalize">{String(m.template).replace(/_/g, " ")}</td>
                <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(m.sentAt)}</td>
              </tr>
            ))}
          </Table>
        )}
        <Card title="Last 30 days, by email">{data ? <BarList items={data.byTemplate.map((t) => ({ ...t, label: t.key.replace(/_/g, " ") }))} /> : null}</Card>
      </div>
    </div>
  );
}

const DOT = { ok: "bg-emerald-500", warn: "bg-amber-500", bad: "bg-red-500", admin: "bg-sky-600" };
const GROUPS = [
  ["all", "Everything"],
  ["account", "Accounts"],
  ["seats", "Seats"],
  ["claims", "Claims"],
  ["payments", "Payments"],
  ["scans", "Website checks"],
  ["admin", "Admin actions"],
];

export function Activity() {
  const { data, error, reload } = useApi("/activity");
  const [group, setGroup] = useState("all");
  const items = (data?.items || []).filter((i) => group === "all" || i.group === group);
  return (
    <div className="space-y-5">
      <PageHead title="Activity" sub="What's happening across SoloSaaS, newest first.">
        <button onClick={reload} className="h-9 px-3 rounded-lg border border-neutral-300 text-sm hover:border-neutral-950">
          Refresh
        </button>
      </PageHead>
      <Chips options={GROUPS} value={group} onChange={setGroup} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <div className="space-y-2">
          <SkRow logo={false} />
          <SkRow logo={false} />
          <SkRow logo={false} />
        </div>
      ) : !items.length ? (
        <Empty>Nothing yet.</Empty>
      ) : (
        <ol className="rounded-2xl border border-neutral-200 bg-white divide-y divide-neutral-100">
          {items.map((i, n) => (
            <li key={n} className="flex gap-3 px-4 py-3">
              <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOT[i.tone] || "bg-neutral-300"}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="text-sm break-words">
                  {i.userId ? (
                    <Link to={`/admin/users/${i.userId}`} className="hover:underline">
                      {i.text}
                    </Link>
                  ) : (
                    i.text
                  )}
                </div>
                <div className="mt-0.5 text-xs text-neutral-500" title={dateTime(i.at)}>
                  {ago(i.at)} · <span className="capitalize">{i.group}</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
