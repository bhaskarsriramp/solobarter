import React, { useEffect } from "react";
import { X } from "lucide-react";
import { liveInText } from "./waitlist";

/**
 * Shown over the founder's profile once they're on the waitlist. The page behind stays visible
 * (slightly blurred); a click anywhere or the close button reveals it.
 */
export default function WaitlistThanks({ open, position, email, domain, liveAt, failed, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-neutral-950/10 backdrop-blur-[1.5px] cursor-pointer"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wl-thanks-title"
    >
      <div className="relative w-full max-w-[540px] rounded-3xl bg-white border border-neutral-200 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.5)] px-6 py-9 sm:px-10 sm:py-11 text-center">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        <div className="text-[13px] font-medium text-emerald-700">You're on the waitlist</div>
        <h2 id="wl-thanks-title" className="mt-2 text-[28px] sm:text-[32px] font-semibold tracking-[-0.025em]">Thanks for joining</h2>
        <div className="mt-6 inline-flex items-baseline gap-2 px-7 py-4 rounded-2xl bg-neutral-50 border border-neutral-200">
          <span className="text-sm text-neutral-500">Your spot</span>
          <span className="text-5xl font-semibold tracking-[-0.03em] text-neutral-950">#{position}</span>
        </div>
        <p className="mt-6 text-base leading-relaxed text-neutral-600 max-w-[42ch] mx-auto">
          SoloSaaS goes live <b className="font-semibold text-neutral-950">{liveInText(liveAt)}</b>. We'll email you at{" "}
          <span className="font-medium text-neutral-950 [overflow-wrap:anywhere]">{email}</span> the moment it opens, with every startup that joined with you.
        </p>
        {failed && (
          <p className="mt-3 text-sm leading-relaxed text-amber-700">
            We couldn't read {domain} automatically, so we'll check it by hand before launch. Your spot is saved.
          </p>
        )}
        <p className="mt-7 text-[13px] text-neutral-400">{failed ? "Click anywhere to close." : "Close this to see what we read from your website."}</p>
      </div>
    </div>
  );
}
