import React, { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { LogoMark } from "./Logo";

export default function SignInDialog({ open, onClose, onSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    const t = setTimeout(() => emailRef.current?.focus(), 30);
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
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't sign you in");
      onSuccess?.(data.user, data.startup, data.walletBalance);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="sheet-backdrop fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-neutral-950/40 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Sign in"
    >
      <div className="sheet w-full sm:max-w-sm max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white text-neutral-950 border border-neutral-200 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] p-6 sm:p-7 relative">
        <div className="sheet-grab" aria-hidden="true" />
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <LogoMark className="w-8 h-8 text-neutral-950" />
        <h2 className="mt-4 text-xl font-semibold tracking-tight">Welcome back</h2>
        <p className="mt-1 text-sm text-neutral-500">Sign in to explore tools and manage your seats.</p>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <input
            ref={emailRef}
            type="email"
            required
            autoComplete="email"
            placeholder="you@yourstartup.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg border border-neutral-300 text-sm placeholder-neutral-400 focus:outline-none focus:border-brand-600"
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg border border-neutral-300 text-sm placeholder-neutral-400 focus:outline-none focus:border-brand-600"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Sign in
          </button>
        </form>

        <p className="mt-5 text-xs text-neutral-500">
          New here?{" "}
          <a href="/#start" onClick={onClose} className="text-neutral-950 underline underline-offset-2">
            Paste your website to join
          </a>
        </p>
      </div>
    </div>
  );
}
