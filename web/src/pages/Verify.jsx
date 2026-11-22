import React, { useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { ArrowRight, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { LogoMark } from "../components/Logo";

export default function Verify({ onLoginSuccess }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("t") || "";
  // A sign-in link for an existing account (forgot password): no sign-up wording, no terms box again.
  const returning = searchParams.get("r") === "1";

  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [agreed, setAgreed] = useState(returning);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const longEnough = password.length >= 8;
  const ready = longEnough && agreed && !!token;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!ready || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "This link didn't work.");
      onLoginSuccess?.(data.user, data.startup, data.walletBalance);
      // Straight to Explore: seeing tools they could claim is what makes founders offer their own seats.
      navigate("/explore", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="gutter py-20 sm:py-28 flex justify-center">
        <div className="w-full max-w-sm text-center">
          <LogoMark className="w-9 h-9 mx-auto text-neutral-950" />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">This link is incomplete</h1>
          <p className="mt-2 text-sm text-neutral-500">Open the link from your email again, or start over from the home page.</p>
          <Link to="/" className="mt-6 inline-flex h-11 px-5 items-center rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">
            Go to SoloSaaS
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="gutter py-16 sm:py-24 flex justify-center">
      <div className="w-full max-w-[400px]">
        <div className="flex items-center gap-2 text-sm text-neutral-500">
          <span className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center">
            <Check className="w-3 h-3" strokeWidth={3} />
          </span>
          {returning ? "Signed in by email" : "Email confirmed"}
        </div>

        <h1 className="mt-5 text-3xl sm:text-[34px] leading-tight font-semibold tracking-[-0.03em]">{returning ? "Choose a new password" : "Set your password"}</h1>
        <p className="mt-2 text-[15px] text-neutral-500">
          {returning ? "Your old password stops working, and other devices are signed out." : "You'll use it with your work email to sign in."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-8">
          <label htmlFor="new-password" className="text-sm font-medium">Password</label>
          <div className="mt-2 flex items-center h-12 rounded-lg border border-neutral-300 bg-white focus-within:border-neutral-950 transition">
            <input
              id="new-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="h-full px-3.5 text-neutral-400 hover:text-neutral-950"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className={`mt-2 text-xs flex items-center gap-1.5 ${longEnough ? "text-emerald-700" : "text-neutral-500"}`}>
            <Check className={`w-3.5 h-3.5 ${longEnough ? "" : "opacity-40"}`} strokeWidth={2.5} />
            At least 8 characters
          </p>

          {!returning && <label className="mt-7 flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-neutral-950 cursor-pointer shrink-0"
            />
            <span className="text-sm text-neutral-600 leading-relaxed">
              I agree to the{" "}
              <Link to="/terms" target="_blank" className="font-medium text-neutral-950 underline underline-offset-2">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" target="_blank" className="font-medium text-neutral-950 underline underline-offset-2">
                Privacy Policy
              </Link>
              . Seats are offered and claimed between founders; SoloSaaS verifies founders and checks codes, but isn't responsible if a product
              changes or shuts down. Credits only buy tools here and can't be cashed out.
            </span>
          </label>}

          {error && (
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              {error}{" "}
              {/expired|invalid/i.test(error) && (
                <Link to="/" className="underline underline-offset-2">Get a new link</Link>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={!ready || loading}
            className="mt-7 w-full h-12 rounded-lg bg-brand-600 text-white text-[15px] font-medium transition inline-flex items-center justify-center gap-2 hover:bg-brand-700 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Create account <ArrowRight className="w-4 h-4" /></>}
          </button>
        </form>
      </div>
    </div>
  );
}
