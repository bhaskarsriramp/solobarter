import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Mail, X } from "lucide-react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function matchesDomain(email, domain) {
  const host = email.split("@")[1]?.toLowerCase() || "";
  const d = (domain || "").toLowerCase();
  return !!d && (host === d || host.endsWith("." + d));
}

/**
 * Email step after the profile. Closes only through the × button or
 * "Back to profile" — clicks on the backdrop do nothing, so a stray tap
 * never loses the founder's progress.
 */
export default function SignUpDialog({ open, domain, name, logoUrl, draftId, onClose, onBack }) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSentTo("");
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const value = email.trim().toLowerCase();
  const hasHost = (value.split("@")[1] || "").length > 0;
  const valid = EMAIL_RE.test(value);
  const ok = valid && matchesDomain(value, domain);

  // Helper line under the field: neutral → warning → confirmed.
  let hint = { tone: "muted", text: `Use your email at @${domain}` };
  if (ok) hint = { tone: "ok", text: `Looks good. It matches ${domain}.` };
  else if (valid) hint = { tone: "warn", text: `This email isn't at @${domain}. Only ${domain} emails can claim ${name || domain}.` };
  else if (hasHost && touched) hint = { tone: "warn", text: `Enter a full email, like you@${domain}` };

  const submit = async (e) => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, draftId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't send the link. Try again.");
      setSentTo(value);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toneClass = { muted: "text-neutral-500", warn: "text-amber-700", ok: "text-emerald-700" }[hint.tone];
  const borderClass = ok
    ? "border-emerald-600"
    : hint.tone === "warn"
    ? "border-amber-500"
    : "border-neutral-300 focus-within:border-neutral-950";

  return (
    <div className="sheet-backdrop fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-neutral-950/40 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Create your account">
      <div className="sheet w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white text-neutral-950 border border-neutral-200 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] p-6 sm:p-7 relative">
        <div className="sheet-grab" aria-hidden="true" />
        <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100" aria-label="Close">
          <X className="w-4 h-4" />
        </button>

        {!sentTo && onBack && (
          <button onClick={onBack} className="mb-5 -ml-1 inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-950">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to profile
          </button>
        )}

        <div className="flex items-center gap-3 pr-8">
          <div className="w-11 h-11 rounded-xl border border-neutral-200 p-1.5 flex items-center justify-center overflow-hidden shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain" onError={(e) => (e.currentTarget.style.display = "none")} />
            ) : (
              <span className="text-sm font-semibold">{(name || domain).slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-semibold truncate">{name || domain}</div>
            <div className="text-xs text-neutral-500 truncate">{domain}</div>
          </div>
        </div>

        {sentTo ? (
          <div className="mt-7">
            <div className="w-10 h-10 rounded-full bg-brand-600 text-white flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">Check your inbox</h2>
            <p className="mt-1.5 text-sm text-neutral-500 leading-relaxed">
              We sent a link to <span className="text-neutral-950 font-medium">{sentTo}</span>. Open it to set your password. It works for 10 minutes.
            </p>
            <button onClick={() => setSentTo("")} className="mt-5 text-xs text-neutral-500 hover:text-neutral-950 underline underline-offset-2">
              Use another email
            </button>
          </div>
        ) : (
          <>
            <h2 className="mt-6 text-xl font-semibold tracking-tight">Claim {name || domain}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">Enter your work email. We'll send a link to set your password.</p>
            <form onSubmit={submit} noValidate className="mt-5">
              <label htmlFor="claim-email" className="sr-only">Work email</label>
              <div className={`flex items-center h-11 rounded-lg border bg-white transition ${borderClass}`}>
                <input
                  id="claim-email"
                  ref={inputRef}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={`you@${domain}`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  onBlur={() => setTouched(true)}
                  className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] placeholder-neutral-400 focus:outline-none"
                  aria-describedby="claim-hint"
                />
                {ok && <Check className="w-4 h-4 mr-3 text-emerald-600 shrink-0" strokeWidth={2.5} />}
              </div>
              <p id="claim-hint" className={`mt-2 text-xs ${toneClass}`} aria-live="polite">
                {hint.text}
              </p>
              {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={!ok || busy}
                className="mt-5 w-full h-11 rounded-lg bg-brand-600 text-white text-sm font-medium transition inline-flex items-center justify-center gap-2 hover:bg-brand-700 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Send link
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
