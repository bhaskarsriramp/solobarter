import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Circle, Search } from "lucide-react";
import { StartupLogo } from "../../components/trade";
import { useApi, PageHead, Chips, Badge, Table, ErrorNote, Empty, num, usd, ago, dur, clientText, dateOnly } from "./ui";
import { SkTable } from "../../components/Skeleton";

const FILTERS = [
  ["all", "All"],
  ["online", "Online now"],
  ["verified", "Verified"],
  ["unverified", "Not verified"],
  ["no_startup", "No startup"],
  ["paying", "Paid"],
  ["lifetime", "Lifetime"],
  ["held", "Claims paused"],
  ["inactive", "Inactive 14d+"],
  ["banned", "Banned"],
];
const SORTS = [
  ["newest", "Newest"],
  ["active", "Last active"],
  ["time", "Most time"],
  ["claims", "Most claims"],
  ["credits", "Most credits"],
];

export default function Users() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const filter = params.get("filter") || "all";
  const sort = params.get("sort") || "newest";
  const page = Number(params.get("page")) || 1;
  const [q, setQ] = useState(params.get("q") || "");
  const [debounced, setDebounced] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const set = (k, v) => {
    const p = new URLSearchParams(params);
    v && v !== "all" && v !== "newest" ? p.set(k, v) : p.delete(k);
    if (k !== "page") p.delete("page");
    setParams(p, { replace: true });
  };
  const { data, error, reload } = useApi(`/users?filter=${filter}&sort=${sort}&page=${page}&q=${encodeURIComponent(debounced)}`);

  return (
    <div className="space-y-5">
      <PageHead title="Users" sub={data ? `${num(data.total)} ${filter === "all" ? "accounts" : "matching"}` : "Every account on SoloSaaS."}>
        <div className="flex gap-2 w-full sm:w-auto">
          <label className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-3 text-neutral-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email, startup or domain" className="w-full h-10 rounded-lg border border-neutral-300 pl-9 pr-3 text-sm focus:outline-none focus:border-neutral-950" />
          </label>
          <select value={sort} onChange={(e) => set("sort", e.target.value)} className="h-10 rounded-lg border border-neutral-300 px-2 text-sm bg-white" aria-label="Sort">
            {SORTS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </PageHead>

      <Chips options={FILTERS} value={filter} onChange={(v) => set("filter", v)} counts={data?.counts} />

      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <SkTable cols={8} rows={8} />
      ) : !data.rows.length ? (
        <Empty>No accounts match.</Empty>
      ) : (
        <>
          <Table head={["Founder", "Startup", "Activity", "Seats", "Claims", "Credits", "Paid", "Joined"]}>
            {data.rows.map((u) => (
              <tr key={u._id} onClick={() => navigate(`/admin/users/${u._id}`)} className="align-top cursor-pointer hover:bg-neutral-50">
                <td className="px-3 py-3 max-w-[260px]">
                  <div className="flex items-center gap-1.5 font-medium truncate">
                    {u.online && <Circle className="w-2 h-2 shrink-0 fill-emerald-500 text-emerald-500" aria-label="Online now" />}
                    <Link to={`/admin/users/${u._id}`} onClick={(e) => e.stopPropagation()} className="truncate hover:underline">
                      {u.email}
                    </Link>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {u.role === "admin" && <Badge tone="dark">Admin</Badge>}
                    {u.status === "banned" ? <Badge tone="bad">Banned</Badge> : u.verified ? <Badge tone="ok">Verified</Badge> : <Badge tone="warn">Not verified</Badge>}
                    {u.startup?.lifetime && <Badge tone="info">Lifetime</Badge>}
                    {u.startup?.held && <Badge tone="bad">Claims paused</Badge>}
                  </div>
                </td>
                <td className="px-3 py-3">
                  {u.startup ? (
                    <div className="flex items-center gap-2 min-w-[160px]">
                      <StartupLogo name={u.startup.name} src={u.startup.logoUrl} size="w-7 h-7" />
                      <div className="min-w-0">
                        <div className="text-sm truncate">{u.startup.name}</div>
                        <div className="text-xs text-neutral-500 truncate">
                          {u.startup.domain}
                          {u.startup.status !== "active" ? ` · ${u.startup.status}` : ""}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-neutral-400">None</span>
                  )}
                </td>
                <td className="px-3 py-3 text-xs whitespace-nowrap">
                  <div className="text-neutral-800">{ago(u.lastActiveAt)}</div>
                  <div className="text-neutral-500">
                    {dur(u.activeSeconds)} · {num(u.visits)} visits · {num(u.signIns)} sign-ins
                  </div>
                  {u.client && <div className="text-neutral-400 truncate max-w-[220px]">{clientText(u.client)}</div>}
                </td>
                <td className="px-3 py-3 text-xs whitespace-nowrap">
                  {(u.seats.approved || 0) + (u.seats.claimed || 0) + (u.seats.pending || 0) ? (
                    <>
                      <div className="text-emerald-700">{num(u.seats.approved || 0)} live</div>
                      <div className="text-neutral-500">
                        {num(u.seats.pending || 0)} review · {num(u.seats.claimed || 0)} claimed
                      </div>
                    </>
                  ) : (
                    <span className="text-neutral-400">None</span>
                  )}
                </td>
                <td className="px-3 py-3 text-xs whitespace-nowrap">
                  {num(u.claimsMade)} made · {num(u.claimsGiven)} given
                </td>
                <td className={`px-3 py-3 text-xs tabular-nums whitespace-nowrap ${u.creditsCents > 0 ? "text-emerald-700" : u.creditsCents < 0 ? "text-neutral-950" : "text-neutral-400"}`}>{usd(u.creditsCents)}</td>
                <td className="px-3 py-3 text-xs tabular-nums whitespace-nowrap">{u.payments ? usd(u.paidUsdCents) : <span className="text-neutral-400">—</span>}</td>
                <td className="px-3 py-3 text-xs text-neutral-500 whitespace-nowrap">{dateOnly(u.createdAt)}</td>
              </tr>
            ))}
          </Table>
          {data.pages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-500">
                Page {data.page} of {data.pages}
              </span>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => set("page", String(page - 1))} className="h-9 px-3 rounded-lg border border-neutral-300 disabled:opacity-40">
                  Previous
                </button>
                <button disabled={page >= data.pages} onClick={() => set("page", String(page + 1))} className="h-9 px-3 rounded-lg border border-neutral-300 disabled:opacity-40">
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
