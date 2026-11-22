import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Circle, ClipboardCheck } from "lucide-react";
import { useApi, PageHead, Card, Stat, Segmented, ColumnChart, BarList, Funnel, ErrorNote, SkCards, num, usd, money, dur, countryName } from "./ui";
import { Sk } from "../../components/Skeleton";

const RANGES = [
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
];
const PAGE_LABEL = { home: "Home", explore: "Explore", seats: "Your seats", claims: "Claims", claim: "Claim page", credits: "Credits", admin: "Admin", account: "Sign-in", other: "Other" };

export default function Overview() {
  const [range, setRange] = useState("30d");
  const { data: d, error, reload } = useApi(`/overview?range=${range}`);
  const pool = useApi("/pool");

  return (
    <div className="space-y-6">
      <PageHead title="Overview" sub={d ? `Compared with the ${d.range.days} days before.` : "Loading…"}>
        <Segmented options={RANGES} value={range} onChange={setRange} />
      </PageHead>

      {error && <ErrorNote message={error} onRetry={reload} />}

      {d && (d.now.inReview > 0 || d.now.disputed > 0 || d.now.online > 0) && (
        <div className="flex flex-wrap gap-2">
          {d.now.online > 0 && (
            <Link to="/admin/users?filter=online" className="inline-flex items-center gap-2 h-9 px-3 rounded-full border border-emerald-200 bg-emerald-50 text-sm text-emerald-800">
              <Circle className="w-2.5 h-2.5 fill-emerald-500 text-emerald-500" /> {num(d.now.online)} online now
            </Link>
          )}
          {d.now.inReview > 0 && (
            <Link to="/admin/seats" className="inline-flex items-center gap-2 h-9 px-3 rounded-full border border-amber-200 bg-amber-50 text-sm text-amber-900">
              <ClipboardCheck className="w-4 h-4" /> {num(d.now.inReview)} seat{d.now.inReview === 1 ? "" : "s"} to review
            </Link>
          )}
          {d.now.disputed > 0 && (
            <Link to="/admin/claims" className="inline-flex items-center gap-2 h-9 px-3 rounded-full border border-red-200 bg-red-50 text-sm text-red-800">
              <AlertTriangle className="w-4 h-4" /> {num(d.now.disputed)} reported code{d.now.disputed === 1 ? "" : "s"}
            </Link>
          )}
        </div>
      )}

      {!d ? (
        <SkCards n={8} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="New accounts" value={num(d.kpis.accounts.cur)} cur={d.kpis.accounts.cur} prev={d.kpis.accounts.prev} sub={`${num(d.totals.users)} in all`} />
          <Stat label="Verified founders" value={num(d.kpis.verified.cur)} cur={d.kpis.verified.cur} prev={d.kpis.verified.prev} />
          <Stat label="Active founders" value={num(d.kpis.active.cur)} cur={d.kpis.active.cur} prev={d.kpis.active.prev} sub="opened the app" />
          <Stat label="Websites checked" value={num(d.kpis.scans.cur)} cur={d.kpis.scans.cur} prev={d.kpis.scans.prev} />
          <Stat label="Seats offered" value={num(d.kpis.seats.cur)} cur={d.kpis.seats.cur} prev={d.kpis.seats.prev} sub={`${num(d.totals.liveSeats)} live now`} />
          <Stat label="Claims" value={num(d.kpis.claims.cur)} cur={d.kpis.claims.cur} prev={d.kpis.claims.prev} sub={`${num(d.totals.claims)} in all`} />
          <Stat label="Revenue (in $)" value={usd(d.kpis.revenueUsdCents.cur)} cur={d.kpis.revenueUsdCents.cur} prev={d.kpis.revenueUsdCents.prev} />
          <Stat label="Lifetime sold" value={num(d.kpis.lifetime.cur)} cur={d.kpis.lifetime.cur} prev={d.kpis.lifetime.prev} />
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        {[
          ["accounts", "New accounts per day", num],
          ["claims", "Claims per day", num],
          ["scans", "Websites checked per day", num],
          ["revenueUsdCents", "Revenue per day (in $)", usd],
        ].map(([k, title, fmt]) => (
          <Card key={k} title={title}>
            {d ? <ColumnChart data={d.series[k]} format={fmt} label={title} /> : <Sk className="h-[190px] w-full" />}
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4">
        <Card title="Funnel" sub="All time, from a website check to a paying founder.">
          {d ? <Funnel stages={d.funnel} /> : <Sk className="h-56 w-full" />}
        </Card>
        <Card title="Revenue" sub="All time, as charged.">
          {!d ? (
            <Sk className="h-24 w-full" />
          ) : !d.revenueByCurrency.length ? (
            <p className="text-sm text-neutral-500">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {d.revenueByCurrency.map((r) => (
                <li key={r.currency} className="flex justify-between py-2.5 text-sm">
                  <span className="text-neutral-600">
                    {r.currency} · {num(r.n)} payment{r.n === 1 ? "" : "s"}
                  </span>
                  <strong className="tabular-nums">{money(r.amount, r.currency)}</strong>
                </li>
              ))}
            </ul>
          )}
          <Link to="/admin/payments" className="mt-3 inline-block text-sm font-medium underline underline-offset-2">
            All payments
          </Link>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card title="Time in the app" sub={d ? `${num(d.time.visits)} visits · ${dur(d.time.seconds)}` : ""}>
          {d ? <BarList items={d.time.pages.slice(0, 7).map((p) => ({ key: p.key, label: PAGE_LABEL[p.key] || p.key, n: p.s }))} format={dur} empty="No visits yet." /> : <Sk className="h-40 w-full" />}
        </Card>
        <Card title="Countries">{d ? <BarList items={d.audience.countries.map((c) => ({ ...c, label: countryName(c.key) }))} /> : <Sk className="h-40 w-full" />}</Card>
        <Card title="Devices">{d ? <BarList items={d.audience.devices.map((c) => ({ ...c, label: c.key[0].toUpperCase() + c.key.slice(1) }))} /> : <Sk className="h-40 w-full" />}</Card>
        <Card title="Browsers">{d ? <BarList items={d.audience.browsers} /> : <Sk className="h-40 w-full" />}</Card>
      </div>

      <Card title="Credit pool">
        {!pool.data ? (
          <Sk className="h-16 w-full" />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-xs text-neutral-500">Spent within 30 days of earning</div>
              <div className="mt-1 text-xl font-semibold">{pool.data.spendRate30 == null ? "—" : `${pool.data.spendRate30}%`}</div>
              <div className="text-xs text-neutral-500">{pool.data.spendRate30 == null ? "Needs founders who earned 30+ days ago" : `of ${pool.data.spendRateBase} · healthy above 60%`}</div>
            </div>
            <div>
              <div className="text-xs text-neutral-500">Seats</div>
              <div className="mt-1 text-xl font-semibold">{num(pool.data.seats.approved || 0)} live</div>
              <div className="text-xs text-neutral-500">{num(pool.data.seats.pending || 0)} in review · {num(pool.data.seats.claimed || 0)} claimed</div>
            </div>
            <div>
              <div className="text-xs text-neutral-500">Claims</div>
              <div className="mt-1 text-xl font-semibold">{num((pool.data.claims.active || 0) + (pool.data.claims.disputed || 0))} open</div>
              <div className="text-xs text-neutral-500">{num(pool.data.claims.done || 0)} done · {num(pool.data.claims.refunded || 0)} refunded</div>
            </div>
            <div>
              <div className="text-xs text-neutral-500">Credits held</div>
              <div className="mt-1 text-xl font-semibold">{usd(pool.data.creditsInCirculationCents)}</div>
              <div className="text-xs text-neutral-500">{num(pool.data.pausedSellers)} paused sellers · {num(pool.data.earners)} earners</div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
