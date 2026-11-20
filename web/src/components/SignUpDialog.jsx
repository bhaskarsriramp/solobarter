import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Mail, X } from "lucide-react";


function matchesDomain(email, domain) {
  const host = email.split("@")[1]?.toLowerCase() || "";
  const d = domain.toLowerCase();
  return host === d || host.endsWith("." + d);
}

export default function SignUpDialog({ open, domain, name, logoUrl, scanId, onClose, onBack }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSentTo("");
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return setError("Enter a valid email address.");
    if (!matchesDomain(value, domain)) {
      return setError(`Use your email at @${domain}, so we know you run ${name || domain}.`);
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, scanId }),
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

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-neutral-950/40 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Create your account"
    >
      <div className="w-full max-w-md rounded-2xl bg-white text-neutral-950 border border-neutral-200 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] p-7 relative">
        <div className="absolute right-4 top-4 flex items-center gap-1">
          <button onClick={onClose} className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!sentTo && onBack && (
          <button onClick={onBack} className="mb-4 -ml-1 inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-950">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to profile
          </button>
        )}

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl border border-neutral-200 p-1.5 flex items-center justify-center overflow-hidden">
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
          <div className="mt-6">
            <div className="w-10 h-10 rounded-full bg-neutral-950 text-white flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">Check your inbox</h2>
            <p className="mt-1.5 text-sm text-neutral-500 leading-relaxed">
              We sent a link to <span className="text-neutral-950">{sentTo}</span>. Open it to set your password. It works for 10 minutes.
            </p>
            <div className="mt-5 flex gap-4 text-xs">
              <button onClick={() => setSentTo("")} className="text-neutral-500 hover:text-neutral-950 underline underline-offset-2">
                Use another email
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2 className="mt-6 text-xl font-semibold tracking-tight">Claim {name || domain}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">Enter your work email. We'll send a link to set your password.</p>
            <form onSubmit={submit} noValidate className="mt-5 space-y-3">
              <div className="flex items-center h-11 rounded-lg border border-neutral-300 focus-within:border-neutral-950 overflow-hidden">
                <input
                  ref={inputRef}
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={`you@${domain}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 min-w-0 h-full px-3.5 text-sm placeholder-neutral-400 focus:outline-none"
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Send link
              </button>
            </form>
            <p className="mt-4 text-xs text-neutral-400">Only an email at @{domain} can claim this startup.</p>
          </>
        )}
      </div>
    </div>
  );
}
