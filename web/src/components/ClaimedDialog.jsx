import React, { useState } from "react";
import { ArrowRight, Loader2, Mail, Users } from "lucide-react";
import { Sheet } from "./pool";

/**
 * Shown when someone pastes a website that's already on SoloSaaS. Each startup has one account,
 * held by the founder who added it: they can sign in or get a sign-in link; a teammate is told
 * to ask them. Whose email holds the account is never shown.
 */
export default function ClaimedDialog({ domain, onClose }) {
  const [mode, setMode] = useState("choose"); // choose | email | sent
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  const send = async (e) => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), mode: "signin", domain }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "We couldn't send the link. Try again.");
      setMode("sent");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const signIn = () => {
    onClose();
    window.dispatchEvent(new Event("open-signin"));
  };

  return (
    <Sheet open={!!domain} onClose={onClose} label={`${domain} is already on SoloSaaS`}>
      <div className="w-11 h-11 rounded-xl bg-neutral-100 flex items-center justify-center">
        <Users className="w-5 h-5" />
      </div>
      <h2 className="mt-4 text-xl font-semibold tracking-tight pr-8">{domain} is already on SoloSaaS</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">Each startup has one account, held by the founder who added it.</p>

      {mode === "sent" ? (
        <div className="mt-6 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <Mail className="w-4 h-4" /> Check your inbox
          </div>
          <p className="mt-1.5 leading-relaxed">
            If <strong className="font-semibold">{email.trim()}</strong> holds the account for {domain}, a sign-in link is on its way. It works for 10 minutes. Check spam too.
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-5 space-y-3 text-[15px] text-neutral-700">
            <li>
              <strong className="font-semibold text-neutral-950">That's you?</strong> Sign in, or get a sign-in link by email.
            </li>
            <li>
              <strong className="font-semibold text-neutral-950">Someone on your team added it?</strong> Ask them to sign in. Team accounts aren't available yet.
            </li>
          </ul>

          {mode === "email" ? (
            <form onSubmit={send} className="mt-6">
              <label htmlFor="claimed-email" className="text-sm font-medium">
                Your email at {domain}
              </label>
              <input
                id="claimed-email"
                type="email"
                autoFocus
                autoComplete="email"
                placeholder={`you@${domain}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                className="mt-2 w-full h-11 px-3.5 rounded-lg border border-neutral-300 text-sm placeholder-neutral-400 focus:outline-none focus:border-neutral-950"
              />
              {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={!ok || busy}
                className="mt-4 w-full h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2 disabled:bg-neutral-200 disabled:text-neutral-400"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send sign-in link
              </button>
              <button type="button" onClick={() => setMode("choose")} className="mt-2 w-full h-10 text-sm text-neutral-500 hover:text-neutral-950">
                Back
              </button>
            </form>
          ) : (
            <div className="mt-6 grid gap-2">
              <button onClick={signIn} className="h-11 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2">
                Sign in <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMode("email")}
                className="h-11 rounded-lg border border-neutral-300 text-sm font-medium hover:border-neutral-950 inline-flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" /> Email me a sign-in link
              </button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
