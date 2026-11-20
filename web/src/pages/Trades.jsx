import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, ChevronRight } from "lucide-react";
import { StartupLogo, tradeStatus } from "../components/trade";

export default function Trades({ startup }) {
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("active");

  useEffect(() => {
    let alive = true;
    fetch("/api/trades")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => alive && Array.isArray(d) && setTrades(d))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(
    () =>
      trades.map((t) => ({ t, s: tradeStatus(t), partner: t.myRole === "from" ? t.toStartup : t.fromStartup })),
    [trades]
  );
  const active = rows.filter((r) => !r.s.finished).sort((a, b) => Number(b.s.yourTurn) - Number(a.s.yourTurn));
  const past = rows.filter((r) => r.s.finished);
  const shown = tab === "active" ? active : past;
  const yourTurn = active.filter((r) => r.s.yourTurn).length;

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Proposals</h1>
      <p className="mt-2 text-[15px] text-neutral-500">
        {yourTurn > 0 ? `${yourTurn} ${yourTurn === 1 ? "swap needs" : "swaps need"} you.` : "Your swaps with other startups."}
      </p>

      <div className="mt-8 flex gap-1 border-b border-neutral-200">
        {[
          ["active", `Active${active.length ? ` · ${active.length}` : ""}`],
          ["past", `Past${past.length ? ` · ${past.length}` : ""}`],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`h-11 px-4 -mb-px border-b-2 text-sm transition ${
              tab === k ? "border-neutral-950 text-neutral-950 font-medium" : "border-transparent text-neutral-500 hover:text-neutral-950"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[76px] rounded-xl bg-neutral-50 border border-neutral-100 animate-pulse" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <div className="w-10 h-10 rounded-full bg-neutral-100 mx-auto flex items-center justify-center">
              <ArrowLeftRight className="w-4 h-4 text-neutral-500" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">{tab === "active" ? "No swaps in progress" : "No past swaps yet"}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">Propose a swap from your matches to get started.</p>
            <Link to="/matches" className="mt-5 inline-flex h-11 px-5 items-center rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800">
              See matches
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 overflow-hidden">
            {shown.map(({ t, s, partner }) => (
              <li key={t._id}>
                <Link to={`/proposals/${t._id}`} className="flex items-center gap-4 px-4 sm:px-5 py-4 hover:bg-neutral-50 transition">
                  <StartupLogo name={partner?.name} src={partner?.logoUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">
                      {startup?.name} <span className="text-neutral-400">×</span> {partner?.name}
                    </div>
                    <div className={`mt-0.5 text-sm truncate ${s.yourTurn ? "text-neutral-950" : "text-neutral-500"}`}>
                      {s.yourTurn && <span className="inline-block w-1.5 h-1.5 rounded-full bg-neutral-950 mr-2 align-middle" />}
                      {s.label}
                    </div>
                  </div>
                  <span className="hidden sm:block text-xs text-neutral-400 shrink-0">
                    {new Date(t.updatedAt || t.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
