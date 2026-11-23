import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Loader2, X } from "lucide-react";

/**
 * Waitlist sign-up on the home page.
 *
 *   1. Work email. We check it as they type (format, not Gmail/temporary, can receive mail, the
 *      website is live); the button turns on only when it passes.
 *   2. A dialog for the 6-digit code. It closes only with its × or after a correct code.
 *   3. While we read the website: a dialog with the steps that can't be closed.
 * onJoined gets the founder's entry once the code is verified.
 */

/** A centred dialog that a click outside or Escape never closes. */
export function WlModal({ children, onClose, label, wide = false }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-neutral-950/30 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label={label}>
      <div className={`relative w-full ${wide ? "max-w-[600px]" : "max-w-[540px]"} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-white border border-neutral-200 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.5)] px-6 py-8 sm:px-10 sm:py-10`}>
        {onClose && (
          <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

function OtpDialog({ email, onClose, onVerified, onResend }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 60);
  }, []);

  const verify = async (e) => {
    e?.preventDefault();
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      const res = await fetch("/api/waitlist/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "That code didn't work. Try again.");
      onVerified(data);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    setNote("");
    try {
      await onResend();
      setNote("New code sent.");
      setCode("");
      ref.current?.focus();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <WlModal onClose={busy ? undefined : onClose} label="Enter your code">
      <form onSubmit={verify} className="text-center">
        <div className="text-[13px] font-medium text-brand-600">Check your inbox</div>
        <h2 className="mt-2 text-2xl sm:text-[28px] font-semibold tracking-[-0.02em]">Enter your 6-digit code</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-neutral-600">
          We sent it to <b className="font-medium text-neutral-950 [overflow-wrap:anywhere]">{email}</b>. It works for 10 minutes.
        </p>
        <input
          ref={ref}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="••••••"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          disabled={busy}
          aria-label="6-digit code"
          className="keep-size mt-7 w-full h-16 rounded-2xl border border-neutral-300 bg-white text-center text-[30px] tracking-[0.5em] pl-[0.5em] font-mono-geist font-semibold placeholder-neutral-300 focus:outline-none focus:border-neutral-950"
        />
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {note && <p className="mt-3 text-sm text-emerald-700">{note}</p>}
        <button
          type="submit"
          disabled={busy || code.length !== 6}
          className="mt-5 w-full h-12 rounded-xl bg-brand-600 text-white text-[15px] font-medium hover:bg-brand-700 transition disabled:opacity-40 inline-flex items-center justify-center gap-2"
        >
          {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Checking</> : <>Verify and join <ArrowRight className="w-4 h-4" /></>}
        </button>
        <p className="mt-5 text-sm text-neutral-500">
          Didn't get it? Check spam, or{" "}
          <button type="button" onClick={resend} disabled={busy} className="font-medium text-neutral-950 underline underline-offset-2">
            send a new code
          </button>
          .
        </p>
      </form>
    </WlModal>
  );
}

/** Non-closeable: shown while we read the founder's website. */
export function ReadingDialog({ domain, steps }) {
  const list = steps?.length ? steps : ["Checking your website is live"];
  return (
    <WlModal label={`Reading ${domain}`}>
      <div className="flex items-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] truncate">Reading {domain}</h2>
          <p className="text-sm text-neutral-500">You're verified. We're setting up your startup's card, this takes about 30 seconds.</p>
        </div>
      </div>
      <ul className="mt-7 space-y-3.5">
        {list.map((step, i) => {
          const last = i === list.length - 1;
          return (
            <li key={`${i}-${step}`} className="flex items-start gap-3 text-[15px]">
              <span className={`mt-0.5 w-5 h-5 rounded-full shrink-0 flex items-center justify-center ${last ? "border-2 border-brand-100 border-t-brand-600 animate-spin" : "bg-brand-600 text-white"}`}>
                {!last && <Check className="w-3 h-3" strokeWidth={3} />}
              </span>
              <span className={last ? "text-neutral-950" : "text-neutral-500"}>{step}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-7 text-xs text-neutral-400">Please keep this tab open.</p>
    </WlModal>
  );
}

export default function WaitlistJoin({ onJoined }) {
  const [email, setEmail] = useState("");
  const [check, setCheck] = useState({ state: "idle", error: "", code: "" }); // idle | checking | ok | bad
  const [sending, setSending] = useState(false);
  const [otpFor, setOtpFor] = useState(""); // email the code went to
  const seq = useRef(0);

  // Check the email a moment after they stop typing.
  useEffect(() => {
    const v = email.trim();
    const n = ++seq.current;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      setCheck({ state: "idle", error: "", code: "" });
      return undefined;
    }
    setCheck({ state: "checking", error: "", code: "" });
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/waitlist/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: v }) });
        const data = await res.json().catch(() => ({}));
        if (n !== seq.current) return;
        setCheck(res.ok ? { state: "ok", error: "", code: "" } : { state: "bad", error: data.error || "Use your work email of your startup.", code: data.code || "" });
      } catch {
        if (n === seq.current) setCheck({ state: "bad", error: "Couldn't check that email. Try again.", code: "" });
      }
    }, 600);
    return () => clearTimeout(t);
  }, [email]);

  const sendCode = async (to) => {
    const res = await fetch("/api/waitlist/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: to }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { code: data.code });
    return data;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (check.state !== "ok" || sending) return;
    setSending(true);
    try {
      const d = await sendCode(email.trim());
      setOtpFor(d.email);
    } catch (err) {
      setCheck({ state: "bad", error: err.message, code: err.code || "" });
    } finally {
      setSending(false);
    }
  };

  const ready = check.state === "ok" && !sending;

  return (
    <div id="start" className="scroll-mt-28" style={{ marginTop: 32, maxWidth: 520 }}>
      <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2 p-1.5 rounded-[14px] border border-neutral-300 bg-white focus-within:border-neutral-950 transition shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-18px_rgba(0,0,0,0.18)]">
        <input
          id="start-url"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@yourstartup.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Your work email"
          aria-invalid={check.state === "bad"}
          className="flex-1 min-w-0 h-11 px-3 bg-transparent text-[15px] placeholder-neutral-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!ready}
          className={`h-[46px] px-[18px] rounded-[10px] text-[15px] font-medium transition inline-flex items-center justify-center gap-2 shrink-0 ${
            ready ? "bg-brand-600 text-white hover:bg-brand-700" : "bg-neutral-200 text-neutral-500 cursor-not-allowed"
          }`}
        >
          {check.state === "checking" || sending ? <><Loader2 className="w-4 h-4 animate-spin" /> Checking</> : <>Join the waitlist <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>
      {check.state === "bad" && (
        <p className="mt-3 text-sm text-red-600">
          {check.error}{" "}
          {check.code === "has_account" && (
            <button type="button" onClick={() => window.dispatchEvent(new Event("open-signin"))} className="underline underline-offset-2 font-medium">
              Sign in
            </button>
          )}
        </p>
      )}

      {otpFor && (
        <OtpDialog
          email={otpFor}
          onClose={() => setOtpFor("")}
          onResend={() => sendCode(otpFor)}
          onVerified={(entry) => {
            setOtpFor("");
            setEmail("");
            onJoined(entry);
          }}
        />
      )}
    </div>
  );
}
