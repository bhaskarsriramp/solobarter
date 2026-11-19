import React, { useState } from "react";
import {
  Lock,
  Unlock,
  Check,
  Copy,
  ArrowLeftRight,
  ShieldCheck,
  Clock,
  Sparkles,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";

const DEMO_PAIRS = [
  {
    id: "clipo-citecheck",
    nameA: "Clipo",
    domainA: "clipo.app",
    priceA: 29,
    categoryA: "Demo Video & Motion",
    offersA: ["Product Demo Videos", "Launch Motion", "4K Video Export"],
    needsA: ["AI Visibility Tracking", "Search Engine Optimization"],
    codeA: "CLIPO-PRO-90D-7X2",
    redeemA: "https://heyclipo.online/redeem",

    nameB: "CiteCheck",
    domainB: "citecheck.co",
    priceB: 49,
    categoryB: "AI & Search Visibility",
    offersB: ["Perplexity & ChatGPT Monitoring", "Competitor Alerts", "Prompt Optimization"],
    needsB: ["Demo Video Creation", "Product Hunt Video Asset"],
    codeB: "CITECHECK-PRO-90D-8K9",
    redeemB: "https://citecheck.co/redeem",

    score: 79,
    why: "CiteCheck sells to founders launching on X and has no demo video creation tool. Clipo fills that, while CiteCheck monitors Clipo's visibility across Perplexity and ChatGPT.",
  },
  {
    id: "feedping-supastack",
    nameA: "FeedPing",
    domainA: "feedping.co",
    priceA: 19,
    categoryA: "User Feedback & Roadmaps",
    offersA: ["Feature Voting Boards", "Public Changelog", "In-App Feedback Widget"],
    needsA: ["PostgreSQL Hosting", "Automated DB Backups"],
    codeA: "FEEDPING-PRO-90D-9Y4",
    redeemA: "https://feedping.co/pricing",

    nameB: "SupaStack",
    domainB: "supastack.io",
    priceB: 25,
    categoryB: "Serverless Database",
    offersB: ["Serverless PostgreSQL", "Daily Automated Snapshots", "Edge Cache"],
    needsB: ["Customer Feedback Board", "Changelog Announcements"],
    codeB: "SUPASTACK-PRO-90D-4W1",
    redeemB: "https://supastack.io/pricing",

    score: 84,
    why: "FeedPing needs reliable backend PostgreSQL infrastructure without server management. SupaStack fills that, while FeedPing gives SupaStack a customer feedback roadmap widget.",
  },
];

export default function SwapSimulator() {
  const [activePairIndex, setActivePairIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);

  const pair = DEMO_PAIRS[activePairIndex];

  const handleCopy = (code, key) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(key);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handlePairChange = (index) => {
    setActivePairIndex(index);
    setIsRevealed(false);
    setCopiedCode(null);
  };

  return (
    <div className="w-full max-w-5xl mx-auto rounded-3xl bg-[#0e111a] border border-slate-800 p-6 sm:p-8 space-y-6 shadow-2xl">
      {/* Top Bar with Pair Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
            Interactive Swap Simulator
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 mr-1 hidden sm:inline">Try pair:</span>
          {DEMO_PAIRS.map((p, i) => (
            <button
              key={p.id}
              onClick={() => handlePairChange(i)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activePairIndex === i
                  ? "bg-blue-600 text-white"
                  : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
              }`}
            >
              {p.nameA} ⇄ {p.nameB}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-Side Startup Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
        {/* Startup A */}
        <div className="p-6 rounded-2xl bg-[#090b10] border border-slate-800/80 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-lg tracking-tight">{pair.nameA}</span>
                <span className="flex items-center gap-1 text-[10px] font-mono bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" />
                  @{pair.domainA}
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{pair.categoryA}</div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Pro Plan</span>
              <span className="text-base font-bold text-emerald-400">${pair.priceA}/mo</span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Gives 90-Day Pro access to:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {pair.offersA.map((off, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                    {off}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Lacks & Needs in their stack:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {pair.needsA.map((nd, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                    {nd}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Startup B */}
        <div className="p-6 rounded-2xl bg-[#090b10] border border-slate-800/80 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-lg tracking-tight">{pair.nameB}</span>
                <span className="flex items-center gap-1 text-[10px] font-mono bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" />
                  @{pair.domainB}
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{pair.categoryB}</div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Pro Plan</span>
              <span className="text-base font-bold text-emerald-400">${pair.priceB}/mo</span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Gives 90-Day Pro access to:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {pair.offersB.map((off, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                    {off}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Lacks & Needs in their stack:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {pair.needsB.map((nd, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                    {nd}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Match Engine Why Line */}
      <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 flex items-start gap-3">
        <div className="px-2 py-1 rounded bg-blue-500/10 text-blue-400 font-bold font-mono shrink-0">
          {pair.score}% FIT
        </div>
        <div>
          <strong className="text-white">Why they match: </strong>
          {pair.why}
        </div>
      </div>

      {/* The Blind Vault & Simultaneous Reveal Area */}
      <div className="p-6 rounded-2xl bg-[#07080d] border border-blue-500/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              {isRevealed ? (
                <>
                  <Unlock className="w-4 h-4 text-emerald-400" />
                  Dual Codes Simultaneously Revealed
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-amber-400" />
                  AES-256 Encrypted Blind Code Vault
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {isRevealed
                ? "Both founders submitted single-use 90-day coupon codes. They unlocked at the exact same millisecond."
                : "Both founders submit their codes blind. Neither can see the other's code until both have submitted."}
            </p>
          </div>

          <button
            onClick={() => setIsRevealed(!isRevealed)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
              isRevealed
                ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                : "bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30"
            }`}
          >
            {isRevealed ? (
              <>
                <Lock className="w-3.5 h-3.5" /> Lock Codes Back
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" /> Simulate Dual Reveal
              </>
            )}
          </button>
        </div>

        {/* Revealed or Masked Code Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {/* Side A Code */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 block uppercase font-mono">
                {pair.nameA}'s 90-Day Coupon
              </span>
              <div className="font-mono text-sm font-bold text-white mt-0.5">
                {isRevealed ? (
                  <span className="text-emerald-400">{pair.codeA}</span>
                ) : (
                  <span className="text-slate-600">••••••••••••••••</span>
                )}
              </div>
            </div>

            {isRevealed ? (
              <button
                onClick={() => handleCopy(pair.codeA, "a")}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1 transition"
              >
                {copiedCode === "a" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedCode === "a" ? "Copied" : "Copy"}
              </button>
            ) : (
              <span className="text-[10px] font-mono text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                LOCKED
              </span>
            )}
          </div>

          {/* Side B Code */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 block uppercase font-mono">
                {pair.nameB}'s 90-Day Coupon
              </span>
              <div className="font-mono text-sm font-bold text-white mt-0.5">
                {isRevealed ? (
                  <span className="text-emerald-400">{pair.codeB}</span>
                ) : (
                  <span className="text-slate-600">••••••••••••••••</span>
                )}
              </div>
            </div>

            {isRevealed ? (
              <button
                onClick={() => handleCopy(pair.codeB, "b")}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1 transition"
              >
                {copiedCode === "b" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedCode === "b" ? "Copied" : "Copy"}
              </button>
            ) : (
              <span className="text-[10px] font-mono text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                LOCKED
              </span>
            )}
          </div>
        </div>

        {/* 48-Hour Guarantee Note */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-900">
          <span className="flex items-center gap-1 text-slate-400">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            48-hour inspection guarantee starts on reveal.
          </span>
          <span className="text-slate-500">
            100% off · 90 days · Single-use
          </span>
        </div>
      </div>
    </div>
  );
}
