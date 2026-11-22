import React, { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Ban, Circle, Clock, Crown, ExternalLink, Globe, LogOut, Monitor, Pause, Play, Smartphone, Trash2, Wallet, ShieldCheck, Loader2, Hand } from "lucide-react";
import { StartupLogo } from "../../components/trade";
import { Sheet } from "../../components/pool";
import { Sk, SkRow } from "../../components/Skeleton";
import { api, useApi, Card, Badge, Chips, Confirm, Table, Empty, ErrorNote, num, usd, money, dateTime, dateOnly, ago, dur, countryName } from "./ui";

const TABS = [
  ["timeline", "Timeline"],
  ["seats", "Seats"],
  ["claims", "Claims"],
  ["payments", "Payments"],
  ["credits", "Credits"],
  ["emails", "Emails"],
  ["visits", "Visits"],
];
const GROUPS = [
  ["all", "Everything"],
  ["account", "Account"],
  ["seats", "Seats"],
  ["claims", "Claims"],
  ["payments", "Payments"],
  ["credits", "Credits"],
  ["emails", "Emails"],
  ["visits", "Visits"],
  ["admin", "Admin actions"],
];
const DOT = { ok: "bg-emerald-500", warn: "bg-amber-500", bad: "bg-red-500", admin: "bg-sky-600" };

