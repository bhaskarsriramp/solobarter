import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Ticket } from "lucide-react";
import { StartupLogo } from "../components/trade";
import { Badge, CLAIM_STATUS, claimBadge, creditText, monthsText } from "../components/pool";
import { SkRegion, SkRow } from "../components/Skeleton";

/** What the founder needs to know about a claim, from their side. */
function line(c) {
  if (c.lapse === "open") {
    return c.role === "claimer" ? { text: `You reported the seat stopped working`, yourTurn: false } : { text: "Restore their access", yourTurn: true };
  }
  if (c.role === "claimer") {
    if (c.state === "active") return { text: "Check the code works", yourTurn: true };
    if (c.state === "disputed") return { text: `Waiting for a new code from ${c.giver?.name}`, yourTurn: false };
    if (c.state === "done") return { text: `You spent ${creditText(c.valueCents)}`, yourTurn: false };
    return { text: "Credits returned", yourTurn: false };
  }
  if (c.state === "active") return { text: `${c.claimer?.name} is checking your code`, yourTurn: false };
  if (c.state === "disputed") return { text: "Send a working code", yourTurn: true };
  if (c.state === "done") return { text: `You earned ${creditText(c.valueCents)}`, yourTurn: false };
  return { text: "Closed without credits", yourTurn: false };
}

export default function Claims() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("claimer");

  useEffect(() => {
    let alive = true;
    fetch("/api/pool/claims")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => alive && Array.isArray(d) && setClaims(d))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const mine = useMemo(() => claims.filter((c) => c.role === "claimer"), [claims]);
  const onMine = useMemo(() => claims.filter((c) => c.role === "giver"), [claims]);
  const shown = (tab === "claimer" ? mine : onMine).map((c) => ({ c, l: line(c) })).sort((a, b) => Number(b.l.yourTurn) - Number(a.l.yourTurn));
  const needYou = claims.filter((c) => line(c).yourTurn).length;

  return (
    <div className="gutter py-10 sm:py-14 text-neutral-950">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">Claims</h1>
      <p className="mt-2 text-[15px] text-neutral-500">{needYou > 0 ? `${needYou} ${needYou === 1 ? "claim needs" : "claims need"} you.` : "Tools you claimed, and founders who claimed your seats."}</p>

      <div className="mt-8 flex gap-1 border-b border-neutral-200 overflow-x-auto">
        {[
          ["claimer", `You claimed${mine.length ? ` · ${mine.length}` : ""}`],
          ["giver", `Your seats claimed${onMine.length ? ` · ${onMine.length}` : ""}`],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`h-11 px-4 -mb-px border-b-2 text-sm whitespace-nowrap transition ${
              tab === k ? "border-neutral-950 text-neutral-950 font-medium" : "border-transparent text-neutral-500 hover:text-neutral-950"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {loading ? (
          <SkRegion label="Loading claims" className="space-y-2">
            {[0, 1, 2].map((i) => <SkRow key={i} />)}
          </SkRegion>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <div className="w-10 h-10 rounded-full bg-neutral-100 mx-auto flex items-center justify-center">
              <Ticket className="w-4 h-4 text-neutral-500" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">{tab === "claimer" ? "No claims yet" : "None of your seats claimed yet"}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">{tab === "claimer" ? "Claim a tool with credits from your matches." : "Live seats show on your card for every founder."}</p>
            <Link
              to={tab === "claimer" ? "/explore" : "/seats"}
              className="mt-5 inline-flex h-11 px-5 items-center rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800"
            >
              {tab === "claimer" ? "Find tools" : "Manage seats"}
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 overflow-hidden">
            {shown.map(({ c, l }) => {
              const other = c.role === "claimer" ? c.giver : c.claimer;
              return (
                <li key={c._id}>
                  <Link to={`/claims/${c._id}`} className="flex items-center gap-4 px-4 sm:px-5 py-4 hover:bg-neutral-50 transition">
                    <StartupLogo name={other?.name} src={other?.logoUrl} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">
                        {c.role === "claimer" ? `${c.giver?.name} ${c.plan?.name || ""}` : `${c.claimer?.name} claimed your ${c.plan?.name || "seat"}`}
                        <span className="text-neutral-400 font-normal"> · {monthsText(c.months)}</span>
                      </div>
                      <div className={`mt-0.5 text-sm truncate ${l.yourTurn ? "text-neutral-950" : "text-neutral-500"}`}>
                        {l.yourTurn && <span className="inline-block w-1.5 h-1.5 rounded-full bg-brand-600 mr-2 align-middle" />}
                        {l.text}
                      </div>
                    </div>
                    <span className="hidden sm:inline-flex">
                      <Badge status={claimBadge(c)} map={CLAIM_STATUS} />
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
