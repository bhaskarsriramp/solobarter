import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, Loader2, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import { Sheet } from "../../components/pool";
import { api, useApi, PageHead, Card, Stat, Badge, Chips, Segmented, Empty, ErrorNote, SkCards, ColumnChart, Table, Confirm, num, dateTime, ago } from "./ui";

/**
 * Founder outreach. Paste rows of website + email → we read each site and draft an email →
 * you review and approve → Send spreads them over the window you pick, across your mailboxes.
 */
const TABS = [
  ["overview", "Overview"],
  ["campaigns", "Campaigns"],
  ["queue", "Queue"],
  ["sent", "Sent"],
  ["mailboxes", "Mailboxes"],
  ["settings", "Settings"],
];
const pct = (x) => `${Math.round((x || 0) * 1000) / 10}%`;
const input = "w-full h-10 rounded-lg border border-neutral-300 px-3 text-sm bg-white focus:outline-none focus:border-neutral-950";
const area = "w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-neutral-950";
const btn = "h-9 px-3.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-40";
const dark = `${btn} bg-neutral-950 text-white hover:bg-neutral-800`;
const ghost = `${btn} border border-neutral-200 bg-white hover:bg-neutral-50`;

const STATUS = {
  new: ["Waiting", ""],
  researching: ["Reading site", "info"],
  research_failed: ["Couldn't read site", "bad"],
  draft: ["Draft", "warn"],
  approved: ["Approved", "info"],
  scheduled: ["Scheduled", "info"],
  sending: ["Sending", "info"],
  sent: ["Sent", ""],
  replied: ["Replied", "ok"],
  bounced: ["Bounced", "bad"],
  optout: ["Opted out", "warn"],
  failed: ["Failed", "bad"],
  skipped: ["Skipped", ""],
};
const StatusBadge = ({ s }) => <Badge tone={STATUS[s]?.[1]}>{STATUS[s]?.[0] || s}</Badge>;

/* ───────────── Date range (7d / 28d / custom) ───────────── */

function useRange() {
  const [range, setRange] = useState("7d");
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10));
  const [to, setTo] = useState(today);
  const qs = range === "custom" ? `from=${from}&to=${to}` : `range=${range}`;
  const picker = (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented options={[["7d", "Last 7 days"], ["28d", "Last 28 days"], ["custom", "Custom"]]} value={range} onChange={setRange} />
      {range === "custom" && (
        <div className="flex items-center gap-1.5 text-sm">
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-lg border border-neutral-300 px-2" />
          <span className="text-neutral-400">to</span>
          <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-lg border border-neutral-300 px-2" />
        </div>
      )}
    </div>
  );
  return { qs, picker };
}

/* ───────────── Campaigns ───────────── */

const SOURCES = ["Product Hunt", "Indie Hackers", "BetaList", "Hacker News", "X (Twitter)", "Reddit", "LinkedIn", "Uneed", "Peerlist", "Manual"];

function CampaignPicker({ campaigns, value, onChange, withAll = true }) {
  const live = (campaigns?.campaigns || []).filter((c) => !c.archived || c._id === value);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="h-9 rounded-lg border border-neutral-300 px-2 text-sm bg-white max-w-[260px]">
      {withAll && <option value="">All campaigns</option>}
      {!withAll && <option value="">Pick a campaign…</option>}
      {live.map((c) => (
        <option key={c._id} value={c._id}>
          {c.name}
          {c.source ? ` · ${c.source}` : ""}
          {c.archived ? " (archived)" : ""}
        </option>
      ))}
      {withAll && campaigns?.noCampaign && <option value="none">No campaign</option>}
    </select>
  );
}

function CampaignForm({ initial, onSaved, onCancel }) {
  const [name, setName] = useState(initial?.name || "");
  const [source, setSource] = useState(initial?.source || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = initial
        ? await api(`/outreach/campaigns/${initial._id}`, { method: "PATCH", body: { name, source, notes } })
        : await api("/outreach/campaigns", { method: "POST", body: { name, source, notes } });
      onSaved(r.campaign);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 text-sm">
      <label className="block">
        <span className="text-xs font-medium text-neutral-600">Campaign name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Product Hunt · Nov week 4" className={`${input} mt-1`} />
      </label>
      <label className="block">
        <span className="text-xs font-medium text-neutral-600">Where you found these founders (optional)</span>
        <input value={source} onChange={(e) => setSource(e.target.value)} list="outreach-sources" placeholder="e.g. Product Hunt" className={`${input} mt-1`} />
        <datalist id="outreach-sources">
          {SOURCES.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <span className="mt-1 block text-[11px] text-neutral-400">
          {source.trim()
            ? /product\s*hunt/i.test(source) ? "Drafts will say you saw their launch on Product Hunt, liked it and upvoted it." : `Drafts will say you found them on ${source.trim()} and liked the product.`
            : "If set, drafts mention it in the first line. Empty: the email doesn't say where you found them."}
        </span>
      </label>
      <label className="block">
        <span className="text-xs font-medium text-neutral-600">Notes (only you see these)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`${area} mt-1`} />
      </label>
      {initial && source !== (initial.source || "") && <p className="text-xs text-amber-700">Drafts already written keep their wording. Use Rewrite to update them.</p>}
      {err && <p className="text-red-600">{err}</p>}
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className={`${btn} text-neutral-600 hover:bg-neutral-100`}>
          Cancel
        </button>
        <button onClick={save} disabled={busy || !name.trim()} className={dark}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {initial ? "Save" : "Create campaign"}
        </button>
      </div>
    </div>
  );
}