export default function UserDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get("tab")) ? params.get("tab") : "timeline";
  const info = useApi(`/users/${id}`);
  const timeline = useApi(tab === "timeline" ? `/users/${id}/timeline` : null);
  const records = useApi(tab !== "timeline" ? `/users/${id}/records` : null);
  const [group, setGroup] = useState("all");
  const [dialog, setDialog] = useState(null); // which control is open
  const [notice, setNotice] = useState("");

  const u = info.data?.user;
  const s = info.data?.startup;
  const st = info.data?.stats;

  const [holdReason, setHoldReason] = useState("");
  const act = async (action, body = {}) => {
    const r = await api(`/users/${id}/action`, { method: "POST", body: { action, ...body } });
    if (r.deleted) {
      navigate("/admin/users", { replace: true });
      return;
    }
    setNotice("Done.");
    info.reload();
    timeline.reload();
    records.reload();
  };

  const items = useMemo(() => (timeline.data?.items || []).filter((i) => group === "all" || i.group === group), [timeline.data, group]);
  const groupCounts = useMemo(() => {
    const c = { all: timeline.data?.items?.length || 0 };
    for (const i of timeline.data?.items || []) c[i.group] = (c[i.group] || 0) + 1;
    return c;
  }, [timeline.data]);

  if (info.error) {
    return (
      <div className="space-y-4">
        <Back />
        <ErrorNote message={info.error} onRetry={info.reload} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Back />

      {/* Who */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        {!u ? (
          <div className="flex gap-4">
            <Sk className="w-14 h-14" rounded="rounded-xl" />
            <div className="flex-1">
              <Sk className="h-6 w-64" />
              <Sk className="mt-3 h-4 w-96 max-w-full" />
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start gap-4">
              {s ? <StartupLogo name={s.name} src={s.logoUrl} size="w-14 h-14" /> : <div className="w-14 h-14 rounded-xl bg-neutral-100 flex items-center justify-center text-lg font-semibold">{u.email[0].toUpperCase()}</div>}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-semibold tracking-tight break-all">{u.email}</h1>
                  {u.online && (
                    <Badge tone="ok">
                      <Circle className="w-2 h-2 fill-emerald-500 text-emerald-500" /> Online now
                    </Badge>
                  )}
                  {u.role === "admin" && <Badge tone="dark">Admin</Badge>}
                  {u.status === "banned" ? <Badge tone="bad">Banned</Badge> : u.verified ? <Badge tone="ok">Verified</Badge> : <Badge tone="warn">Not verified</Badge>}
                  {s?.lifetimeAt && <Badge tone="info">Lifetime{s.lifetimeBy === "admin" ? " (granted)" : ""}</Badge>}
                  {s && s.status !== "active" && <Badge tone="warn">Startup {s.status}</Badge>}
                  {s?.claimBlock && <Badge tone="bad">{s.claimBlock.kind === "hold" ? "Claims paused" : "Claims paused: open report"}</Badge>}
                </div>
                {s && (
                  <div className="mt-1 text-sm text-neutral-600">
                    {s.name} ·{" "}
                    <a href={s.website || `https://${s.domain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:underline">
                      {s.domain} <ExternalLink className="w-3 h-3" />
                    </a>
                    {s.tagline ? <span className="text-neutral-400"> · {s.tagline}</span> : null}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Joined {dateTime(u.createdAt)}
                  </span>
                  <span>Last active {ago(u.lastActiveAt)}</span>
                  {u.client?.browser && (
                    <span className="inline-flex items-center gap-1">
                      {u.client.device === "mobile" ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                      {[u.client.browser, u.client.browserVersion].filter(Boolean).join(" ")} on {u.client.os}
                    </span>
                  )}
                  {u.client?.country && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5" /> {countryName(u.client.country)}
                    </span>
                  )}
                  {u.client?.ip && <span className="font-mono-geist">{u.client.ip}</span>}
                </div>
                {u.status === "banned" && (
                  <p className="mt-2 text-sm text-red-700">
                    Banned {dateTime(u.bannedAt)}
                    {u.banReason ? `: ${u.banReason}` : ""}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-px rounded-xl overflow-hidden border border-neutral-200 bg-neutral-200">
              {[
                [dur(u.activeSeconds), "Time in app"],
                [num(u.visits), "Visits"],
                [num(u.signIns), "Sign-ins"],
                [num((st.seats.approved || 0) + (st.seats.claimed || 0) + (st.seats.pending || 0)), `Seats · ${num(st.seats.approved || 0)} live`],
                [num(st.claimsMade), `Claims made · ${num(st.openClaims)} open`],
                [num(st.claimsGiven), "Seats claimed by others"],
                [usd(st.creditsCents), "Credits"],
                [st.paid.length ? st.paid.map((p) => money(p.amount, p.currency)).join(" + ") : "—", "Paid"],
              ].map(([v, l]) => (
                <div key={l} className="bg-white px-3 py-3">
                  <div className="text-base font-semibold tabular-nums truncate">{v}</div>
                  <div className="text-[11px] text-neutral-500 leading-tight">{l}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Controls */}
      {u && (
        <Card title="Controls" sub={u.role === "admin" ? "Admin accounts can't be banned or deleted here." : "Every action is recorded in this founder's timeline with your email."}>
          {notice && <p className="mb-3 text-sm text-emerald-700">{notice}</p>}
          {s?.claimBlock && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {s.claimBlock.kind === "hold" ? (
                <>
                  <b>Claiming is paused</b>
                  {s.claimHold?.by ? ` (by ${s.claimHold.by}, ${ago(s.claimHold.at)})` : ""}: {s.claimBlock.reason || "no reason given"}. Only you can lift it.
                </>
              ) : (
                <>
                  <b>Claiming is paused until their reported {s.claimBlock.claims.length === 1 ? "code is" : "codes are"} fixed.</b> This lifts by itself when they send a working code
                  or restore access:
                  <ul className="mt-1.5 space-y-0.5">
                    {s.claimBlock.claims.map((c) => (
                      <li key={c._id}>
                        · {c.claimer} reported their {c.what} ({c.plan} · {c.months} mo){c.fixBy ? `, fix by ${dateTime(c.fixBy)}` : ", waiting for you in Seat reports"}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Ctl icon={LogOut} onClick={() => setDialog("signout")}>Sign out everywhere</Ctl>
            {u.role !== "admin" &&
              (u.status === "banned" ? (
                <Ctl icon={ShieldCheck} onClick={() => setDialog("unban")}>Unban</Ctl>
              ) : (
                <Ctl icon={Ban} tone="bad" onClick={() => setDialog("ban")}>Ban</Ctl>
              ))}
            {s && (s.status === "paused" ? <Ctl icon={Play} onClick={() => setDialog("activate")}>Activate startup</Ctl> : s.status === "active" ? <Ctl icon={Pause} onClick={() => setDialog("pause")}>Pause startup</Ctl> : null)}
            {s && (s.lifetimeAt ? <Ctl icon={Crown} onClick={() => setDialog("revoke_lifetime")}>Remove Lifetime</Ctl> : <Ctl icon={Crown} onClick={() => setDialog("grant_lifetime")}>Grant Lifetime</Ctl>)}
            {s && <Ctl icon={Wallet} onClick={() => setDialog("adjust")}>Adjust credits</Ctl>}
            {s &&
              u.role !== "admin" &&
              (s.claimHold ? (
                <Ctl icon={Hand} onClick={() => setDialog("lift_claims_hold")}>Lift claim pause</Ctl>
              ) : (
                <Ctl icon={Hand} tone="bad" onClick={() => setDialog("hold_claims")}>Pause claiming</Ctl>
              ))}
            {u.role !== "admin" && (
              <Ctl icon={Trash2} tone="bad" onClick={() => setDialog("delete")}>
                Delete account
              </Ctl>
            )}
          </div>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-neutral-200 overflow-x-auto">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            onClick={() => setParams(k === "timeline" ? {} : { tab: k }, { replace: true })}
            className={`h-10 px-3.5 -mb-px border-b-2 text-sm whitespace-nowrap ${tab === k ? "border-neutral-950 font-medium" : "border-transparent text-neutral-500 hover:text-neutral-950"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "timeline" && (
        <div className="space-y-4">
          <Chips options={GROUPS} value={group} onChange={setGroup} counts={groupCounts} />
          {timeline.error && <ErrorNote message={timeline.error} onRetry={timeline.reload} />}
          {!timeline.data ? (
            <div className="space-y-2">
              <SkRow logo={false} />
              <SkRow logo={false} />
              <SkRow logo={false} />
            </div>
          ) : !items.length ? (
            <Empty>Nothing in this group yet.</Empty>
          ) : (
            <ol className="relative rounded-2xl border border-neutral-200 bg-white divide-y divide-neutral-100">
              {items.map((i, n) => (
                <li key={n} className="flex gap-3 px-4 py-3">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOT[i.tone] || "bg-neutral-300"}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-neutral-900 break-words">
                      {i.text}
                      {i.link && (
                        <a href={i.link} target="_blank" rel="noreferrer" className="ml-1.5 text-xs text-neutral-500 underline underline-offset-2">
                          open
                        </a>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-neutral-500">
                      {dateTime(i.at)} · <span className="capitalize">{i.group}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {tab !== "timeline" && (records.error ? <ErrorNote message={records.error} onRetry={records.reload} /> : !records.data ? <Sk className="h-48 w-full" /> : <RecordsTab tab={tab} r={records.data} />)}

      {/* Dialogs */}
      {u && (
        <>
          <Confirm open={dialog === "signout"} title="Sign out everywhere?" cta="Sign out" onClose={() => setDialog(null)} onConfirm={() => act("signout")}>
            Every session on every device ends. {u.email} can sign straight back in.
          </Confirm>
          <Confirm open={dialog === "unban"} title={`Unban ${u.email}?`} cta="Unban" onClose={() => setDialog(null)} onConfirm={() => act("unban")}>
            The account can sign in again, its startup shows on SoloSaaS again, and any email or website block is lifted.
          </Confirm>
          <Confirm open={dialog === "pause"} title={`Pause ${s?.name}?`} cta="Pause" onClose={() => setDialog(null)} onConfirm={() => act("pause")}>
            The startup disappears from Explore and can't claim or be claimed. The founder can still sign in. Open claims carry on.
          </Confirm>
          <Confirm open={dialog === "activate"} title={`Activate ${s?.name}?`} cta="Activate" onClose={() => setDialog(null)} onConfirm={() => act("activate")}>
            The startup shows on SoloSaaS again and can claim.
          </Confirm>
          <Confirm open={dialog === "hold_claims"} title={`Pause claiming for ${s?.name}?`} cta="Pause claiming" danger onClose={() => setDialog(null)} onConfirm={() => act("hold_claims", { reason: holdReason })}>
            They can still sign in, offer seats and be claimed, but Claim now shows them why they can't claim, with this reason. It stays until you lift it.
            <textarea
              value={holdReason}
              onChange={(e) => setHoldReason(e.target.value)}
              rows={3}
              placeholder="Reason they'll see, e.g. A code you gave didn't work. Email us to sort it out."
              className="mt-3 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-950 focus:outline-none focus:border-neutral-950"
            />
          </Confirm>
          <Confirm open={dialog === "lift_claims_hold"} title={`Lift the claim pause on ${s?.name}?`} cta="Lift pause" onClose={() => setDialog(null)} onConfirm={() => act("lift_claims_hold")}>
            {s?.name} can claim again straight away{s?.claimBlock?.kind === "reported" ? ", once their open reports are fixed" : ""}. Reason it was paused: {s?.claimHold?.reason || "none given"}.
          </Confirm>
          <Confirm open={dialog === "grant_lifetime"} title="Grant Lifetime?" cta="Grant" onClose={() => setDialog(null)} onConfirm={() => act("grant_lifetime")}>
            {s?.name} gets Lifetime without paying: no claim fees, up to 10 claims a month. It doesn't use up one of the 100 paid deals.
          </Confirm>
          <Confirm open={dialog === "revoke_lifetime"} title="Remove Lifetime?" cta="Remove" danger onClose={() => setDialog(null)} onConfirm={() => act("revoke_lifetime")}>
            {s?.name} goes back to paying the claim fee from their next claim. {s?.lifetimeBy === "payment" ? "They paid for it, so refund them in Razorpay if that's the reason." : ""}
          </Confirm>
          <Confirm
            open={dialog === "delete"}
            title={`Delete ${u.email}?`}
            cta="Delete for good"
            danger
            confirmText={u.email}
            onClose={() => setDialog(null)}
            onConfirm={(typed) => act("delete", { confirm: typed })}
          >
            <p>This can't be undone. The account, its sign-in history and visits are removed{s ? `, and ${s.name}'s seats and credits with it` : ""}.</p>
            {s && <p className="mt-2">If {s.name} ever had claims with other founders, its name stays on those claims so their history still makes sense, and the website can sign up again. Payments are kept as financial records.</p>}
            {st?.openClaims > 0 && <p className="mt-2 font-medium text-red-700">{st.openClaims} claim{st.openClaims === 1 ? " is" : "s are"} still open. Complete or refund {st.openClaims === 1 ? "it" : "them"} first.</p>}
          </Confirm>
          <BanDialog open={dialog === "ban"} email={u.email} domain={s?.domain} onClose={() => setDialog(null)} onBan={(body) => act("ban", body)} />
          <AdjustDialog open={dialog === "adjust"} name={s?.name} balance={st?.creditsCents} onClose={() => setDialog(null)} onAdjust={(body) => act("adjust_credits", body)} />
        </>
      )}
    </div>
  );
}

function Back() {
  return (
    <Link to="/admin/users" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-950">
      <ArrowLeft className="w-4 h-4" /> Users
    </Link>
  );
}

function Ctl({ icon: Icon, tone, children, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`h-9 px-3 rounded-lg border text-sm inline-flex items-center gap-1.5 transition ${tone === "bad" ? "border-red-200 text-red-700 hover:bg-red-50" : "border-neutral-300 hover:border-neutral-950"}`}
    >
      <Icon className="w-4 h-4" /> {children}
    </button>
  );
}

function BanDialog({ open, email, domain, onClose, onBan }) {
  const [reason, setReason] = useState("");
  const [blockEmail, setBlockEmail] = useState(true);
  const [blockDomain, setBlockDomain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await onBan({ reason, blockEmail, blockDomain });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="Ban account">
      <h2 className="text-lg font-semibold pr-8">Ban {email}?</h2>
      <p className="mt-2 text-sm text-neutral-600">They're signed out everywhere and can't sign in. Their startup disappears from SoloSaaS and can't claim. Open claims carry on. You can unban later.</p>
      <label className="mt-4 block text-sm">
        Reason (only admins see it)
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1.5 w-full h-10 rounded-lg border border-neutral-300 px-3 text-sm" placeholder="e.g. fake codes" />
      </label>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={blockEmail} onChange={(e) => setBlockEmail(e.target.checked)} className="accent-neutral-950" /> Block this email from signing up again
      </label>
      {domain && (
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={blockDomain} onChange={(e) => setBlockDomain(e.target.checked)} className="accent-neutral-950" /> Block {domain} from being added again
        </label>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="h-10 px-4 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">
          Cancel
        </button>
        <button onClick={go} disabled={busy} className="h-10 px-4 rounded-lg bg-red-600 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Ban
        </button>
      </div>
    </Sheet>
  );
}

function AdjustDialog({ open, name, balance, onClose, onAdjust }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await onAdjust({ amountDollars: amount, note });
      setAmount("");
      setNote("");
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="Adjust credits">
      <h2 className="text-lg font-semibold pr-8">Adjust {name}'s credits</h2>
      <p className="mt-2 text-sm text-neutral-600">Balance now {usd(balance)}. Use a negative number to remove credits. The note shows in their credit history.</p>
      <div className="mt-4 grid grid-cols-[120px_1fr] gap-2">
        <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="± dollars" className="h-10 rounded-lg border border-neutral-300 px-3 text-sm" />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note" className="h-10 rounded-lg border border-neutral-300 px-3 text-sm" />
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="h-10 px-4 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">
          Cancel
        </button>
        <button onClick={go} disabled={busy || !Number(amount)} className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-40">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Apply
        </button>
      </div>
    </Sheet>
  );
}

const SEAT_TONE = { approved: "ok", pending: "warn", claimed: "info", rejected: "bad", withdrawn: "" };
const CLAIM_TONE = { active: "info", disputed: "warn", done: "ok", refunded: "bad" };
const PAY_TONE = { success: "ok", failed: "bad", abandoned: "warn", initiated: "" };
const PAY_LABEL = { success: "Paid", failed: "Failed", abandoned: "Closed checkout", initiated: "Opened checkout" };

function RecordsTab({ tab, r }) {
  if (tab === "seats") {
    if (!r.seats.length) return <Empty>No seats.</Empty>;
    return (
      <Table head={["Seat", "Value", "Status", "Submitted", "Reviewed"]}>
        {r.seats.map((x) => (
          <tr key={x._id}>
            <td className="px-3 py-2.5">
              {x.plan?.name} · {x.months} mo <span className="text-xs text-neutral-400 font-mono-geist">••{x.hint}</span>
            </td>
            <td className="px-3 py-2.5 tabular-nums">{usd(x.valueCents)}</td>
            <td className="px-3 py-2.5">
              <Badge tone={SEAT_TONE[x.status]}>{x.status === "withdrawn" ? "cancelled" : x.status}</Badge>
              {x.rejectReason && <div className="text-xs text-red-600 mt-0.5">{x.rejectReason}</div>}
            </td>
            <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(x.createdAt)}</td>
            <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(x.reviewedAt)}</td>
          </tr>
        ))}
      </Table>
    );
  }
  if (tab === "claims") {
    if (!r.claims.length) return <Empty>No claims.</Empty>;
    return (
      <Table head={["Direction", "With", "Seat", "Credits", "Fee", "Status", "When"]}>
        {r.claims.map((c) => (
          <tr key={c._id}>
            <td className="px-3 py-2.5 text-xs">{c.role === "claimer" ? "Claimed" : "Their seat claimed"}</td>
            <td className="px-3 py-2.5">{(c.role === "claimer" ? c.giver : c.claimer)?.name || "—"}</td>
            <td className="px-3 py-2.5 whitespace-nowrap">
              {c.plan?.name} · {c.months} mo
            </td>
            <td className="px-3 py-2.5 tabular-nums">{usd(c.valueCents)}</td>
            <td className="px-3 py-2.5 text-xs">{c.role !== "claimer" ? "—" : c.feeReason === "first" ? "First claim free" : c.feeReason === "lifetime" ? "Lifetime" : c.feeReason === "paid" ? usd(c.feeCents) : "Off"}</td>
            <td className="px-3 py-2.5">
              <Badge tone={CLAIM_TONE[c.state]}>{c.state}</Badge>
              {c.report && <div className="text-xs text-neutral-500 mt-0.5">{c.report.reason}</div>}
            </td>
            <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(c.createdAt)}</td>
          </tr>
        ))}
      </Table>
    );
  }
  if (tab === "payments") {
    if (!r.payments.length) return <Empty>No payments.</Empty>;
    return (
      <Table head={["What", "Amount", "Status", "Country", "Razorpay", "When"]}>
        {r.payments.map((p) => (
          <tr key={p._id}>
            <td className="px-3 py-2.5">{p.kind === "lifetime" ? "Lifetime" : "Claim fee"}</td>
            <td className="px-3 py-2.5 tabular-nums">{money(p.amount, p.currency)}</td>
            <td className="px-3 py-2.5">
              <Badge tone={PAY_TONE[p.status]}>{PAY_LABEL[p.status]}</Badge>
            </td>
            <td className="px-3 py-2.5 text-xs">{countryName(p.country) || "—"}</td>
            <td className="px-3 py-2.5 text-xs font-mono-geist text-neutral-500">{p.rzpPaymentId || p.rzpOrderId}</td>
            <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(p.paidAt || p.createdAt)}</td>
          </tr>
        ))}
      </Table>
    );
  }
  if (tab === "credits") {
    return (
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold mb-2">Credit ledger</h3>
          {!r.credits.length ? (
            <Empty>No credit movements.</Empty>
          ) : (
            <Table head={["Type", "Amount", "Note", "When"]}>
              {r.credits.map((t) => (
                <tr key={t._id}>
                  <td className="px-3 py-2.5 text-xs capitalize">{t.type}</td>
                  <td className={`px-3 py-2.5 tabular-nums ${t.amount > 0 ? "text-emerald-700" : ""}`}>{(t.amount > 0 ? "+" : "") + usd(t.amount)}</td>
                  <td className="px-3 py-2.5 text-xs text-neutral-600">{t.description}</td>
                  <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(t.at)}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-2">Cash wallet (fees paid and refunded)</h3>
          {!r.wallet.length ? (
            <Empty>No wallet movements.</Empty>
          ) : (
            <Table head={["Type", "Amount", "Note", "When"]}>
              {r.wallet.map((t) => (
                <tr key={t._id}>
                  <td className="px-3 py-2.5 text-xs">{t.type.replace(/_/g, " ")}</td>
                  <td className={`px-3 py-2.5 tabular-nums ${t.amount > 0 ? "text-emerald-700" : ""}`}>{(t.amount > 0 ? "+" : "") + usd(t.amount)}</td>
                  <td className="px-3 py-2.5 text-xs text-neutral-600">{t.description}</td>
                  <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(t.at)}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      </div>
    );
  }
  if (tab === "emails") {
    if (!r.mails.length) return <Empty>No emails sent.</Empty>;
    return (
      <Table head={["Email", "Sent"]}>
        {r.mails.map((m) => (
          <tr key={m._id}>
            <td className="px-3 py-2.5 capitalize">{String(m.template).replace(/_/g, " ")}</td>
            <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{dateTime(m.sentAt)}</td>
          </tr>
        ))}
      </Table>
    );
  }
  if (tab === "visits") {
    if (!r.visits.length) return <Empty>No visits recorded yet. Visits are counted from now on.</Empty>;
    return (
      <Table head={["Started", "Time", "Screens", "Where they spent it", "Device"]}>
        {r.visits.map((v) => (
          <tr key={v._id}>
            <td className="px-3 py-2.5 text-xs whitespace-nowrap">{dateTime(v.startedAt)}</td>
            <td className="px-3 py-2.5 tabular-nums">{dur(v.activeSeconds)}</td>
            <td className="px-3 py-2.5 tabular-nums">{num(v.views)}</td>
            <td className="px-3 py-2.5 text-xs text-neutral-600">
              {Object.entries(v.pages || {})
                .sort((a, b) => (b[1]?.s || 0) - (a[1]?.s || 0))
                .map(([k, x]) => `${k} ${dur(x?.s)}`)
                .join(" · ")}
            </td>
            <td className="px-3 py-2.5 text-xs text-neutral-500 whitespace-nowrap">{[v.browser, v.os, v.device, countryName(v.country)].filter(Boolean).join(" · ")}</td>
          </tr>
        ))}
      </Table>
    );
  }
  return null;
}
