import React, { useEffect, useState } from "react";
import { Rocket } from "lucide-react";
import { api, useApi, PageHead, Card, Stat, Badge, Chips, Empty, ErrorNote, SkCards, Table, Confirm, countryName, dateTime } from "./ui";

const STATUS_TONE = { joined: "ok", reading: "info", failed: "warn", removed: "" };
const STATUS_LABEL = { joined: "Joined", reading: "Reading site", failed: "Site not read", removed: "Removed" };

const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export default function Waitlist() {
  const { data, error, loading, reload } = useApi("/waitlist");
  const [filter, setFilter] = useState("all");
  const [launchOpen, setLaunchOpen] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [saveNote, setSaveNote] = useState("");
  const [liveAt, setLiveAt] = useState("");
  const [goal, setGoal] = useState("");

  useEffect(() => {
    if (data?.settings) {
      setLiveAt(toDateInput(data.settings.liveAt));
      setGoal(String(data.settings.goal || 100));
    }
  }, [data?.settings]);

  // Refresh while a launch is sending.
  useEffect(() => {
    if (!data?.launching) return undefined;
    const t = setInterval(reload, 5000);
    return () => clearInterval(t);
  }, [data?.launching, reload]);

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (loading && !data) return <SkCards n={4} />;

  const s = data.settings;
  const founders = data.founders;
  const reached = founders >= s.goal;
  const pct = Math.min(100, Math.round((founders / Math.max(1, s.goal)) * 100));
  const launched = data.entries.filter((e) => e.launchedAt).length;
  const rows = data.entries.filter((e) => (filter === "all" ? e.status !== "removed" : e.status === filter));

  const saveSettings = async (body) => {
    setSaveNote("");
    try {
      await api("/waitlist/settings", { method: "PATCH", body });
      setSaveNote("Saved");
      reload();
    } catch (err) {
      setSaveNote(err.message);
    }
  };

  const act = async (id, action) => {
    setBusyId(id);
    try {
      await api(`/waitlist/${id}/${action}`, { method: "POST" });
      reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-6">
      <PageHead title="Waitlist" sub="Founders who joined with a verified work email. At the goal, launch to create their accounts and email everyone.">
        <button
          onClick={() => setLaunchOpen(true)}
          disabled={!reached || data.launching || !!s.launchedAt}
          title={reached ? "" : `Unlocks at ${s.goal} startups`}
          className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-neutral-800"
        >
          <Rocket className="w-4 h-4" />
          {s.launchedAt ? "Launched" : data.launching ? "Sending launch emails…" : reached ? "Launch and email everyone" : `Launch unlocks at ${s.goal}`}
        </button>
      </PageHead>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Startups joined" value={`${founders} / ${s.goal}`} sub={`${pct}% of the goal`} />
        <Stat label="Sites being read" value={data.byStatus.reading || 0} />
        <Stat label="Sites not read" value={data.byStatus.failed || 0} sub="Check these by hand" tone={data.byStatus.failed ? "text-amber-700" : undefined} />
        <Stat label="Launch emails sent" value={launched} />
      </div>

      <Card title="Progress">
        <div className="h-3 rounded-full bg-neutral-100 overflow-hidden">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {reached ? "Goal reached. Launch when you're ready: emails go out one every ~1.5 seconds." : `${s.goal - founders} more startups to go.`} The category teaser shows on the home page from 5 startups.
        </p>
      </Card>

      <Card title="Settings">
        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <label className="block">
            <span className="text-neutral-600">Waitlist mode</span>
            <div className="mt-1.5 flex items-center gap-2">
              <button
                onClick={() => saveSettings({ on: !s.on })}
                className={`h-10 px-4 rounded-lg border text-sm font-medium ${s.on ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "border-neutral-300 text-neutral-600"}`}
              >
                {s.on ? "On: home page shows the waitlist" : "Off: normal sign-up"}
              </button>
            </div>
          </label>
          <label className="block">
            <span className="text-neutral-600">Goes live on (shown as "live in N days")</span>
            <input
              type="date"
              value={liveAt}
              onChange={(e) => setLiveAt(e.target.value)}
              onBlur={() => saveSettings({ liveAt: liveAt || null })}
              className="mt-1.5 w-full h-10 rounded-lg border border-neutral-300 px-3 focus:outline-none focus:border-neutral-950"
            />
          </label>
          <label className="block">
            <span className="text-neutral-600">Goal (startups)</span>
            <input
              type="number"
              min={1}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              onBlur={() => saveSettings({ goal: Number(goal) })}
              className="mt-1.5 w-full h-10 rounded-lg border border-neutral-300 px-3 focus:outline-none focus:border-neutral-950"
            />
          </label>
        </div>
        {saveNote && <p className="mt-3 text-xs text-neutral-500">{saveNote}</p>}
      </Card>

      <div className="space-y-3">
        <Chips
          options={[["all", "All"], ["joined", "Joined"], ["reading", "Reading site"], ["failed", "Site not read"], ["removed", "Removed"]]}
          value={filter}
          onChange={setFilter}
          counts={{ all: data.entries.filter((e) => e.status !== "removed").length, ...data.byStatus }}
        />
        {rows.length === 0 ? (
          <Empty>No one here yet.</Empty>
        ) : (
          <Table head={["#", "Startup", "Email", "Offers", "Status", "Joined", ""]}>
            {rows.map((e) => (
              <tr key={e._id} className="align-top">
                <td className="px-3 py-3 font-mono-geist text-neutral-500">{e.position}</td>
                <td className="px-3 py-3 min-w-[200px]">
                  <div className="flex items-center gap-2.5">
                    {e.logoUrl ? <img src={e.logoUrl} alt="" className="w-7 h-7 rounded-md border border-neutral-200 object-contain bg-white" referrerPolicy="no-referrer" /> : <div className="w-7 h-7 rounded-md bg-neutral-100" />}
                    <div className="min-w-0">
                      <div className="font-medium truncate">{e.name || e.domain}</div>
                      <a href={`https://${e.domain}`} target="_blank" rel="noreferrer" className="text-xs text-neutral-500 hover:text-neutral-950">{e.domain}</a>
                    </div>
                  </div>
                  {e.tagline && <p className="mt-1.5 text-xs text-neutral-500 line-clamp-2 max-w-[38ch]">{e.tagline}</p>}
                </td>
                <td className="px-3 py-3 text-neutral-700 whitespace-nowrap">{e.email}</td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1 max-w-[220px]">
                    {e.offers.map((o) => (
                      <Badge key={o}>{o}</Badge>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>
                  {e.launchedAt && <div className="mt-1"><Badge tone="ok">Emailed</Badge></div>}
                  {e.error && e.status === "failed" && <p className="mt-1 text-xs text-amber-700 max-w-[28ch]">{e.error}</p>}
                  {e.launchError && <p className="mt-1 text-xs text-red-600 max-w-[28ch]">Launch: {e.launchError}</p>}
                </td>
                <td className="px-3 py-3 text-xs text-neutral-500 whitespace-nowrap">
                  {dateTime(e.createdAt)}
                  {e.country && <div>{countryName(e.country)}</div>}
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap">
                  {!e.launchedAt &&
                    (e.status === "removed" ? (
                      <button onClick={() => act(e._id, "restore")} disabled={busyId === e._id} className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-2">
                        Restore
                      </button>
                    ) : (
                      <span className="inline-flex flex-col items-end gap-1.5">
                      {e.status === "failed" && (
                        <button onClick={() => act(e._id, "reread")} disabled={busyId === e._id} className="text-xs font-medium text-neutral-700 hover:text-neutral-950 underline underline-offset-2">
                          Read again
                        </button>
                      )}
                      <button onClick={() => act(e._id, "remove")} disabled={busyId === e._id} className="text-xs font-medium text-red-600 hover:text-red-700 underline underline-offset-2">
                        Remove
                      </button>
                      </span>
                    ))}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      <Confirm
        open={launchOpen}
        title={`Launch to ${founders} startups?`}
        cta="Launch"
        confirmText="LAUNCH"
        onConfirm={async () => {
          await api("/waitlist/launch", { method: "POST", body: { confirm: "LAUNCH" } });
          reload();
        }}
        onClose={() => setLaunchOpen(false)}
      >
        This creates an account and a startup card for every founder who joined, emails each of them a 7-day sign-in link from confirmation@solosaas.co, and turns waitlist mode off so the home page goes back to normal sign-up. It can't be undone.
      </Confirm>
    </div>
  );
}
