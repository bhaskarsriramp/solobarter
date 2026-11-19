import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeftRight, ShieldCheck, Wallet, Sparkles, LogOut, CheckCircle } from "lucide-react";

export default function Navbar({ user, startup, walletBalance, onLogout }) {
  const navigate = useNavigate();

  return (
    <nav className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-lg text-white tracking-tight flex items-center gap-1.5">
              Solo Barter
              <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                v1.0
              </span>
            </div>
            <div className="text-[11px] text-slate-400 -mt-0.5">SaaS Founder Plan Exchange</div>
          </div>
        </Link>

        <div className="flex items-center gap-4 sm:gap-6">
          <Link to="/#how-it-works" className="text-sm text-slate-400 hover:text-slate-200 transition-colors hidden md:block">
            How It Works
          </Link>
          <Link to="/#calculator" className="text-sm text-slate-400 hover:text-slate-200 transition-colors hidden md:block">
            Fee Calculator
          </Link>

          {user ? (
            <div className="flex items-center gap-3">
              <Link
                to="/matches"
                className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                Matches
              </Link>

              <Link
                to="/trades"
                className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
              >
                <ArrowLeftRight className="w-4 h-4 text-blue-400" />
                Trades
              </Link>

              <Link
                to="/wallet"
                className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-emerald-400 hover:bg-slate-800 transition"
              >
                <Wallet className="w-4 h-4" />
                <span>${((walletBalance || 0) / 100).toFixed(2)}</span>
              </Link>

              <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
                {startup?.verified ? (
                  <span className="flex items-center gap-1 text-[11px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <CheckCircle className="w-3 h-3" />
                    Verified
                  </span>
                ) : (
                  <span className="text-[11px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/20">
                    Unverified
                  </span>
                )}
                <button
                  onClick={onLogout}
                  title="Sign out"
                  className="p-1.5 text-slate-400 hover:text-rose-400 transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/#scan"
                className="text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 transition-all hover:shadow-blue-600/50"
              >
                Paste URL to Swap
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
