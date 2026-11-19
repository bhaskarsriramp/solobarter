import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  Lock,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Layers,
  Building,
  Mail,
  Loader2,
  Check,
  RefreshCw,
  Clock,
  AlertTriangle,
  ChevronRight,
  Coins,
  CreditCard,
  KeyRound,
  FileCode,
} from "lucide-react";
import SwapSimulator from "../components/SwapSimulator";

export default function Landing() {
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanSteps, setScanSteps] = useState([]);
  const [scanResult, setScanResult] = useState(null);
  const [scanId, setScanId] = useState(null);
  const [error, setError] = useState("");

  // Fee calculator state
  const [monthlyPrice, setMonthlyPrice] = useState(29);
  const [featuredStartups, setFeaturedStartups] = useState([]);

  // Email claim state
  const [workEmail, setWorkEmail] = useState("");
  const [sendingLink, setSendingLink] = useState(false);
  const [linkSent, setLinkSent] = useState(false);

  // Billing guide active tab
  const [activeBillingTab, setActiveBillingTab] = useState("stripe");

  useEffect(() => {
    fetch("/api/startups/featured")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setFeaturedStartups(data);
      })
      .catch(() => {});
  }, []);

  const handleScan = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    setError("");
    setScanning(true);
    setScanSteps(["Connecting to domain and fetching homepage..."]);
    setScanResult(null);

    try {
      const res = await fetch("/api/onboard/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to start scan");
      }

      if (data.alreadyClaimed) {
        setError("This startup is already claimed on Solo Barter! Please sign in.");
        setScanning(false);
        return;
      }

      setScanId(data.scanId);

      const pollInterval = setInterval(async () => {
        try {
          const pollRes = await fetch(`/api/onboard/scan/${data.scanId}`);
          const pollData = await pollRes.json();

          if (pollData.steps) {
            setScanSteps(pollData.steps);
          }

          if (pollData.status === "done" && pollData.result) {
            clearInterval(pollInterval);
            setScanning(false);
            setScanResult(pollData.result);
          } else if (pollData.status === "failed") {
            clearInterval(pollInterval);
            setScanning(false);
            setError("Analysis timed out. Please verify your URL and try again.");
          }
        } catch {
          // keep polling
        }
      }, 2000);
    } catch (err) {
      setScanning(false);
      setError(err.message);
    }
  };

  const handleSendMagicLink = async (e) => {
    e.preventDefault();
    if (!workEmail.trim()) return;
    setSendingLink(true);
    setError("");

    try {
      const res = await fetch("/api/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: workEmail.trim(),
          scanId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send link");

      setLinkSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingLink(false);
    }
  };

  const scrollToScan = () => {
    document.getElementById("scan-section")?.scrollIntoView({ behavior: "smooth" });
  };

  // Calculator figures
  const threeMonthValue = monthlyPrice * 3;
  const standardFee = Math.max(3, Math.min(19, Math.round(monthlyPrice * 3 * 0.1)));

  return (
    <div className="space-y-28 pb-24 text-slate-200">
      {/* ── Top Announcement Bar ── */}
      <div className="border-b border-slate-800/80 bg-[#07080d] py-2 px-4 text-center text-xs text-slate-400 font-medium">
        <span className="text-blue-400 font-semibold mr-2">New:</span>
        Your first 90-day swap is 100% free · Verified via company domain email (.com / .in / .co) · No credit card required
      </div>

      {/* ── Hero Section ── */}
      <section className="relative px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pt-8 sm:pt-14 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-mono font-medium mb-8">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
          Bilateral SaaS Plan Exchange
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-5xl mx-auto leading-[1.08]">
          Early-stage SaaS founders swap <span className="text-blue-400">90-day Pro plans</span>.
        </h1>

        <p className="mt-6 text-base sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Founders type almost nothing: you paste your website, we read your pricing & stack, match you with tools your startup actually needs, and reveal coupon codes blind.
        </p>

        {/* Scan Input Widget */}
        <div id="scan-section" className="mt-12 max-w-2xl mx-auto">
          <form
            onSubmit={handleScan}
            className="p-2 sm:p-2.5 rounded-2xl bg-[#0c0e15] border border-slate-700/80 shadow-2xl flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1 flex items-center">
              <span className="absolute left-4 text-xs font-mono text-slate-500 select-none">https://</span>
              <input
                type="text"
                placeholder="yourstartup.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={scanning}
                className="w-full pl-20 pr-4 py-3 rounded-xl bg-transparent text-white placeholder-slate-600 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={scanning}
              className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 shadow-md shadow-blue-600/30"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Reading Site...
                </>
              ) : (
                <>
                  Scan Website
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 text-left">
              {error}
            </div>
          )}

          {/* Live Scanning Progress */}
          {scanning && (
            <div className="mt-4 p-5 rounded-2xl bg-[#090b10] border border-blue-500/30 text-left space-y-3 shadow-lg">
              <div className="flex items-center justify-between text-xs font-mono text-blue-400 font-semibold border-b border-slate-800 pb-2">
                <span className="flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Analyzing {url}...
                </span>
                <span>Autonomous Pipeline</span>
              </div>
              <ul className="text-xs text-slate-400 space-y-1.5 font-mono">
                {scanSteps.map((step, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Extracted Profile Card Review */}
          {scanResult && (
            <div className="mt-6 p-6 sm:p-8 rounded-3xl bg-[#0c0e16] border border-blue-500/40 text-left space-y-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {scanResult.logoUrl ? (
                    <img
                      src={scanResult.logoUrl}
                      alt={scanResult.name}
                      onError={(e) => (e.target.style.display = "none")}
                      className="w-12 h-12 rounded-xl object-contain bg-white/5 p-1 border border-slate-800"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-lg border border-blue-500/20">
                      {scanResult.name?.slice(0, 2)}
                    </div>
                  )}
                  <div>
                    <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                      {scanResult.name}
                      <span className="text-xs font-mono font-normal text-slate-400">({scanResult.domain})</span>
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">{scanResult.tagline}</p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-mono">Detected Pro Plan</span>
                  <span className="text-xl font-bold text-emerald-400">
                    ${scanResult.proPrice?.monthly || 29}/mo
                  </span>
                </div>
              </div>

              {/* Offers & Needs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#07080d] border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-400">What you offer (Your SaaS):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(scanResult.offers || []).map((o, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                        {o}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#07080d] border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-400">What tools you need:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(scanResult.needs || []).map((n, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Stack Chips */}
              {scanResult.stack && scanResult.stack.length > 0 && (
                <div className="text-xs">
                  <span className="text-slate-500 block mb-1.5 font-mono text-[11px]">Detected Tech Stack:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {scanResult.stack.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800 text-[11px]">
                        {s.name} ({s.category})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Claim / Work Email Form */}
              <div className="pt-4 border-t border-slate-800/80">
                {linkSent ? (
                  <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                    <h4 className="font-bold text-white text-base">Check your inbox</h4>
                    <p className="text-xs text-slate-300 max-w-md mx-auto">
                      We dispatched a 10-minute magic link to <strong className="text-white">{workEmail}</strong>. Follow it to set your password and access your barter matches!
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSendMagicLink} className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                        <input
                          type="email"
                          required
                          placeholder={`founder@${scanResult.domain}`}
                          value={workEmail}
                          onChange={(e) => setWorkEmail(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#07080d] border border-slate-700 text-white placeholder-slate-600 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={sendingLink}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm shrink-0 flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                      >
                        {sendingLink ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify Work Email & See Matches"}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Work emails matching <strong className="text-slate-200">@{scanResult.domain}</strong> instantly unlock full trading rights with a <strong>Verified Founder</strong> badge.
                    </p>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Section: Interactive Swap Simulator ("Show It, Don't Tell") ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <div className="text-xs font-mono uppercase tracking-wider text-blue-400 font-semibold">
            How The Trade Works
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            See a Live Barter in Action
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Real startups, mutual need matching, and blind coupon code reveal.
          </p>
        </div>

        <SwapSimulator />
      </section>

      {/* ── Section: Three Steps, Only One You Type ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <div className="text-xs font-mono uppercase tracking-wider text-blue-400 font-semibold">
            Zero Friction
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Three Steps. Only One You Type.
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Traditional barter is manual, awkward, and slow. Solo Barter automates the entire exchange.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-7 rounded-3xl bg-[#0c0e16] border border-slate-800 space-y-4">
            <div className="text-3xl font-black font-mono text-blue-500">01</div>
            <h3 className="text-lg font-bold text-white">Paste your link</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Solo Barter reads your site: what your SaaS does, its Pro plan price, its logo, and its detected tech stack. You never write a pitch deck.
            </p>
            <div className="p-3 rounded-xl bg-[#07080d] border border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
              <div>Domain: <span className="text-slate-200">clipo.app</span></div>
              <div>Detected: <span className="text-emerald-400">Video & Motion · $29/mo</span></div>
            </div>
          </div>

          <div className="p-7 rounded-3xl bg-[#0c0e16] border border-slate-800 space-y-4">
            <div className="text-3xl font-black font-mono text-indigo-500">02</div>
            <h3 className="text-lg font-bold text-white">Bilateral gap-matching</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Startups match only when each product fills a gap the other actually has. We score both directions, and a 1-sentence line explains why the swap makes sense.
            </p>
            <div className="p-3 rounded-xl bg-[#07080d] border border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
              <div>Match: <span className="text-blue-400">CiteCheck (79% fit)</span></div>
              <div>Gap filled: <span className="text-purple-300">AI Visibility ⇄ Demo Video</span></div>
            </div>
          </div>

          <div className="p-7 rounded-3xl bg-[#0c0e16] border border-slate-800 space-y-4">
            <div className="text-3xl font-black font-mono text-purple-500">03</div>
            <h3 className="text-lg font-bold text-white">Blind dual reveal</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Both founders submit single-use 90-day coupon codes into an AES-256-GCM vault. Neither code is visible until both sides submit, unlocking together.
            </p>
            <div className="p-3 rounded-xl bg-[#07080d] border border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
              <div>Vault: <span className="text-emerald-400">Simultaneous dual unlock</span></div>
              <div>Guarantee: <span className="text-slate-300">48-hour inspection period</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section: Transparent Fee Calculator ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="p-8 sm:p-10 rounded-3xl bg-[#0c0e16] border border-blue-500/30 space-y-8 shadow-2xl">
          <div className="text-center space-y-2">
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Honest Economics
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Fee Calculator: How Much Do You Save?
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
              Your first completed swap is 100% free. After that, pay 10% of the 3-month plan value ($3 minimum, $19 maximum).
            </p>
          </div>

          {/* Slider */}
          <div className="space-y-4 max-w-xl mx-auto">
            <div className="flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-400 font-mono text-xs">Monthly Pro Plan Price:</span>
              <span className="text-blue-400 text-lg font-mono font-bold">${monthlyPrice} / mo</span>
            </div>
            <input
              type="range"
              min="9"
              max="99"
              step="5"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500">
              <span>$9/mo</span>
              <span>$29/mo (Typical Solo SaaS)</span>
              <span>$49/mo</span>
              <span>$99/mo (Max Cap)</span>
            </div>
          </div>

          {/* Value Calculation Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="p-5 rounded-2xl bg-[#07080d] border border-slate-800">
              <div className="text-xs text-slate-400">90-Day Plan Value Received</div>
              <div className="text-2xl font-black text-white font-mono mt-1">${threeMonthValue}</div>
              <div className="text-[10px] text-slate-500 mt-1">${monthlyPrice}/mo × 3 months</div>
            </div>

            <div className="p-5 rounded-2xl bg-[#07080d] border border-slate-800">
              <div className="text-xs text-slate-400">Solo Barter Fee</div>
              <div className="text-2xl font-black text-amber-400 font-mono mt-1">
                $0 <span className="text-xs font-normal text-slate-400">1st trade</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-1">(${standardFee} on later trades)</div>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
              <div className="text-xs text-emerald-400 font-semibold">Net SaaS Value Gained</div>
              <div className="text-2xl font-black text-emerald-400 font-mono mt-1">+${threeMonthValue}</div>
              <div className="text-[10px] text-emerald-500 mt-1">Pure cash saved</div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              Prepaid Ledger Wallet: We never charge your credit card $3 at a time.
            </span>
            <span className="font-mono text-slate-300">Capped at $19 max</span>
          </div>
        </div>
      </section>

      {/* ── Section: Strict Domain Verification (No X / Twitter Dependency) ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <div className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
            Trust & Security
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Verified Founders Only. No Social Linking.
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            We verify domain ownership directly through corporate email records—not through Twitter accounts that can be bought or spoofed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Building className="w-5 h-5 text-blue-400" />
                Work Domain Match Engine
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                When you sign up, Solo Barter checks your email address against the startup's registered domain (e.g. <code className="text-slate-300 font-mono">founder@yourcompany.co</code> matches <code className="text-slate-300 font-mono">yourcompany.co</code> or <code className="text-slate-300 font-mono">app.yourcompany.co</code>).
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                No Bot Profiles or Free-Mail Scammers
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Founders signing in with Gmail or Yahoo can browse matches in read-only mode, but cannot send or accept barter proposals until a matching company email is confirmed.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-400" />
                48-Hour Invalid Code Protection
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                If a received coupon fails (expired, wrong tier, already used), the offending startup gets exactly 24 hours to cure with a working code or faces a permanent domain ban.
              </p>
            </div>
          </div>

          {/* Visual Domain Checker Card */}
          <div className="p-6 rounded-3xl bg-[#0c0e16] border border-slate-800 space-y-4 font-mono text-xs shadow-xl">
            <div className="text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-800 pb-2">
              Verification Engine Rules
            </div>

            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
              <div>
                <div className="font-bold text-white">sriram@betafounder.com</div>
                <div className="text-[10px] text-slate-400">Startup: betafounder.com</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                ✓ VERIFIED
              </span>
            </div>

            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
              <div>
                <div className="font-bold text-white">founder@mail.clipo.app</div>
                <div className="text-[10px] text-slate-400">Startup: clipo.app (subdomain match)</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                ✓ VERIFIED
              </span>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
              <div>
                <div className="font-bold text-white">founder@gmail.com</div>
                <div className="text-[10px] text-slate-400">Consumer email (read-only)</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                UNVERIFIED
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section: Live Verified Startup Directory ── */}
      {featuredStartups.length > 0 && (
        <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-blue-400 font-semibold">
                Network
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Live Startups Ready to Swap
              </h2>
            </div>
            <button
              onClick={scrollToScan}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 self-start"
            >
              Add your startup to directory <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredStartups.map((s) => (
              <div
                key={s._id}
                className="p-6 rounded-2xl bg-[#0c0e16] border border-slate-800 hover:border-slate-700 flex flex-col justify-between transition-all space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-base tracking-tight">{s.name}</span>
                    {s.verified && (
                      <span className="flex items-center gap-1 text-[10px] font-mono bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{s.tagline}</p>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="text-slate-500 font-mono text-[10px] uppercase">Gives Pro Plan to:</div>
                    <div className="flex flex-wrap gap-1">
                      {(s.offers || []).slice(0, 2).map((o, i) => (
                        <span key={i} className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                          {o}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-emerald-400 font-mono font-bold">${s.proPrice?.monthly || 29}/mo</span>
                  <span className="text-slate-500 font-mono">{s.stats?.completed || 0} swaps</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Section: How Founders Generate Codes (60-sec Guide) ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-purple-400 font-semibold">
            Billing Guide
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            How to Make a 90-Day Coupon in 60 Seconds
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            You don't need a custom billing system. Any provider with coupons or promo links works.
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-[#0c0e16] border border-slate-800 space-y-6">
          <div className="flex gap-2 border-b border-slate-800 pb-4">
            {[
              { id: "stripe", label: "Stripe Billing" },
              { id: "lemon", label: "Lemon Squeezy" },
              { id: "paddle", label: "Paddle" },
              { id: "custom", label: "Direct Invite Link" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveBillingTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeBillingTab === tab.id
                    ? "bg-slate-800 text-white border border-slate-700"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-300 leading-relaxed font-mono space-y-2">
            {activeBillingTab === "stripe" && (
              <div>
                <p className="text-white font-bold mb-1">In Stripe Dashboard:</p>
                <ol className="list-decimal pl-5 space-y-1 text-slate-400">
                  <li>Go to <strong>Product catalog → Coupons → Create coupon</strong>.</li>
                  <li>Set Discount: <strong>100% off</strong>. Duration: <strong>Repeating (3 months)</strong>.</li>
                  <li>Click <strong>Generate promotion code</strong> and check <strong>Limit to 1 redemption</strong>.</li>
                  <li>Paste the promotion code into Solo Barter!</li>
                </ol>
              </div>
            )}

            {activeBillingTab === "lemon" && (
              <div>
                <p className="text-white font-bold mb-1">In Lemon Squeezy Dashboard:</p>
                <ol className="list-decimal pl-5 space-y-1 text-slate-400">
                  <li>Go to <strong>Store → Discounts → Add discount</strong>.</li>
                  <li>Set Amount: <strong>100%</strong>. Duration: <strong>Subscription (3 billing cycles)</strong>.</li>
                  <li>Check <strong>Limit number of uses: 1</strong>.</li>
                  <li>Paste the discount code into Solo Barter!</li>
                </ol>
              </div>
            )}

            {activeBillingTab === "paddle" && (
              <div>
                <p className="text-white font-bold mb-1">In Paddle Dashboard:</p>
                <ol className="list-decimal pl-5 space-y-1 text-slate-400">
                  <li>Go to <strong>Discounts → New Discount</strong>.</li>
                  <li>Type: <strong>Percentage (100%)</strong>. Recurring duration: <strong>3 intervals</strong>.</li>
                  <li>Set usage limit: <strong>1 user</strong>.</li>
                </ol>
              </div>
            )}

            {activeBillingTab === "custom" && (
              <div>
                <p className="text-white font-bold mb-1">Custom or Manual Access:</p>
                <p className="text-slate-400">
                  If you use custom billing, simply generate a team invitation link or special signup link that grants 90 days of Pro manually upon signup, and paste the URL into the Trade Room.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Section: Frequently Asked Questions ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-blue-400 font-semibold">
            Common Questions
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-4">
          <div className="p-6 rounded-2xl bg-[#0c0e16] border border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-white">What happens if the other founder provides an invalid or expired code?</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every trade has a 48-hour inspection period. If a code fails (expired, wrong tier, already used), you tap "Report Invalid Code". The offending startup is paused immediately and has 24 hours to submit a replacement code in the Trade Room. If they fail, they are permanently banned and your swap fee or free swap credit is instantly refunded.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0c0e16] border border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-white">Why verify via company domain email rather than Twitter/X?</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Domain email verification checks MX DNS records directly. Anyone can create or buy an X account, but only legitimate founders possess email access to their SaaS domain (e.g. founder@mycompany.co). This prevents spam, protects founders, and avoids third-party platform API dependencies.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0c0e16] border border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-white">What happens when the 90 days are over?</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Solo Barter codes are non-recurring single-use discounts. When the 90 days lapse, you and your partner can either continue as regular paying customers or propose a renewal barter if both products still actively use each other!
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0c0e16] border border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-white">What is the Founding Pass?</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              The Founding Pass is available for $69 one-time to the first 200 startups. It grants 100% fee-free unlimited swaps forever and expands your open proposal capacity to 10 simultaneous invites.
            </p>
          </div>
        </div>
      </section>

      {/* ── Section: Bottom CTA ── */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-center pt-8">
        <div className="p-10 rounded-3xl bg-gradient-to-b from-[#101422] to-[#07080d] border border-blue-500/30 space-y-6 shadow-2xl">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Stop burning cash on software you can swap for.
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
            Paste your URL. In 40 seconds, you'll see every startup whose stack matches your needs.
          </p>
          <div>
            <button
              onClick={scrollToScan}
              className="px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-600/30 transition-all inline-flex items-center gap-2"
            >
              Scan Your Startup Free
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[11px] font-mono text-slate-500">
            First swap 100% free · Domain email verified · Blind AES-256 reveal
          </div>
        </div>
      </section>
    </div>
  );
}
