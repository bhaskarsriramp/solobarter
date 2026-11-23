import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { api, useApi, PageHead, Badge, Chips, Empty, ErrorNote, Confirm, ago } from "./ui";

/**
 * Personal DMs to founders you know (your followers). Paste their website and name, we read the
 * site and draft a short DM. You copy it and send it yourself; nothing is sent from here.
 */

const input = "w-full h-10 rounded-lg border border-neutral-300 px-3 text-sm bg-white focus:outline-none focus:border-neutral-950";
const btn = "inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium transition disabled:opacity-50";
const ghost = `${btn} border border-neutral-200 bg-white hover:bg-neutral-50`;
const dark = `${btn} bg-neutral-950 text-white hover:bg-neutral-800`;

const PLATFORMS = [
  ["x", "X"],
  ["linkedin", "LinkedIn"],
  ["other", "Other"],
];
const STATUS = {
  reading: ["info", "Reading site"],
  ready: ["", "To send"],
  failed: ["warn", "Couldn't read site"],
  sent: ["ok", "Sent"],
};

function NewDm({ onAdded }) {
  const [f, setF] = useState({ name: "", website: "", platform: "x", note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await api("/dms", { method: "POST", body: f });
      setMsg(r.existing ? `You already have a DM for ${r.dm.domain}. It's in the list below.` : "");
      setF({ name: "", website: "", platform: f.platform, note: "" });
      onAdded();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_1.3fr_auto]">
        <label className="block">
          <span className="text-xs font-medium text-neutral-600">Founder's name</span>
          <input id="dm-name" value={f.name} onChange={set("name")} placeholder="Anna Lee" className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-neutral-600">Their product's website</span>
          <input id="dm-website" value={f.website} onChange={set("website")} placeholder="acme.com" required className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-neutral-600">Sending on</span>
          <select id="dm-platform" value={f.platform} onChange={set("platform")} className={`${input} mt-1 sm:w-32`}>
            {PLATFORMS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="text-xs font-medium text-neutral-600">Anything personal to mention (optional)</span>
        <input id="dm-note" value={f.note} onChange={set("note")} placeholder="e.g. liked their launch post last week" className={`${input} mt-1`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || !f.website.trim()} className={dark}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Generate DM
        </button>
        <span className="text-xs text-neutral-500">We read the website (about 30 seconds) and write the draft. You send it yourself.</span>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {msg && <p className="text-sm text-neutral-600">{msg}</p>}
    </form>
  );
}

function DmCard({ dm, onChange }) {
  const [text, setText] = useState(dm.draft);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [del, setDel] = useState(false);
  const ref = useRef(null);
  useEffect(() => setText(dm.draft), [dm.draft]);
  const dirty = text !== dm.draft;

  const run = async (key, fn) => {
    setBusy(key);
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
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ref.current?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    if (dirty) api(`/dms/${dm._id}`, { method: "PATCH", body: { draft: text } }).then(onChange).catch(() => {});
  };
  const [tone, label] = STATUS[dm.status] || STATUS.ready;
  const r = dm.research || {};
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{dm.name || dm.domain}</span>
            <Badge tone={tone}>{label}</Badge>
            <span className="text-xs text-neutral-500">{PLATFORMS.find(([k]) => k === dm.platform)?.[1]}</span>
          </div>
          <div className="text-xs text-neutral-500 truncate">
            <a href={dm.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-neutral-950">
              {dm.domain} <ExternalLink className="w-3 h-3" />
            </a>
            {r.name ? ` · ${r.name}` : ""}
            {r.tagline ? ` · ${r.tagline}` : ""}
            {dm.sentAt ? ` · sent ${ago(dm.sentAt)}` : ""}
          </div>
        </div>
        <button onClick={() => setDel(true)} className="p-2 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50" aria-label="Delete">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {dm.status === "reading" ? (
        <div className="flex items-center gap-2 text-sm text-neutral-500 py-4">
          <Loader2 className="w-4 h-4 animate-spin" /> Reading {dm.domain} and writing the DM…
        </div>
      ) : dm.status === "failed" && !dm.draft ? (
        <p className="text-sm text-amber-700">{dm.error || "Couldn't read the website."} Check the address, or try Regenerate.</p>
      ) : (
        <>
          <textarea
            ref={ref}
            id={`dm-${dm._id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={Math.min(12, Math.max(5, text.split("\n").length + 2))}
            className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-[15px] leading-relaxed focus:outline-none focus:border-neutral-950"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={copy} className={dark}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy DM"}
            </button>
            {dm.status !== "sent" ? (
              <button onClick={() => run("sent", () => api(`/dms/${dm._id}`, { method: "PATCH", body: { sent: true, ...(dirty ? { draft: text } : {}) } }))} disabled={!!busy} className={ghost}>
                {busy === "sent" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Mark sent
              </button>
            ) : (
              <button onClick={() => run("unsent", () => api(`/dms/${dm._id}`, { method: "PATCH", body: { sent: false } }))} disabled={!!busy} className={ghost}>
                Move back to To send
              </button>
            )}
            <button onClick={() => run("regen", () => api(`/dms/${dm._id}/regenerate`, { method: "POST" }))} disabled={!!busy} className={ghost}>
              {busy === "regen" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Regenerate
            </button>
            {dirty && (
              <button onClick={() => run("save", () => api(`/dms/${dm._id}`, { method: "PATCH", body: { draft: text } }))} disabled={!!busy} className={ghost}>
                Save edits
              </button>
            )}
            <span className="ml-auto text-xs text-neutral-400 tabular-nums">{words} words</span>
          </div>
        </>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <Confirm
        open={del}
        title={`Delete the DM for ${dm.name || dm.domain}?`}
        cta="Delete"
        danger
        onClose={() => setDel(false)}
        onConfirm={async () => {
          await api(`/dms/${dm._id}`, { method: "DELETE" });
          onChange();
        }}
      >
        The draft is removed. You can generate it again later.
      </Confirm>
    </div>
  );
}

export default function PersonalDm() {
  const { data, error, reload } = useApi("/dms");
  const [tab, setTab] = useState("todo");
  const reading = data?.rows?.some((r) => r.status === "reading");
  // Refresh while drafts are being written.
  useEffect(() => {
    if (!reading) return undefined;
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [reading, reload]);
  const rows = (data?.rows || []).filter((r) => (tab === "sent" ? r.status === "sent" : r.status !== "sent"));
  return (
    <div className="space-y-5">
      <PageHead title="Personal DM" sub="Write to founders you know. Add their website and name, copy the draft, and send it yourself." />
      <NewDm onAdded={reload} />
      <Chips
        options={[
          ["todo", "To send"],
          ["sent", "Sent"],
        ]}
        value={tab}
        onChange={setTab}
        counts={data?.counts}
      />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data ? (
        <div className="h-40 rounded-2xl border border-neutral-200 animate-pulse bg-neutral-50" />
      ) : !rows.length ? (
        <Empty>{tab === "sent" ? "Nothing marked sent yet." : "No DMs waiting. Add a founder above."}</Empty>
      ) : (
        <div className="space-y-3">
          {rows.map((dm) => (
            <DmCard key={dm._id} dm={dm} onChange={reload} />
          ))}
        </div>
      )}
    </div>
  );
}