function CampaignDialog({ open, initial, onClose, onSaved }) {
  return (
    <Sheet open={open} onClose={onClose} label="Campaign">
      <h2 className="text-lg font-semibold tracking-tight pr-8 mb-3">{initial ? `Edit ${initial.name}` : "New campaign"}</h2>
      {open && <CampaignForm initial={initial} onCancel={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function Campaigns({ campaigns, reload, openQueue }) {
  const [form, setForm] = useState(null); // "new" | campaign
  const [archiveError,setArchiveError]=useState("");
  const [showArchived, setShowArchived] = useState(false);
  if (!campaigns) return <div className="h-40 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />;
  const rows = campaigns.campaigns.filter((c) => showArchived || !c.archived);
  const archive = async (c) => {
    setArchiveError("");
    try { await api(`/outreach/campaigns/${c._id}`, { method: "PATCH", body: { archived: !c.archived } }); }
    catch(e){setArchiveError(e.message);return}
    reload();
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">One campaign per list of founders, so you can see which sources get replies. Totals here are all-time.</p>
        <button onClick={() => setForm("new")} className={dark+" shrink-0 whitespace-nowrap"}>
          <Plus className="w-4 h-4" /> New campaign
        </button>
      </div>
      {archiveError && <p role="alert" className="text-red-600">{archiveError}</p>}
      {!rows.length && !campaigns.noCampaign ? (
        <Empty>No campaigns yet. Create one, then add founders to it from the Queue.</Empty>
      ) : (
        <Table head={["Campaign", "Source", "In queue", "Sent", "Replied", "Bounced", "Opted out", ""]}>
          {rows.map((c) => (
            <tr key={c._id} className={c.archived ? "opacity-60" : ""}>
              <td className="px-3 py-2.5">
                <button className="font-medium text-left underline underline-offset-2 break-all" onClick={()=>openQueue(c._id)}>{c.name}</button>
                <div className="text-xs text-neutral-500">
                  Created {ago(c.createdAt)}
                  {c.notes ? ` · ${c.notes}` : ""}
                </div>
              </td>
              <td className="px-3 py-2.5 text-neutral-700">{c.source || <span className="text-neutral-400">Not mentioned</span>}</td>
              <td className="px-3 py-2.5 tabular-nums">{num(c.stats.inQueue)}</td>
              <td className="px-3 py-2.5 tabular-nums">
                {num(c.stats.sent)}
                {c.stats.followUps ? <span className="text-neutral-400"> +{c.stats.followUps}</span> : null}
              </td>
              <td className="px-3 py-2.5 tabular-nums">
                <b className="text-emerald-700">{num(c.stats.replied)}</b> <span className="text-neutral-400">({pct(c.stats.replyRate)})</span>
              </td>
              <td className={`px-3 py-2.5 tabular-nums ${c.stats.bounceRate > 0.03 ? "text-red-600" : ""}`}>
                {num(c.stats.bounced)} <span className="text-neutral-400">({pct(c.stats.bounceRate)})</span>
              </td>
              <td className="px-3 py-2.5 tabular-nums">{num(c.stats.optedOut)}</td>
              <td className="px-3 py-2.5 whitespace-nowrap text-right">
                <button onClick={() => openQueue(c._id)} className={`${btn} hover:bg-neutral-100`}>
                  Open
                </button>
                <button onClick={() => setForm(c)} className={`${btn} hover:bg-neutral-100`}>
                  Edit
                </button>
                <button onClick={() => archive(c)} className={`${btn} text-neutral-500 hover:bg-neutral-100`}>
                  {c.archived ? "Unarchive" : "Archive"}
                </button>
              </td>
            </tr>
          ))}
          {campaigns.noCampaign && (
            <tr>
              <td className="px-3 py-2.5 text-neutral-500"><button className="underline" onClick={()=>openQueue("none")}>No campaign</button></td>
              <td />
              <td className="px-3 py-2.5 tabular-nums">{num(campaigns.noCampaign.inQueue)}</td>
              <td className="px-3 py-2.5 tabular-nums">{num(campaigns.noCampaign.sent)}</td>
              <td className="px-3 py-2.5 tabular-nums">
                {num(campaigns.noCampaign.replied)} <span className="text-neutral-400">({pct(campaigns.noCampaign.replyRate)})</span>
              </td>
              <td className="px-3 py-2.5 tabular-nums">{num(campaigns.noCampaign.bounced)}</td>
              <td className="px-3 py-2.5 tabular-nums">{num(campaigns.noCampaign.optedOut)}</td>
              <td />
            </tr>
          )}
        </Table>
      )}
      {campaigns.campaigns.some((c) => c.archived) && (
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived
        </label>
      )}
      <CampaignDialog
        open={!!form}
        initial={form === "new" ? null : form}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          reload();
        }}
      />
    </div>
  );
}

/* ───────────── Overview ───────────── */

function Overview({ campaigns, camp, setCamp }) {
  const { qs, picker } = useRange();
  const { data: d, error, reload } = useApi(`/outreach/stats?${qs}&campaign=${camp}`);
  const p = d?.pipeline || {};
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        {picker}
        <CampaignPicker campaigns={campaigns} value={camp} onChange={setCamp} />
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!d ? (
        <SkCards />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Emails sent" value={num(d.totals.sent)} sub={`+ ${num(d.totals.followUps)} follow-ups`} />
            <Stat label="Replied" value={num(d.totals.replied)} sub={`${pct(d.totals.replyRate)} reply rate`} tone="text-emerald-700" />
            <Stat label="Bounced" value={num(d.totals.bounced)} sub={`${pct(d.totals.bounceRate)} · keep under 3%`} tone={d.totals.bounceRate > 0.03 ? "text-red-600" : ""} />
            <Stat label="Opted out" value={num(d.totals.optedOut)} sub="Never emailed again" />
          </div>
          <Card title="Emails per day" sub="First emails and follow-ups, all mailboxes">
            <ColumnChart data={d.perDay} label="Emails per day" />
          </Card>
          {!camp && d.perCampaign?.length > 0 && (
            <Card title="Which sources work" sub="Emails sent in these dates, by campaign" flush>
              <Table head={["Campaign", "Source", "Sent", "Replied", "Reply rate", "Bounced", "Opted out"]}>
                {d.perCampaign.map((c) => (
                  <tr key={c._id}>
                    <td className="px-3 py-2.5 font-medium">{c.name}</td>
                    <td className="px-3 py-2.5 text-neutral-600">{c.source || "—"}</td>
                    <td className="px-3 py-2.5 tabular-nums">{num(c.sent)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{num(c.replied)}</td>
                    <td className="px-3 py-2.5 tabular-nums font-medium text-emerald-700">{pct(c.replyRate)}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${c.bounceRate > 0.03 ? "text-red-600" : ""}`}>
                      {num(c.bounced)} <span className="text-neutral-400">({pct(c.bounceRate)})</span>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{num(c.optedOut)}</td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
          <Card title="Mailboxes" sub="In the selected dates. Today = last 24 hours against its cap." flush>
            <Table head={["Mailbox", "Sent", "Follow-ups", "Replied", "Bounced", "Opted out", "Today", "Health"]}>
              {d.perMailbox.map((m) => (
                <tr key={m._id}>
                  <td className="px-3 py-2.5 font-medium">{m.email}</td>
                  <td className="px-3 py-2.5 tabular-nums">{num(m.sent)}</td>
                  <td className="px-3 py-2.5 tabular-nums">{num(m.followUps)}</td>
                  <td className="px-3 py-2.5 tabular-nums">{num(m.replied)}</td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {num(m.bounced)} <span className="text-neutral-400">({pct(m.bounceRate)})</span>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{num(m.optedOut)}</td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {m.sent24}/{m.cap}
                  </td>
                  <td className="px-3 py-2.5">
                    {!m.active ? (
                      <Badge tone="bad" title={m.pausedReason}>Paused</Badge>
                    ) : m.lastError ? (
                      <Badge tone="warn" title={m.lastError}>Check</Badge>
                    ) : m.bounceRate > 0.03 ? (
                      <Badge tone="warn">High bounces</Badge>
                    ) : (
                      <Badge tone="ok">Good</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            {!d.perMailbox.length && <p className="px-5 pb-5 text-sm text-neutral-500">No mailboxes yet.</p>}
          </Card>
          <Card title="Right now">
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-600">
              <span>Preparing drafts: <b className="text-neutral-950">{num((p.new || 0) + (p.researching || 0))}</b></span>
              <span>Drafts to review: <b className="text-neutral-950">{num(p.draft)}</b></span>
              <span>Approved: <b className="text-neutral-950">{num(p.approved)}</b></span>
              <span>Scheduled: <b className="text-neutral-950">{num(p.scheduled)}</b></span>
              <span>Problems: <b className="text-neutral-950">{num((p.research_failed || 0) + (p.failed || 0))}</b></span>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/* ───────────── Queue ───────────── */

function ImportBox({ onDone, campaigns, camp, onNewCampaign }) {
  const specific = camp && camp !== "none" ? camp : "";
  const [target, setTarget] = useState(specific);
  useEffect(() => setTarget(specific), [specific]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await api("/outreach/leads/import", { method: "POST", body: { text, campaign: target } });
      setRes(r);
      if (r.added) setText("");
      onDone(r.added ? target : null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Add founders" sub="Paste founders' emails, separated by commas, spaces or new lines. We get each website from the email, read it, and write a draft for you to review.">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-xs font-medium text-neutral-600">Into campaign</span>
        <CampaignPicker campaigns={campaigns} value={target} onChange={setTarget} withAll={false} />
        <button onClick={() => onNewCampaign((c) => setTarget(c._id))} className="text-xs font-medium text-neutral-600 underline underline-offset-2 hover:text-neutral-950">
          + New campaign
        </button>
        {(() => {
          const c = campaigns?.campaigns?.find((x) => x._id === target);
          return c ? <span className="text-xs text-neutral-400">{/product\s*hunt/i.test(c.source || "") ? "Emails will say you liked and upvoted their Product Hunt launch" : c.source ? `Emails will say you found them on ${c.source}` : "Source not mentioned in emails"}</span> : null;
        })()}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} aria-label="Founder emails" placeholder={"founder@heyclipo.com, anna@citecheck.ai, hello@example.com"} className={`${area} font-mono-geist`} />
      <div className="mt-2 flex items-center gap-3">
        <button onClick={go} disabled={busy || !text.trim() || !target} className={dark}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add
        </button>
        {err && <span className="text-sm text-red-600">{err}</span>}
        {res && (
          <span className="text-sm text-neutral-600">
            Added {res.added}
            {res.skipped.length ? `, skipped ${res.skipped.length}` : ""}.
          </span>
        )}
      </div>
      {res?.skipped?.length > 0 && (
        <ul className="mt-2 text-xs text-neutral-500 space-y-0.5 max-h-32 overflow-y-auto">
          {res.skipped.map((s, i) => (
            <li key={i}>
              <span className="font-mono-geist">{s.line}</span>: {s.why}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Testing: send a copy to yourself, or send to the founder right away. */
function TestSend({ lead, mailboxes, onChange }) {
  const active = mailboxes.filter((m) => m.active);
  const [to, setTo] = useState(() => {
    try {
      return localStorage.getItem("outreach-test-to") || "";
    } catch {
      return "";
    }
  });
  const [mb, setMb] = useState(active[0]?._id || "");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!mb && active[0]) setMb(active[0]._id);
  }, [active, mb]);
  if (!active.length) return null;
  const test = async () => {
    setBusy("test");
    setMsg(null);
    try {
      localStorage.setItem("outreach-test-to", to.trim());
    } catch {}
    try {
      const r = await api(`/outreach/leads/${lead._id}/test`, { method: "POST", body: { to, mailboxId: mb } });
      setMsg({ ok: true, text: `Test sent to ${to.trim()} from ${r.from}. The founder got nothing.` });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="rounded-xl border border-dashed border-neutral-300 p-3 space-y-2">
      <div className="text-xs font-medium text-neutral-600">Testing</div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={mb} onChange={(e) => setMb(e.target.value)} className="h-9 rounded-lg border border-neutral-300 px-2 text-sm bg-white">
          {active.map((m) => (
            <option key={m._id} value={m._id}>
              From {m.email}
            </option>
          ))}
        </select>
        <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@yourmail.com" className="h-9 w-56 rounded-lg border border-neutral-300 px-3 text-sm" />
        <button onClick={test} disabled={!!busy || !to.trim()} className={ghost}>
          {busy === "test" && <Loader2 className="w-4 h-4 animate-spin" />} Send test to me
        </button>
        <button onClick={() => setConfirm(true)} disabled={!!busy} className={ghost}>
          <Send className="w-3.5 h-3.5" /> Send to founder now
        </button>
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
      <Confirm
        open={confirm}
        title={`Send to ${lead.email} now?`}
        cta="Send now"
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          await api(`/outreach/leads/${lead._id}/send-now`, { method: "POST", body: { mailboxId: mb } });
          onChange();
        }}
      >
        This goes to the real founder straight away from {active.find((m) => m._id === mb)?.email}, skipping the send window. It counts toward that mailbox's daily cap and shows in Sent.
      </Confirm>
    </div>
  );
}

function LeadCard({ lead, onChange, mailboxes = [], campaignName = "" }) {
  const [open, setOpen] = useState(lead.status === "draft");
  const [subject, setSubject] = useState(lead.subject);
  const [body, setBody] = useState(lead.body);
  const [fu, setFu] = useState(lead.followUp?.body || "");
  const [fuOn, setFuOn] = useState(lead.followUp?.enabled !== false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    setSubject(lead.subject);
    setBody(lead.body);
    setFu(lead.followUp?.body || "");
  }, [lead.subject, lead.body, lead.followUp?.body]);
  const editable = ["draft", "approved", "scheduled"].includes(lead.status);
  const dirty = subject !== lead.subject || body !== lead.body || fu !== (lead.followUp?.body || "") || fuOn !== (lead.followUp?.enabled !== false);
  const run = async (name, fn) => {
    setBusy(name);
    setErr("");
    try {
      await fn();
      onChange();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  };
  const save = () => api(`/outreach/leads/${lead._id}`, { method: "PATCH", body: { subject, body, followUpBody: fu, followUpEnabled: fuOn } });
  const act = (a) => api(`/outreach/leads/${lead._id}/${a}`, { method: "POST" });
  const r = lead.research || {};
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium truncate">{r.name || lead.domain}</span>
            <StatusBadge s={lead.status} />
            {lead.status === "scheduled" && <span className="text-xs text-neutral-500">{dateTime(lead.scheduledAt)} from {lead.fromEmail}</span>}
            {lead.earlierSends?.length > 0 && !["sent", "replied"].includes(lead.status) && (
              <span className="text-xs text-neutral-500">
                Resend{lead.pinMailbox ? ` from ${mailboxes.find((m) => m._id === lead.pinMailbox)?.email || "the new mailbox"}` : ""} · first sent from {lead.earlierSends[lead.earlierSends.length - 1].fromEmail}
              </span>
            )}
          </div>
          <div className="text-xs text-neutral-500 truncate">
            {lead.email} · {lead.domain}
            {campaignName ? ` · ${campaignName}` : ""}
            {lead.subject ? ` · “${lead.subject}”` : ""}
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-neutral-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-neutral-100 pt-3 space-y-3">
          {lead.error && <p className="text-sm text-red-600">{lead.error}</p>}
          {r.description && (
            <div className="rounded-xl bg-neutral-50 px-3 py-2.5 text-xs text-neutral-600 leading-relaxed space-y-1">
              <p>
                <b className="text-neutral-800">What they do:</b> {r.description}
                {r.audience ? ` · For: ${r.audience}` : ""}
              </p>
              {r.plans?.length > 0 && (
                <p>
                  <b className="text-neutral-800">Plans:</b> {r.plans.map((p) => `${p.name}${p.monthlyPrice ? ` ${p.currency === "INR" ? "₹" : "$"}${p.monthlyPrice}/mo` : ""}`).join(", ")}
                </p>
              )}
              <p>
                <b className="text-neutral-800">Likely needs:</b> {r.needs?.length ? r.needs.join(", ") : <span className="text-amber-700">none found (the draft guesses from what they do)</span>}
              </p>
              {r.stack?.length > 0 && (
                <p>
                  <b className="text-neutral-800">Stack:</b> {r.stack.join(", ")}
                </p>
              )}
              {!("needs" in r) && <p className="text-amber-700">Read before the latest update. Use “Re-read site” for full research.</p>}
            </div>
          )}
          {editable && (
            <>
              <label className="block text-xs font-medium text-neutral-600">
                Subject
                <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${input} mt-1`} />
              </label>
              <label className="block text-xs font-medium text-neutral-600">
                Email
                <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={Math.min(14, Math.max(6, body.split("\n").length + 1))} className={`${area} mt-1 leading-relaxed`} />
              </label>
              <p className="text-[11px] text-neutral-400 -mt-1">Signature, opt-out line and address are added when it's sent (Settings).</p>
              <div>
                <label className="flex items-center gap-2 text-xs font-medium text-neutral-600">
                  <input type="checkbox" checked={fuOn} onChange={(e) => setFuOn(e.target.checked)} /> Follow-up if no reply
                </label>
                {fuOn && <textarea value={fu} onChange={(e) => setFu(e.target.value)} rows={3} className={`${area} mt-1`} />}
              </div>
            </>
          )}
          {editable && lead.subject && <TestSend lead={lead} mailboxes={mailboxes} onChange={onChange} />}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex flex-wrap gap-2">
            {lead.status === "draft" && (
              <button
                onClick={() =>
                  run("approve", async () => {
                    if (dirty) await save();
                    await act("approve");
                  })
                }
                disabled={!!busy}
                className={dark}
              >
                {busy === "approve" && <Loader2 className="w-4 h-4 animate-spin" />} {dirty ? "Save & approve" : "Approve"}
              </button>
            )}
            {editable && dirty && (
              <button onClick={() => run("save", save)} disabled={!!busy} className={ghost}>
                Save
              </button>
            )}
            {["draft", "approved", "skipped"].includes(lead.status) && (
              <button onClick={() => run("reread", () => act("reread"))} disabled={!!busy} className={ghost} title="Read the website again, then write a new draft">
                Re-read site
              </button>
            )}
            {["draft", "approved"].includes(lead.status) && (
              <button onClick={() => run("redraft", () => act("redraft"))} disabled={!!busy} className={ghost}>
                {busy === "redraft" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Rewrite
              </button>
            )}
            {lead.status === "approved" && (
              <button onClick={() => run("un", () => act("unapprove"))} disabled={!!busy} className={ghost}>
                Back to drafts
              </button>
            )}
            {lead.status === "scheduled" && (
              <button onClick={() => run("un", () => act("unschedule"))} disabled={!!busy} className={ghost}>
                Unschedule
              </button>
            )}
            {lead.status === "research_failed" && (
              <button onClick={() => run("retry", () => act("retry"))} disabled={!!busy} className={ghost}>
                Try again
              </button>
            )}
            {lead.status === "failed" && (
              <button onClick={() => run("resend", () => act("resend"))} disabled={!!busy} className={ghost}>
                Back to approved
              </button>
            )}
            {lead.status === "skipped" ? (
              <button onClick={() => run("restore", () => act("restore"))} disabled={!!busy} className={ghost}>
                Restore
              </button>
            ) : (
              ["draft", "approved", "research_failed", "failed", "new"].includes(lead.status) && (
                <button onClick={() => run("skip", () => act("skip"))} disabled={!!busy} className={`${btn} text-neutral-500 hover:bg-neutral-100`}>
                  Skip
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const SPREADS = [
  ["1", "1H"],
  ["3", "3H"],
  ["5", "5H"],
  ["custom", "Custom"],
];

/** Send already-sent emails again from one mailbox (rewritten first, by default). */
function ResendDialog({ open, onClose, onDone, camp = "", campName = "", mailboxes = [] }) {
  const [mb, setMb] = useState("");
  const [rewriteFirst, setRewriteFirst] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);
  useEffect(() => {
    if (open) {
      setDone(null);
      setErr("");
      setRewriteFirst(true);
      setMb((v) => v || mailboxes.find((m) => m.active && /@solosaas\.co$/i.test(m.email))?._id || "");
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: pv } = useApi(open && mb ? `/outreach/resend-preview?mailbox=${mb}&campaign=${camp}` : null);
  const chosen = mailboxes.find((m) => m._id === mb);
  const others = mailboxes.filter((m) => m.active && m._id !== mb);
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await api("/outreach/resend", { method: "POST", body: { mailbox: mb, campaign: camp || undefined, rewrite: rewriteFirst } });
      setDone(r);
      onDone(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="Resend from another mailbox">
      <h2 className="text-lg font-semibold tracking-tight pr-8">Resend from another mailbox</h2>
      <p className="text-sm text-neutral-500">{campName ? `Campaign: ${campName}. ` : "All campaigns. "}Emails already sent from other mailboxes go out again from the one you pick. Anyone who replied, bounced or asked to stop is skipped.</p>
      {done ? (
        <div className="mt-4 text-sm text-neutral-700 space-y-2">
          <p>
            <b>{done.moved}</b> {done.moved === 1 ? "email is" : "emails are"} set to go from {done.from}.
          </p>
          <p className="text-neutral-500">
            {done.rewrite ? "They're being rewritten now and will wait in To review. Read a few, approve, then Send approved." : "They're in Approved. Use Send approved to schedule them."}
          </p>
          <button onClick={onClose} className={`${dark} mt-2`}>
            Done
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4 text-sm">
          <label className="block">
            <span className="text-xs font-medium text-neutral-600">Send from</span>
            <select value={mb} onChange={(e) => setMb(e.target.value)} className={`${input} mt-1.5`}>
              <option value="">Pick a mailbox</option>
              {mailboxes.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.email}
                  {m.active ? "" : " (paused)"}
                </option>
              ))}
            </select>
          </label>
          {mb && <p className="text-neutral-700">{pv ? <><b>{pv.count}</b> sent {pv.count === 1 ? "email" : "emails"} can go again from {chosen?.email}.</> : "Counting…"}</p>}
          <label className="flex items-start gap-2.5">
            <input type="checkbox" checked={rewriteFirst} onChange={(e) => setRewriteFirst(e.target.checked)} className="mt-0.5" />
            <span>
              <span className="font-medium">Rewrite them first (recommended)</span>
              <span className="block text-xs text-neutral-500">Fresh wording with the current instructions, so it isn't a copy of the email they already got. Copies look like spam to inboxes and to people.</span>
            </span>
          </label>
          {chosen && !chosen.active && <p className="text-xs text-amber-700">This mailbox is paused. Turn it on before sending.</p>}
          {others.length > 0 && <p className="text-xs text-neutral-500">Only {chosen?.email || "this mailbox"} will send these. Pause the others if you don't want them sending anything else.</p>}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button onClick={go} disabled={busy || !mb || !pv?.count} className={dark}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} {rewriteFirst ? "Rewrite and queue" : "Queue as approved"} {pv?.count || ""}
          </button>
        </div>
      )}
    </Sheet>
  );
}

function SendDialog({ open, onClose, onDone, camp = "", campName = "" }) {
  const { data: pv } = useApi(open ? `/outreach/send-preview?campaign=${camp}` : null);
  const [spread, setSpread] = useState("3");
  const [custom, setCustom] = useState("8");
  const [max, setMax] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);
  const [picked, setPicked] = useState(null); // mailbox ids to send from
  useEffect(() => {
    if (open) {
      setDone(null);
      setErr("");
      setPicked(null);
    }
  }, [open]);
  // Default: if all approved are resends tied to mailboxes, only those; else every active mailbox.
  useEffect(() => {
    if (!pv || picked) return;
    const pins = pv.mailboxes.filter((m) => m.pinned > 0).map((m) => m._id);
    setPicked(pins.length && !pv.free ? pins : pv.mailboxes.map((m) => m._id));
  }, [pv, picked]);
  const hours = spread === "custom" ? Number(custom) : Number(spread);
  const maxN = max === "" ? null : Math.max(0, Math.round(Number(max) || 0));
  const plan = useMemo(() => {
    if (!pv || !picked) return null;
    const per = pv.mailboxes.map((m) => {
      const on = picked.includes(m._id);
      const take = on ? Math.min(m.room, maxN ?? m.room) : 0;
      return { ...m, on, take, pinnedGo: Math.min(take, m.pinned) };
    });
    // Tied emails go only from their mailbox; the rest fill whatever room is left.
    const pinnedGo = per.reduce((a, m) => a + m.pinnedGo, 0);
    const freeGo = Math.min(pv.free, per.reduce((a, m) => a + (m.take - m.pinnedGo), 0));
    const total = pinnedGo + freeGo;
    const active = per.filter((m) => m.take);
    const busiest = Math.max(0, ...active.map((m) => Math.min(m.take, m.pinnedGo + Math.ceil(freeGo / Math.max(1, active.length)))));
    return { per, total, waiting: pv.approved - total, gap: busiest ? Math.round((hours * 60) / busiest) : 0 };
  }, [pv, maxN, hours, picked]);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      setDone(await api("/outreach/send", { method: "POST", body: { spreadHours: hours, maxPerMailbox: maxN ?? undefined, campaign: camp || undefined, mailboxes: picked } }));
      onDone();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="Send approved emails">
      <h2 className="text-lg font-semibold tracking-tight pr-8">Send approved emails</h2>
      {campName && <p className="text-sm text-neutral-500">Campaign: {campName}</p>}
      {done ? (
        <div className="mt-3 text-sm text-neutral-700 space-y-2">
          <p>
            Scheduled <b>{done.scheduled}</b> over the next {hours} {hours === 1 ? "hour" : "hours"}.
            {done.waiting ? ` ${done.waiting} stay approved for the next batch.` : ""}
          </p>
          <ul className="text-xs text-neutral-500">
            {done.perMailbox.map((m) => (
              <li key={m.email}>
                {m.email}: {m.scheduled}
              </li>
            ))}
          </ul>
          <button onClick={onClose} className={`${dark} mt-2`}>
            Done
          </button>
        </div>
      ) : !pv || !plan ? (
        <div className="mt-4 h-24 rounded-xl bg-neutral-50 animate-pulse" />
      ) : (
        <div className="mt-3 space-y-4 text-sm">
          <div>
            <div className="text-xs font-medium text-neutral-600 mb-1.5">Spread over</div>
            <Segmented options={SPREADS} value={spread} onChange={setSpread} />
            {spread === "custom" && (
              <label className="mt-2 flex items-center gap-2">
                <input type="number" min="0.5" max="72" step="0.5" value={custom} onChange={(e) => setCustom(e.target.value)} className={`${input} w-24`} /> hours
              </label>
            )}
          </div>
          <label className="block">
            <span className="text-xs font-medium text-neutral-600">Max emails per mailbox in this window</span>
            <input type="number" min="0" value={max} onChange={(e) => setMax(e.target.value)} placeholder="As many as its daily cap allows" className={`${input} mt-1.5`} />
          </label>
          <div className="text-xs font-medium text-neutral-600 -mb-2">Send from</div>
          <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100">
            {plan.per.map((m) => (
              <label key={m._id} className={`flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer ${m.on ? "" : "opacity-50"}`}>
                <span className="flex items-center gap-2 min-w-0 text-neutral-700">
                  <input type="checkbox" checked={m.on} onChange={() => toggle(m._id)} />
                  <span className="truncate">{m.email}</span>
                  {m.pinned > 0 && <span className="shrink-0 text-brand-700">{m.pinned} resend{m.pinned === 1 ? "" : "s"}</span>}
                </span>
                <span className="text-neutral-500 tabular-nums shrink-0">
                  {m.on ? <>up to <b className="text-neutral-950">{m.take}</b> · </> : null}
                  {m.room} left of {m.cap}/day
                </span>
              </label>
            ))}
            {!plan.per.length && <div className="px-3 py-2 text-xs text-red-600">No active mailboxes.</div>}
          </div>
          <p className="text-neutral-600">
            <b className="text-neutral-950">{plan.total}</b> of {pv.approved} approved will go out over {hours || "?"} {hours === 1 ? "hour" : "hours"}, at random times
            {plan.gap ? `, about one every ${plan.gap} min per mailbox` : ""}.{plan.waiting > 0 ? ` ${plan.waiting} wait for the next batch.` : ""}
          </p>
          {plan.gap > 0 && plan.gap < 4 && <p className="text-xs text-amber-700">That's fast for one mailbox. A longer window looks more natural.</p>}
          {err && <p className="text-red-600">{err}</p>}
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className={`${btn} text-neutral-600 hover:bg-neutral-100`}>
              Cancel
            </button>
            <button onClick={go} disabled={busy || !plan.total || !(hours > 0)} className={dark}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Schedule {plan.total}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function Queue({ campaigns, camp, setCamp, reloadCampaigns }) {
  const [group, setGroup] = useState("review");
  const [q, setQ] = useState("");
  const { data, error, reload: reloadLeads } = useApi(`/outreach/leads?group=${group}&q=${encodeURIComponent(q)}&campaign=${camp}`);
  const reload = React.useCallback(() => {
    reloadLeads();
    reloadCampaigns();
  }, [reloadLeads, reloadCampaigns]);
  const [newCamp, setNewCamp] = useState(null); // callback after create
  const campName = campaigns?.campaigns?.find((x) => x._id === camp)?.name || (camp === "none" ? "No campaign" : "");
  const [sendOpen, setSendOpen] = useState(false);
  const [resendOpen, setResendOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const mbs = useApi("/outreach/mailboxes");
  // Keep the "Preparing drafts" list fresh while it works.
  useEffect(() => {
    if (!data?.counts?.working) return undefined;
    const t = setInterval(reload, 15000);
    return () => clearInterval(t);
  }, [data?.counts?.working, reload]);
  // Rewrite all: runs on the server; poll until it's done, then refresh the list.
  const [rw, setRw] = useState(null);
  useEffect(() => {
    api("/outreach/redraft-all").then((r) => r?.running && setRw(r)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!rw?.running) return undefined;
    const t = setInterval(async () => {
      try {
        const r = await api("/outreach/redraft-all");
        setRw(r);
        if (!r.running) reload();
      } catch {
        /* try again next tick */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [rw?.running]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = data?.counts || {};
  return (
    <div className="space-y-5">
      <ImportBox onDone={target=>{if(target){setCamp(target);setGroup("working");setQ("")}reload()}} campaigns={campaigns} camp={camp} onNewCampaign={(cb) => setNewCamp(() => cb)} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-neutral-600">Showing</span>
        <CampaignPicker campaigns={campaigns} value={camp} onChange={setCamp} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Chips
          options={[["review", "To review"], ["working", "Preparing drafts"], ["approved", "Approved"], ["scheduled", "Scheduled"], ["problems", "Problems"], ["skipped", "Skipped"]]}
          value={group}
          onChange={setGroup}
          counts={c}
        />
        <div className="flex flex-wrap items-center gap-2">
          {rw?.running ? (
            <span className="inline-flex items-center gap-2 text-sm text-neutral-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Rewriting {rw.done + rw.failed} of {rw.total}
            </span>
          ) : rw && rw.total ? (
            <span className="text-sm text-neutral-600">
              Rewrote {rw.done}
              {rw.failed ? `, ${rw.failed} failed (use Rewrite on those)` : ""}
            </span>
          ) : null}
          {group === "review" && c.review > 0 && !rw?.running && (
            <button onClick={() => setConfirm("rewrite")} className={ghost}>
              <RefreshCw className="w-3.5 h-3.5" /> Rewrite all {c.review}
            </button>
          )}
          {group === "review" && c.review > 0 && (
            <button onClick={() => setConfirm("approve")} className={ghost}>
              Approve all {c.review}
            </button>
          )}
          {group === "scheduled" && c.scheduled > 0 && (
            <button onClick={() => setConfirm("unschedule")} className={ghost}>
              Unschedule all
            </button>
          )}
          <button onClick={() => setResendOpen(true)} className={ghost}>
            <RefreshCw className="w-3.5 h-3.5" /> Resend from another mailbox
          </button>
          <button onClick={() => setSendOpen(true)} disabled={!c.approved} className={dark}>
            <Send className="w-4 h-4" /> Send approved ({c.approved || 0})
          </button>
        </div>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or website" className={`${input} max-w-xs`} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <div className="h-40 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />
      ) : !data.rows.length ? (
        <Empty>{group === "review" ? "No drafts waiting. Add founders above." : "Nothing here."}</Empty>
      ) : (
        <div className="space-y-2">
          {data.rows.map((l) => (
            <LeadCard key={l._id + l.status} lead={l} onChange={reload} mailboxes={mbs.data?.mailboxes || []} campaignName={camp ? "" : campaigns?.campaigns?.find((x) => x._id === l.campaign)?.name || ""} />
          ))}
        </div>
      )}
      <ResendDialog
        open={resendOpen}
        onClose={() => setResendOpen(false)}
        camp={camp}
        campName={campName}
        mailboxes={mbs.data?.mailboxes || []}
        onDone={(r) => {
          if (r.rewrite) api("/outreach/redraft-all").then(setRw).catch(() => {});
          setGroup(r.rewrite ? "review" : "approved");
          reload();
        }}
      />
      <SendDialog open={sendOpen} onClose={() => setSendOpen(false)} onDone={reload} camp={camp} campName={campName} />
      <CampaignDialog
        open={!!newCamp}
        onClose={() => setNewCamp(null)}
        onSaved={(c) => {
          const cb = newCamp;
          setNewCamp(null);
          reloadCampaigns();
          cb?.(c);
        }}
      />
      <Confirm
        open={confirm === "rewrite"}
        title={`Rewrite all ${c.review} drafts${campName ? ` in ${campName}` : ""}?`}
        cta="Rewrite all"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          setRw(await api("/outreach/redraft-all", { method: "POST", body: { campaign: camp } }));
        }}
      >
        Every draft waiting for review is written again with the current instructions. Approved and sent emails aren't touched. It takes a few minutes.
      </Confirm>
      <Confirm
        open={confirm === "approve"}
        title={`Approve all ${c.review} drafts${campName ? ` in ${campName}` : ""}?`}
        cta="Approve all"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await api("/outreach/approve-all", { method: "POST", body: { campaign: camp } });
          reload();
        }}
      >
        They'll be ready to send. Reading a few first is a good idea: one odd email can cost a domain.
      </Confirm>
      <Confirm
        open={confirm === "unschedule"}
        title={camp ? `Unschedule emails in ${campName}?` : "Unschedule emails across all campaigns?"}
        cta="Unschedule"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await api("/outreach/unschedule-all", { method: "POST", body: { campaign: camp } });
          reload();
        }}
      >
        Scheduled emails go back to Approved. Nothing already sent is affected.
      </Confirm>
    </div>
  );
}

/* ───────────── Sent ───────────── */

function Sent({ campaigns, camp, setCamp, onList }) {
  const { qs, picker } = useRange();
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  useEffect(() => setPage(0), [qs, status, q, camp]);
  const { data, error, reload } = useApi(`/outreach/sent?${qs}&status=${status}&q=${encodeURIComponent(q)}&page=${page}&campaign=${camp}`);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {picker}
        <CampaignPicker campaigns={campaigns} value={camp} onChange={setCamp} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Chips options={[["all", "All"], ["sent", "No reply yet"], ["replied", "Replied"], ["bounced", "Bounced"], ["optout", "Opted out"]]} value={status} onChange={setStatus} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email, website or subject" className={`${input} max-w-xs`} />
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <div className="h-40 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />
      ) : !data.rows.length ? (
        <Empty>No emails sent in these dates.</Empty>
      ) : (
        <>
          <p className="text-xs text-neutral-500">{num(data.total)} emails</p>
          <Table head={["To", "From", "Subject", "Sent", "Follow-up", "Status"]}>
            {data.rows.map((l) => (
              <React.Fragment key={l._id}>
                <tr onClick={() => setOpen(open === l._id ? null : l._id)} className="cursor-pointer hover:bg-neutral-50">
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{l.email}</div>
                    <div className="text-xs text-neutral-500">
                      {l.research?.name || l.domain}
                      {l.campaign?.name ? ` · ${l.campaign.name}` : ""}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-neutral-600">{l.fromEmail}</td>
                  <td className="px-3 py-2.5 max-w-[240px] truncate">{l.subject}</td>
                  <td className="px-3 py-2.5 text-xs whitespace-nowrap">{dateTime(l.sentAt)}</td>
                  <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                    {l.followUp?.status === "sent" ? `Sent ${ago(l.followUp.sentAt)}` : l.followUp?.status === "pending" ? `Due ${dateTime(l.followUp.dueAt)}` : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge s={l.status} />
                    {l.reply?.yes && <span className="ml-1 inline-block whitespace-nowrap text-[11px] font-medium text-emerald-700">Said YES</span>}
                    {l.reply?.kind === "auto" && <span className="ml-1 text-[11px] text-neutral-400">auto-reply</span>}
                  </td>
                </tr>
                {open === l._id && (
                  <tr>
                    <td colSpan={6} className="px-4 py-4 bg-neutral-50">
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <div className="text-xs font-medium text-neutral-500 mb-1">What we sent</div>
                          <div className="font-medium">{l.subject}</div>
                          <pre className="mt-1 whitespace-pre-wrap font-sans text-neutral-700 leading-relaxed">{l.body}</pre>
                          {l.followUp?.status === "sent" && (
                            <>
                              <div className="text-xs font-medium text-neutral-500 mt-3 mb-1">Follow-up</div>
                              <pre className="whitespace-pre-wrap font-sans text-neutral-700">{l.followUp.body}</pre>
                            </>
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-medium text-neutral-500 mb-1">Their reply</div>
                          {l.reply?.at ? (
                            <>
                              <div className="text-xs text-neutral-500">
                                {l.reply.from} · {dateTime(l.reply.at)}
                              </div>
                              <p className="mt-1 text-neutral-800">{l.reply.snippet || "(no text)"}</p>
                              <p className="mt-2 text-xs text-neutral-400">Reply from {l.fromEmail} in your mail app.</p>
                            </>
                          ) : (
                            <p className="text-neutral-500">No reply yet.</p>
                          )}
                          {onList && l.status === "replied" && (
                            <button onClick={(e) => { e.stopPropagation(); onList(l); }} className={`${dark} mt-3 mr-2`}>
                              <Plus className="w-4 h-4" /> List this product
                            </button>
                          )}
                          {!["optout", "bounced"].includes(l.status) && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                await api(`/outreach/leads/${l._id}/optout`, { method: "POST" });
                                reload();
                              }}
                              className={`${ghost} mt-3`}
                            >
                              Don't email again
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </Table>
          {data.total > data.pageSize && (
            <div className="flex items-center gap-2 text-sm">
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className={ghost}>
                Previous
              </button>
              <span className="text-neutral-500">
                Page {page + 1} of {Math.ceil(data.total / data.pageSize)}
              </span>
              <button disabled={(page + 1) * data.pageSize >= data.total} onClick={() => setPage(page + 1)} className={ghost}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ───────────── Mailboxes ───────────── */

const today = () => new Date().toISOString().slice(0, 10);

function MailboxForm({ presets, initial, onSaved, onCancel }) {
  const editing = !!initial;
  const [f, setF] = useState(
    initial
      ? { fromName: initial.fromName, dailyCap: initial.dailyCap || "", startedAt: String(initial.startedAt || "").slice(0, 10), password: "" }
      : { email: "", fromName: "", preset: "zoho_in", smtpHost: "", smtpPort: 465, imapHost: "", imapPort: 993, password: "", startedAt: today(), dailyCap: "" }
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const body = { ...f, dailyCap: f.dailyCap === "" ? 0 : Number(f.dailyCap) };
      if (body.preset !== "custom") delete body.smtpHost;
      if (editing && !body.password) delete body.password;
      await (editing ? api(`/outreach/mailboxes/${initial._id}`, { method: "PATCH", body }) : api("/outreach/mailboxes", { method: "POST", body }));
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 text-sm">
      {!editing && (
        <>
          <label className="block">
            <span className="text-xs font-medium text-neutral-600">Email address</span>
            <input value={f.email} onChange={set("email")} placeholder="sam@yourdomain.com" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-neutral-600">Provider</span>
            <select value={f.preset} onChange={set("preset")} className={`${input} mt-1`}>
              {Object.entries(presets).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Other (enter servers)</option>
            </select>
          </label>
          {f.preset === "custom" && (
            <div className="grid grid-cols-[1fr_90px] gap-2">
              <input value={f.smtpHost} onChange={set("smtpHost")} placeholder="SMTP server" className={input} />
              <input value={f.smtpPort} onChange={set("smtpPort")} placeholder="465" className={input} />
              <input value={f.imapHost} onChange={set("imapHost")} placeholder="IMAP server (for replies)" className={input} />
              <input value={f.imapPort} onChange={set("imapPort")} placeholder="993" className={input} />
            </div>
          )}
        </>
      )}
      <label className="block">
        <span className="text-xs font-medium text-neutral-600">Sender name</span>
        <input value={f.fromName} onChange={set("fromName")} placeholder="Sam Lee" className={`${input} mt-1`} />
      </label>
      <label className="block">
        <span className="text-xs font-medium text-neutral-600">{editing ? "New app password (leave empty to keep)" : "App password"}</span>
        <input type="password" autoComplete="new-password" value={f.password} onChange={set("password")} className={`${input} mt-1`} />
        <span className="text-[11px] text-neutral-400">Stored encrypted. It's never shown again.</span>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs font-medium text-neutral-600">Started sending on</span>
          <input type="date" value={f.startedAt} onChange={set("startedAt")} className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-neutral-600">Emails per day</span>
          <input type="number" min="0" max="1000" value={f.dailyCap} onChange={set("dailyCap")} placeholder="Auto (warm-up)" className={`${input} mt-1`} />
        </label>
      </div>
      <p className="text-[11px] text-neutral-400">Type any number to set your own daily limit. Leave it empty for the automatic warm-up limit (8/day in week 1, 12 in week 2, 16 in week 3, 22 in week 4, then 30).</p>
      {err && <p className="text-red-600">{err}</p>}
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className={`${btn} text-neutral-600 hover:bg-neutral-100`}>
          Cancel
        </button>
        <button onClick={save} disabled={busy} className={dark}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? "Save" : "Test & add"}
        </button>
      </div>
    </div>
  );
}

function Mailboxes() {
  const { data, error, reload } = useApi("/outreach/mailboxes");
  const [form, setForm] = useState(null); // "new" | mailbox
  const [del, setDel] = useState(null);
  const [tests, setTests] = useState({});
  const test = async (mb) => {
    setTests((t) => ({ ...t, [mb._id]: "…" }));
    try {
      const { check } = await api(`/outreach/mailboxes/${mb._id}/test`, { method: "POST" });
      setTests((t) => ({ ...t, [mb._id]: check.smtp === true && check.imap === true ? "Sending and replies OK" : [check.smtp !== true && `Sending: ${check.smtp}`, check.imap !== true && `Replies: ${check.imap}`].filter(Boolean).join(" · ") }));
    } catch (e) {
      setTests((t) => ({ ...t, [mb._id]: e.message }));
    }
    reload();
  };
  const toggle = async (mb) => {
    try {
      await api(`/outreach/mailboxes/${mb._id}`, { method: "PATCH", body: { active: !mb.active } });
      setTests(t=>({...t,[mb._id]:""}));
    } catch(e){setTests(t=>({...t,[mb._id]:e.message}));return}
    reload();
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <p className="text-sm text-neutral-500">Connect with an app password. Enable IMAP to track replies and opt-outs.</p>
        <button onClick={() => setForm("new")} className={dark+" shrink-0 whitespace-nowrap"}>
          <Plus className="w-4 h-4" /> Add mailbox
        </button>
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <div className="h-32 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />
      ) : !data.mailboxes.length ? (
        <Empty>No mailboxes yet. Add one to start sending.</Empty>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {data.mailboxes.map((mb) => (
            <div key={mb._id} className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">{mb.email}</div>
                  <div className="text-xs text-neutral-500">
                    {mb.fromName || "No sender name"} · {mb.smtpHost}
                  </div>
                </div>
                {mb.active ? <Badge tone="ok">Active</Badge> : <Badge tone="bad">Paused</Badge>}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-neutral-50 py-2">
                  <div className="text-lg font-semibold tabular-nums">{mb.sent24}</div>
                  <div className="text-[11px] text-neutral-500">last 24h</div>
                </div>
                <div className="rounded-lg bg-neutral-50 py-2">
                  <div className="text-lg font-semibold tabular-nums">{mb.cap}</div>
                  <div className="text-[11px] text-neutral-500">{mb.dailyCap ? "daily cap" : "auto cap"}</div>
                </div>
                <div className="rounded-lg bg-neutral-50 py-2">
                  <div className="text-lg font-semibold tabular-nums">{mb.scheduled}</div>
                  <div className="text-[11px] text-neutral-500">scheduled</div>
                </div>
              </div>
              {mb.pausedReason && <p className="mt-2 text-xs text-red-600">{mb.pausedReason}</p>}
              {mb.lastError && <p className="mt-2 text-xs text-amber-700">Last problem ({ago(mb.lastErrorAt)}): {mb.lastError}</p>}
              <p className="mt-2 text-[11px] text-neutral-400">Replies checked {mb.imapHost ? ago(mb.imapCheckedAt) : "— no IMAP server"}</p>
              {tests[mb._id] && <p className="mt-1 text-xs text-neutral-600">{tests[mb._id]}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => test(mb)} className={ghost}>
                  Test
                </button>
                <button onClick={() => setForm(mb)} className={ghost}>
                  Edit
                </button>
                <button onClick={() => toggle(mb)} className={ghost}>
                  {mb.active ? "Pause" : "Resume"}
                </button>
                <button onClick={() => setDel(mb)} className={`${btn} text-red-600 hover:bg-red-50`}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Sheet open={!!form} onClose={() => setForm(null)} label="Mailbox">
        <h2 className="text-lg font-semibold tracking-tight pr-8 mb-3">{form === "new" ? "Add a mailbox" : `Edit ${form?.email || ""}`}</h2>
        {form && (
          <MailboxForm
            presets={data?.presets || {}}
            initial={form === "new" ? null : form}
            onCancel={() => setForm(null)}
            onSaved={() => {
              setForm(null);
              reload();
            }}
          />
        )}
      </Sheet>
      <Confirm
        open={!!del}
        title={`Remove ${del?.email}?`}
        cta="Remove"
        danger
        onClose={() => setDel(null)}
        onConfirm={async () => {
          await api(`/outreach/mailboxes/${del._id}`, { method: "DELETE" });
          reload();
        }}
      >
        Its scheduled emails go back to Approved. The history of what it sent stays.
      </Confirm>
    </div>
  );
}

/* ───────────── Settings ───────────── */

function Settings() {
  const { data, error, reload } = useApi("/outreach/settings");
  const opt = useApi("/outreach/optouts");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError,setSaveError]=useState("");
  const [optError,setOptError]=useState("");
  const [newOpt, setNewOpt] = useState("");
  useEffect(() => {
    if (data) setF(data);
  }, [data]);
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!f) return <div className="h-40 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />;
  const set = (k) => (e) => {
    setSaved(false);
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  };
  const save = async () => {
    setBusy(true);
    try {
      setSaveError("");
      const { defaults, ...body } = f;
      setF({ ...(await api("/outreach/settings", { method: "PUT", body })), defaults });
      setSaved(true);
    } catch(e){setSaveError(e.message)} finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5">
      <Card
        title="How drafts are written"
        sub="Instructions for the first email. Changes apply to new drafts and Rewrite."
        action={
          f.defaults && (f.guidance !== f.defaults.guidance || f.followUpGuidance !== f.defaults.followUpGuidance) ? (
            <button
              onClick={() => {
                setSaved(false);
                setF({ ...f, guidance: f.defaults.guidance, followUpGuidance: f.defaults.followUpGuidance });
              }}
              className="text-xs font-medium text-neutral-600 underline underline-offset-2 hover:text-neutral-950"
            >
              Reset to recommended
            </button>
          ) : null
        }
      >
        <textarea value={f.guidance} onChange={set("guidance")} rows={14} className={`${area} leading-relaxed`} />
      </Card>
      <Card title="Follow-up">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.followUpEnabled} onChange={set("followUpEnabled")} /> Send one follow-up if there's no reply after
          <input type="number" min="1" max="14" value={f.followUpDays} onChange={set("followUpDays")} className="h-8 w-16 rounded-lg border border-neutral-300 px-2" /> days
        </label>
        <textarea value={f.followUpGuidance} onChange={set("followUpGuidance")} rows={3} className={`${area} mt-3`} />
      </Card>
      <Card title="Added to every email" sub="{name} is the mailbox's sender name, {first} its first name.">
        <div className="space-y-3">
          <label className="block text-xs font-medium text-neutral-600">
            Signature
            <textarea value={f.signature} onChange={set("signature")} rows={3} className={`${area} mt-1`} />
          </label>
          <label className="block text-xs font-medium text-neutral-600">
            Opt-out line
            <input value={f.optoutLine} onChange={set("optoutLine")} className={`${input} mt-1`} />
          </label>
          <label className="block text-xs font-medium text-neutral-600">
            Postal address (required by US law for cold email)
            <input value={f.postalAddress} onChange={set("postalAddress")} placeholder="Company name, street, city, country" className={`${input} mt-1`} />
          </label>
        </div>
      </Card>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={busy} className={dark}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save settings
        </button>
        {saveError && <p role="alert" className="text-red-600">{saveError}</p>}
        {saved && <span className="text-sm text-emerald-700">Saved</span>}
      </div>
      <Card title="Never email" sub="Shared by every mailbox. Bounces and people who ask to stop are added automatically. Bounced addresses can never be emailed again.">
        <div className="flex gap-2">
          <input value={newOpt} style={{minWidth:0}} onChange={(e) => setNewOpt(e.target.value)} placeholder="email@domain.com or domain.com" className={`${input} max-w-xs`} />
          <button
            onClick={async () => {
              setOptError("");
              try { await api("/outreach/optouts", { method: "POST", body: { value: newOpt } }); }
              catch(e){setOptError(e.message);return}
              setNewOpt("");
              opt.reload();
            }}
            disabled={!newOpt.trim()}
            className={ghost}
          >
            Add
          </button>
        </div>
        {(optError||opt.error)&&<p role="alert" className="text-red-600">{optError||opt.error}</p>}
        <ul className="mt-3 divide-y divide-neutral-100 text-sm max-h-72 overflow-y-auto break-all">
          {(opt.data || []).map((o) => (
            <li key={o._id} className="flex items-center justify-between py-2">
              <span>
                {o.email || `*@${o.domain}`} <span className="text-xs text-neutral-400">· {o.reason} · {ago(o.createdAt)}</span>
              </span>
              {o.reason === "bounced" ? <span className="text-xs text-neutral-400">Always blocked</span> : <button
                onClick={async () => {
                  setOptError("");
                  try { await api(`/outreach/optouts/${o._id}`, { method: "DELETE" }); }
                  catch(e){setOptError(e.message);return}
                  opt.reload();
                }}
                className="text-xs text-neutral-500 hover:text-red-600"
              >
                Remove
              </button>}
            </li>
          ))}
          {opt.data && !opt.data.length && <li className="py-2 text-neutral-500">Nobody yet.</li>}
        </ul>
      </Card>
    </div>
  );
}

export default function Outreach({direct,onDirect,onList}) {
  const [tab, setTab] = useState(() => {
    try {
      const selected = (direct && new URLSearchParams(location.search).get("tab")) || sessionStorage.getItem("outreach-tab");
      return TABS.some(([id])=>id===selected) || (direct && selected==="direct") ? selected : "overview";
    } catch {
      return "overview";
    }
  });
  useEffect(() => {
    try {
      if(direct) window.history.replaceState(window.history.state,"","?admin=outreach&tab="+tab);
      sessionStorage.setItem("outreach-tab", tab);
    } catch {}
  }, [tab]);
  const [camp, setCamp] = useState("");
  const { data: campaigns, error: campaignError, reload: reloadCampaigns } = useApi("/outreach/campaigns");
  const shared = { campaigns, camp, setCamp };
  return (
    <div className="space-y-5">
      <PageHead title="Outreach" sub="Write to founders from your mailboxes, a few at a time, and track what comes back." />
      <Segmented options={direct?[...TABS,["direct","Direct email"]]:TABS} value={tab} onChange={v=>{setTab(v);if(v==="direct")onDirect?.()}} />
      {campaignError && <ErrorNote message={campaignError} onRetry={reloadCampaigns}/>}
      {tab==="direct" && direct}
      {tab === "overview" && <Overview {...shared} />}
      {tab === "campaigns" && (
        <Campaigns
          campaigns={campaigns}
          reload={reloadCampaigns}
          openQueue={(id) => {
            setCamp(id);
            setTab("queue");
          }}
        />
      )}
      {tab === "queue" && <Queue {...shared} reloadCampaigns={reloadCampaigns} />}
      {tab === "sent" && <Sent {...shared} onList={onList} />}
      {tab === "mailboxes" && <Mailboxes />}
      {tab === "settings" && <Settings />}
    </div>
  );
}
