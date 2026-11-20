import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeftRight, Sparkles, Wallet, LogOut, CheckCircle } from "lucide-react";
import Logo from "./Logo";
import SignInDialog from "./SignInDialog";

const PUBLIC_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#trust", label: "Trust" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export default function Navbar({ user, startup, walletBalance, onLogout, onLoginSuccess, light = false }) {
  const navigate = useNavigate();
  const [signInOpen, setSignInOpen] = useState(false);

  // Other parts of the page can ask for the sign-in dialog (e.g. a startup that is already claimed).
  useEffect(() => {
    const open = () => setSignInOpen(true);
    window.addEventListener("open-signin", open);
    return () => window.removeEventListener("open-signin", open);
  }, []);

  const goStart = (e) => {
    e.preventDefault();
    const el = document.getElementById("start");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => document.getElementById("start-url")?.focus({ preventScroll: true }), 450);
    } else {
      navigate("/#start");
    }
  };

  const shell = light
    ? "bg-white/85 border-neutral-200/80 text-neutral-950"
    : "bg-slate-950/80 border-slate-800/80 text-white";
  const quiet = light ? "text-neutral-500 hover:text-neutral-950" : "text-slate-400 hover:text-slate-200";

  return (
    <>
      <nav className={`sticky top-0 z-50 border-b backdrop-blur-md ${shell}`}>
        <div className="gutter h-16 flex items-center justify-between gap-6">
          <Link to="/" aria-label="SoloSaaS home">
            <Logo markClassName="w-7 h-7" />
          </Link>

          {!user && (
            <div className="hidden md:flex items-center gap-8 text-sm">
              {PUBLIC_LINKS.map((l) => (
                <a key={l.href} href={l.href} className={`transition-colors ${quiet}`}>
                  {l.label}
                </a>
              ))}
            </div>
          )}

          {user ? (
            <div className="flex items-center gap-2 sm:gap-3 text-sm">
              <Link to="/matches" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${light ? "hover:bg-neutral-100" : "bg-slate-800 hover:bg-slate-700"}`}>
                <Sparkles className="w-4 h-4" />
                <span className="hidden sm:inline">Matches</span>
              </Link>
              <Link to="/trades" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${light ? "hover:bg-neutral-100" : "bg-slate-800 hover:bg-slate-700"}`}>
                <ArrowLeftRight className="w-4 h-4" />
                <span className="hidden sm:inline">Trades</span>
              </Link>
              <Link to="/wallet" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${light ? "border-neutral-200 hover:bg-neutral-50" : "border-slate-700/80 text-emerald-400 hover:bg-slate-800"}`}>
                <Wallet className="w-4 h-4" />
                <span className="font-mono-geist">${((walletBalance || 0) / 100).toFixed(2)}</span>
              </Link>
              <div className={`flex items-center gap-2 pl-2 border-l ${light ? "border-neutral-200" : "border-slate-800"}`}>
                {startup?.verified ? (
                  <span className="hidden sm:flex items-center gap-1 text-xs text-emerald-600">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Verified
                  </span>
                ) : (
                  <span className="hidden sm:inline text-xs text-amber-600">Unverified</span>
                )}
                <button onClick={onLogout} title="Sign out" className={`p-1.5 transition ${quiet}`}>
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <button onClick={() => setSignInOpen(true)} className={`px-3 py-2 rounded-lg transition ${quiet}`}>
                Sign in
              </button>
              <a
                href="/#start"
                onClick={goStart}
                className={`px-4 py-2 rounded-lg font-medium transition ${light ? "bg-neutral-950 text-white hover:bg-neutral-800" : "bg-white text-neutral-950 hover:bg-neutral-200"}`}
              >
                Get matched
              </a>
            </div>
          )}
        </div>
      </nav>

      <SignInDialog
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        onSuccess={(u, s, b) => {
          setSignInOpen(false);
          onLoginSuccess?.(u, s, b);
          navigate("/matches");
        }}
      />
    </>
  );
}
