import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowLeftRight,
  BadgeCheck,
  Check,
  Clock,
  Flag,
  Loader2,
  Lock,
  Mail,
  Plus,
} from "lucide-react";

/* ───────────────────────── helpers ───────────────────────── */

const feeFor = (monthly) => Math.max(3, Math.min(19, Math.round(monthly * 3 * 0.1)));

function Eyebrow({ children }) {
  return (
    <div className="text-[13px] font-medium text-neutral-500 font-mono-geist tracking-tight">{children}</div>
  );
}

function SectionHead({ eyebrow, title, sub, center = false }) {
  return (
    <div className={center ? "text-center mx-auto" : ""}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-3xl sm:text-[44px] leading-[1.08] font-semibold tracking-[-0.03em] text-neutral-950">
        {title}
      </h2>
      {sub && (
        <p className={`mt-4 text-[17px] leading-relaxed text-neutral-500 max-w-[58ch] ${center ? "mx-auto" : ""}`}>
          {sub}
        </p>
      )}
    </div>
  );
}

function Chip({ children, tone = "plain" }) {
  const tones = {
    plain: "bg-white border-neutral-200 text-neutral-700",
    ink: "bg-neutral-950 border-neutral-950 text-white",
    soft: "bg-neutral-100 border-neutral-100 text-neutral-700",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

function Monogram({ name, src, size = "w-10 h-10", dark = false }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setBroken(true)}
        className={`${size} rounded-xl object-contain bg-white border border-neutral-200 p-1.5 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${size} rounded-xl shrink-0 flex items-center justify-center text-sm font-semibold ${
        dark ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-700 border border-neutral-200"
      }`}
    >
      {(name || "?").slice(0, 1).toUpperCase()}
    </div>
  );
}

/* ───────────────────────── hero visuals ───────────────────────── */

// Example only: shows what a match looks like before the visitor scans.
function MatchPreview() {
  return (
    <div className="relative">
      <div className="rounded-2xl bg-white border border-neutral-200 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-100">
          <span className="text-xs font-medium text-neutral-500">Example match</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-950">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Strong fit both ways
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="hidden sm:block"><Monogram name="Clipo" dark /></span>
              <div className="min-w-0">
                <div className="font-semibold text-neutral-950 truncate">Clipo</div>
                <div className="text-xs text-neutral-500 truncate">Demo videos</div>
              </div>
            </div>
            <div className="w-9 h-9 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-500">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-3 min-w-0 justify-end text-right">
              <div className="min-w-0">
                <div className="font-semibold text-neutral-950 truncate">CiteCheck</div>
                <div className="text-xs text-neutral-500 truncate">AI search visibility</div>
              </div>
              <span className="hidden sm:block"><Monogram name="CiteCheck" /></span>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-neutral-600">
            CiteCheck launches on X with no demo videos. Clipo has nothing tracking where AI search mentions it.
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-xl border border-neutral-200 divide-x divide-neutral-200">
            <div className="p-4">
              <div className="text-[11px] text-neutral-500">You give</div>
              <div className="mt-1 text-sm font-medium text-neutral-950">3 months of Clipo Pro</div>
              <div className="mt-0.5 font-mono-geist text-xs text-neutral-500">$87 value</div>
            </div>
            <div className="p-4">
              <div className="text-[11px] text-neutral-500">You get</div>
              <div className="mt-1 text-sm font-medium text-neutral-950">3 months of CiteCheck Pro</div>
              <div className="mt-0.5 font-mono-geist text-xs text-neutral-500">$147 value</div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <ol className="flex items-center gap-1.5 text-[11px] text-neutral-500">
              {["Invited", "Accepted", "Codes in", "Revealed"].map((s, i) => (
                <li key={s} className="flex items-center gap-1.5">
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center ${
                      i < 2 ? "bg-neutral-950 text-white" : i === 2 ? "border-2 border-neutral-950" : "border border-neutral-300"
                    }`}
                  >
                    {i < 2 && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                  </span>
                  <span className={`whitespace-nowrap ${i <= 2 ? "text-neutral-900" : ""}`}>{s}</span>
                  {i < 3 && <span className="hidden sm:block w-3 h-px bg-neutral-300" />}
                </li>
              ))}
            </ol>
            <span className="hidden sm:inline text-xs font-medium text-neutral-950">Fee $0</span>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 left-6 sm:left-10 flex items-center gap-2 px-3.5 py-2 rounded-full bg-neutral-950 text-white text-xs font-medium shadow-lg">
        <Lock className="w-3.5 h-3.5" />
        Both codes unlock at the same moment
      </div>
    </div>
  );
}

function ScanProgress({ domain, steps }) {
  return (
    <div className="rounded-2xl bg-white border border-neutral-200 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)] p-6">
      <div className="flex items-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-neutral-950" />
        <div>
          <div className="font-semibold text-neutral-950">Reading {domain}</div>
          <div className="text-xs text-neutral-500">This takes about 30 seconds</div>
        </div>
      </div>
      <ul className="mt-6 space-y-3">
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          return (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span
                className={`mt-0.5 w-4 h-4 rounded-full shrink-0 flex items-center justify-center ${
                  last ? "border-2 border-neutral-300 border-t-neutral-950 animate-spin" : "bg-neutral-950 text-white"
                }`}
              >
                {!last && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
              </span>
              <span className={last ? "text-neutral-950" : "text-neutral-500"}>{step}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ProfileReview({ result, email, setEmail, onSubmit, sending, sent }) {
  const price = result.proPrice?.monthly;
  return (
    <div className="rounded-2xl bg-white border border-neutral-200 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)] overflow-hidden">
      <div className="px-6 pt-6 pb-5 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Monogram name={result.name} src={result.logoUrl} size="w-12 h-12" dark />
          <div className="min-w-0">
            <div className="text-lg font-semibold tracking-tight text-neutral-950 truncate">{result.name}</div>
            <div className="text-xs text-neutral-500 truncate">{result.domain}</div>
          </div>
        </div>
        {price ? (
          <div className="text-right shrink-0">
            <div className="text-[11px] text-neutral-500">Pro plan</div>
            <div className="font-mono-geist font-medium text-neutral-950">${price}/mo</div>
          </div>
        ) : null}
      </div>

      {result.tagline && <p className="px-6 text-sm leading-relaxed text-neutral-600">{result.tagline}</p>}

      <div className="px-6 py-5 grid sm:grid-cols-2 gap-5">
        <div>
          <div className="text-[11px] text-neutral-500 mb-2">You offer</div>
          <div className="flex flex-wrap gap-1.5">
            {(result.offers || []).map((o) => (
              <Chip key={o} tone="ink">{o}</Chip>
            ))}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-neutral-500 mb-2">You need</div>
          <div className="flex flex-wrap gap-1.5">
            {(result.needs || []).map((n) => (
              <Chip key={n}>{n}</Chip>
            ))}
          </div>
        </div>
      </div>

      {result.stack?.length > 0 && (
        <div className="px-6 pb-5">
          <div className="text-[11px] text-neutral-500 mb-2">Your stack</div>
          <div className="flex flex-wrap gap-1.5">
            {result.stack.slice(0, 10).map((s) => (
              <Chip key={s.name} tone="soft">{s.name}</Chip>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-neutral-100 bg-neutral-50/70 p-6">
        {sent ? (
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-neutral-950 text-white flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-neutral-950">Check your inbox</div>
              <p className="mt-0.5 text-sm text-neutral-500">
                We sent a sign-in link to <span className="text-neutral-950">{email}</span>. It works for 10 minutes.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit}>
            <div className="text-sm font-medium text-neutral-950">Looks right? Claim this profile.</div>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                placeholder={`you@${result.domain}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 h-11 px-3.5 rounded-lg border border-neutral-300 bg-white text-sm placeholder-neutral-400 focus:outline-none focus:border-neutral-950"
              />
              <button
                type="submit"
                disabled={sending}
                className="h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send sign-in link"}
              </button>
            </div>
            <p className="mt-2.5 text-xs text-neutral-500">
              An email at @{result.domain} gets you the Verified badge and full trading.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

const BILLING_GUIDES = {
  stripe: {
    label: "Stripe",
    steps: [
      "Product catalog → Coupons → Create coupon.",
      "100% off, duration Repeating, 3 months.",
      "Generate a promotion code and limit it to 1 redemption.",
      "Paste the code in your Trade Room.",
    ],
  },
  lemon: {
    label: "Lemon Squeezy",
    steps: [
      "Store → Discounts → Add discount.",
      "100% off, applied for 3 billing cycles.",
      "Limit number of uses to 1.",
      "Paste the code in your Trade Room.",
    ],
  },
  paddle: {
    label: "Paddle",
    steps: [
      "Discounts → New discount.",
      "Percentage, 100%, recurring for 3 intervals.",
      "Set the usage limit to 1.",
      "Paste the code in your Trade Room.",
    ],
  },
  invite: {
    label: "Invite link",
    steps: [
      "No coupon support? Create a sign-up or team invite link.",
      "Make it grant Pro for 90 days.",
      "Paste the link in your Trade Room instead of a code.",
    ],
  },
};

const FAQS = [
  {
    q: "What if the code I receive doesn't work?",
    a: "You have 48 hours after the reveal to report it. The other startup is paused and gets 24 hours to send a working code. If they don't, their domain is banned and your fee or free swap comes back to you.",
  },
  {
    q: "Why do I need an email at my startup's domain?",
    a: "It proves you run the product you're offering. Anyone can open an X account; only the founder has the company inbox. You can sign up with Gmail and look around, but trading needs your work email.",
  },
  {
    q: "What do I have to write?",
    a: "Almost nothing. We read your website for what you do, who it's for, your pricing and your stack. You confirm it with a few taps. Per swap you paste one code and one link.",
  },
  {
    q: "What happens after the 90 days?",
    a: "The codes are one-time. When they run out you can keep using the other product as a paying customer, or propose another swap if you both still use each other.",
  },
  {
    q: "What does it cost?",
    a: "Your first completed swap is free. After that you pay 10% of the 3-month value of the plan you receive, at least $3 and at most $19, from a prepaid wallet.",
  },
  {
    q: "What is the Founding Pass?",
    a: "$69 once, for the first 200 startups: unlimited swaps with no fees, for life, and up to 10 open proposals at a time.",
  },
];

export default function Landing() {
  const location = useLocation();
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanSteps, setScanSteps] = useState([]);
  const [scanResult, setScanResult] = useState(null);
  const [scanId, setScanId] = useState(null);
  const [error, setError] = useState("");

  const [workEmail, setWorkEmail] = useState("");
  const [sendingLink, setSendingLink] = useState(false);
  const [linkSent, setLinkSent] = useState(false);

  const [monthlyPrice, setMonthlyPrice] = useState(29);
  const [featured, setFeatured] = useState([]);
  const [guide, setGuide] = useState("stripe");

  const pollRef = useRef(null);
  const visualRef = useRef(null);

  useEffect(() => {
    fetch("/api/startups/featured")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => Array.isArray(data) && setFeatured(data))
      .catch(() => {});
    return () => clearInterval(pollRef.current);
  }, []);

  // Arriving at /#start (from another page) focuses the URL field.
  useEffect(() => {
    if (location.hash === "#start") {
      setTimeout(() => {
        document.getElementById("start")?.scrollIntoView({ behavior: "smooth", block: "center" });
        document.getElementById("start-url")?.focus({ preventScroll: true });
      }, 60);
    }
  }, [location.hash]);

  const domainOf = (u) =>
    u.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0];

  const handleScan = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    clearInterval(pollRef.current);
    setError("");
    setScanning(true);
    setScanSteps(["Opening your website"]);
    setScanResult(null);
    setLinkSent(false);

    // On phones the visual sits below the form: bring it into view.
    if (window.innerWidth < 1024) {
      setTimeout(() => visualRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }

    try {
      const res = await fetch("/api/onboard/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't open that website.");

      if (data.alreadyClaimed) {
        setScanning(false);
        setError("This startup is already on Solo Barter. Sign in to continue.");
        return;
      }

      setScanId(data.scanId);
      pollRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch(`/api/onboard/scan/${data.scanId}`);
          const pollData = await pollRes.json();
          if (pollData.steps?.length) setScanSteps(pollData.steps);

          if (pollData.status === "done" && pollData.result) {
            clearInterval(pollRef.current);
            setScanning(false);
            setScanResult(pollData.result);
          } else if (pollData.status === "failed") {
            clearInterval(pollRef.current);
            setScanning(false);
            setError("We couldn't read that website. Check the address and try again.");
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
        body: JSON.stringify({ email: workEmail.trim(), scanId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't send the link.");
      setLinkSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingLink(false);
    }
  };

  const focusStart = () => {
    document.getElementById("start")?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => document.getElementById("start-url")?.focus({ preventScroll: true }), 450);
  };

  const threeMonth = monthlyPrice * 3;
  const fee = feeFor(monthlyPrice);

  return (
    <div className="text-neutral-950 overflow-x-clip">
      {/* ── Hero ── */}
      <section className="gutter pt-14 sm:pt-20 pb-20 sm:pb-28 grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-14 lg:gap-20 items-center">
        <div>
          <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-neutral-200 text-[13px] text-neutral-600">
            <span className="px-2 py-0.5 rounded-full bg-neutral-950 text-white text-[11px] font-medium">New</span>
            Your first swap is free
          </div>

          <h1 className="mt-7 text-[44px] sm:text-6xl xl:text-[76px] leading-[1.02] font-semibold tracking-[-0.045em]">
            Trade your Pro plan for the tools you need.
          </h1>

          <p className="mt-6 text-lg sm:text-xl leading-relaxed text-neutral-500 max-w-[46ch]">
            Paste your website. We find startups that need your product and make one you need, then swap 90 days of Pro between you.
          </p>

          <form id="start" onSubmit={handleScan} className="mt-9 max-w-xl scroll-mt-28">
            <div className="flex flex-col sm:flex-row gap-2 p-1.5 rounded-xl border border-neutral-300 bg-white focus-within:border-neutral-950 transition shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex-1 flex items-center min-w-0">
                <span className="pl-3 text-sm text-neutral-400 select-none font-mono-geist">https://</span>
                <input
                  id="start-url"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="yourstartup.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={scanning}
                  aria-label="Your startup's website"
                  className="flex-1 min-w-0 h-11 pl-1 pr-3 bg-transparent text-[15px] placeholder-neutral-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={scanning}
                className="h-11 px-5 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
              >
                {scanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Reading
                  </>
                ) : (
                  <>
                    Find my matches <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-500">
              {["First swap free", "Verified founders only", "No card needed"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-neutral-950" strokeWidth={2.5} />
                  {t}
                </span>
              ))}
            </div>
          </form>
        </div>

        <div ref={visualRef} className="relative scroll-mt-24">
          <div className="absolute -inset-6 sm:-inset-10 dot-field rounded-3xl [mask-image:radial-gradient(closest-side,black,transparent)]" aria-hidden="true" />
          <div className="relative">
            {scanResult ? (
              <ProfileReview
                result={scanResult}
                email={workEmail}
                setEmail={setWorkEmail}
                onSubmit={handleSendMagicLink}
                sending={sendingLink}
                sent={linkSent}
              />
            ) : scanning ? (
              <ScanProgress domain={domainOf(url)} steps={scanSteps} />
            ) : (
              <MatchPreview />
            )}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how-it-works" className="gutter py-24 sm:py-28 border-t border-neutral-200 scroll-mt-16">
        <SectionHead
          eyebrow="How it works"
          title="Three steps. You only type the first."
          sub="No pitch to write, no forms to fill. Your website already says what you do."
        />

        <div className="mt-16 grid md:grid-cols-3 border border-neutral-200 rounded-2xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-neutral-200">
          {/* 1 */}
          <div className="p-7 sm:p-8 flex flex-col">
            <div className="font-mono-geist text-sm text-neutral-400">01</div>
            <h3 className="mt-3 text-xl font-semibold tracking-tight">Paste your URL</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-neutral-500">
              We read what you do, who it's for, your Pro price and the tools you already use. You confirm with a few taps.
            </p>
            <div className="mt-auto pt-8"><div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-3">
              <div className="h-9 rounded-lg bg-white border border-neutral-200 flex items-center px-3 text-sm">
                <span className="text-neutral-400 font-mono-geist text-xs mr-1">https://</span>clipo.app
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Chip tone="ink">Demo videos</Chip>
                <Chip>$29/mo</Chip>
                <Chip tone="soft">React</Chip>
                <Chip tone="soft">Stripe</Chip>
              </div>
            </div></div>
          </div>

          {/* 2 */}
          <div className="p-7 sm:p-8 flex flex-col">
            <div className="font-mono-geist text-sm text-neutral-400">02</div>
            <h3 className="mt-3 text-xl font-semibold tracking-tight">Get matched both ways</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-neutral-500">
              A match means each product fills a gap the other has. One line tells you why it makes sense.
            </p>
            <div className="mt-auto pt-8"><div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-2.5">
              {[
                { a: "CiteCheck", b: "AI search visibility", strong: true },
                { a: "Pagepulse", b: "Uptime alerts" },
                { a: "Inboxly", b: "Cold email" },
              ].map((m) => (
                <div key={m.a} className="flex items-center justify-between h-10 px-3 rounded-lg bg-white border border-neutral-200">
                  <span className="flex items-center gap-2.5 text-sm">
                    <Monogram name={m.a} size="w-6 h-6" dark={m.strong} />
                    <span className="font-medium">{m.a}</span>
                    <span className="text-neutral-400 hidden sm:inline">{m.b}</span>
                  </span>
                  <ArrowLeftRight className="w-3.5 h-3.5 text-neutral-400" />
                </div>
              ))}
            </div></div>
          </div>

          {/* 3 */}
          <div className="p-7 sm:p-8 flex flex-col">
            <div className="font-mono-geist text-sm text-neutral-400">03</div>
            <h3 className="mt-3 text-xl font-semibold tracking-tight">Swap codes blind</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-neutral-500">
              Each side pastes a 90-day Pro code. Nobody sees anything until both are in, then both unlock together.
            </p>
            <div className="mt-auto pt-8"><div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-white border border-neutral-200 p-3">
                <div className="text-[11px] text-neutral-500">Clipo</div>
                <div className="mt-1 font-mono-geist text-sm">CLIPO-90-X7Q2</div>
              </div>
              <div className="rounded-lg bg-white border border-neutral-200 p-3">
                <div className="text-[11px] text-neutral-500 flex items-center gap-1">
                  CiteCheck <Lock className="w-3 h-3" />
                </div>
                <div className="mt-1 font-mono-geist text-sm text-neutral-300 tracking-widest">••••••••</div>
              </div>
            </div></div>
          </div>
        </div>
      </section>

      {/* ── Live startups ── */}
      {featured.length > 0 && (
        <section className="gutter pb-24 sm:pb-28">
          <div className="flex items-end justify-between gap-6">
            <div>
              <Eyebrow>On Solo Barter</Eyebrow>
              <h3 className="mt-2 text-2xl font-semibold tracking-tight">Startups ready to swap</h3>
            </div>
            <button onClick={focusStart} className="text-sm font-medium inline-flex items-center gap-1 hover:gap-2 transition-all">
              Add yours <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.slice(0, 8).map((s) => (
              <div key={s._id} className="rounded-2xl border border-neutral-200 p-5 hover:border-neutral-400 transition flex flex-col">
                <div className="flex items-center gap-3">
                  <Monogram name={s.name} src={s.logoUrl} />
                  <div className="min-w-0">
                    <div className="font-semibold truncate flex items-center gap-1.5">
                      {s.name}
                      {s.verified && <BadgeCheck className="w-4 h-4 text-neutral-950 shrink-0" />}
                    </div>
                    <div className="text-xs text-neutral-500 truncate">{(s.offers || [])[0]}</div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-neutral-500 line-clamp-2">{s.tagline}</p>
                <div className="mt-auto pt-4 flex items-center justify-between text-xs text-neutral-500">
                  {s.proPrice?.monthly ? <span className="font-mono-geist text-neutral-950">${s.proPrice.monthly}/mo</span> : <span />}
                  <span>{s.stats?.completed || 0} swaps</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Trust ── */}
      <section id="trust" className="gutter py-24 sm:py-28 bg-neutral-50 border-y border-neutral-200 scroll-mt-16">
        <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-14 lg:gap-20 items-start">
          <div className="lg:sticky lg:top-28">
            <SectionHead
              eyebrow="Trust"
              title="Built so nobody gets burned."
              sub="Every trade runs on clocks and clear rules. No chasing people in DMs, no awkward follow-ups."
            />
            <div className="mt-8 inline-flex items-center gap-3 rounded-xl bg-white border border-neutral-200 px-4 py-3">
              <Monogram name="Clipo" size="w-8 h-8" dark />
              <div className="text-sm">
                <div className="font-medium flex items-center gap-1.5">
                  Clipo <BadgeCheck className="w-4 h-4" />
                </div>
                <div className="text-neutral-500 font-mono-geist text-xs">14 swaps · 100% valid</div>
              </div>
            </div>
            <p className="mt-2 text-xs text-neutral-400">Every profile shows its swap record.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {[
              {
                icon: BadgeCheck,
                title: "Verified founders",
                body: "Trading needs an email at your startup's own domain. No anonymous accounts.",
              },
              {
                icon: Lock,
                title: "Revealed together",
                body: "Codes stay sealed until both sides submit. Neither of you can take and run.",
              },
              {
                icon: Clock,
                title: "72-hour timeout",
                body: "If the other side never sends their code, the trade closes and your code is deleted.",
              },
              {
                icon: Flag,
                title: "48-hour guarantee",
                body: "Report a code that doesn't work. They get 24 hours to fix it, or they're banned and you're refunded.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl bg-white border border-neutral-200 p-6">
                <div className="w-10 h-10 rounded-xl bg-neutral-950 text-white flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-5 font-semibold text-lg tracking-tight">{title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-500">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="gutter py-24 sm:py-28 scroll-mt-16">
        <SectionHead
          eyebrow="Pricing"
          title="Free to start. Small fee after."
          sub="Your first swap costs nothing. After that you pay 10% of the value you receive, at least $3 and at most $19."
        />

        <div className="mt-14 grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5">
          {/* Calculator */}
          <div className="rounded-2xl border border-neutral-200 p-7 sm:p-9">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="price" className="text-sm text-neutral-500">
                Pro plan you receive
              </label>
              <div className="font-mono-geist text-2xl font-medium">${monthlyPrice}<span className="text-sm text-neutral-400">/mo</span></div>
            </div>
            <input
              id="price"
              type="range"
              min="9"
              max="99"
              step="1"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(Number(e.target.value))}
              className="range-ink mt-5 w-full"
            />
            <div className="mt-1 flex justify-between text-xs text-neutral-400 font-mono-geist">
              <span>$9</span>
              <span>$99</span>
            </div>

            <div className="mt-9 grid grid-cols-3 rounded-xl border border-neutral-200 divide-x divide-neutral-200">
              <div className="p-4 sm:p-5">
                <div className="text-xs text-neutral-500">You receive</div>
                <div className="mt-1.5 font-mono-geist text-xl sm:text-2xl font-medium">${threeMonth}</div>
                <div className="mt-0.5 text-[11px] text-neutral-400">3 months of Pro</div>
              </div>
              <div className="p-4 sm:p-5">
                <div className="text-xs text-neutral-500">Fee</div>
                <div className="mt-1.5 font-mono-geist text-xl sm:text-2xl font-medium">${fee}</div>
                <div className="mt-0.5 text-[11px] text-neutral-400">$0 on your first</div>
              </div>
              <div className="p-4 sm:p-5 bg-neutral-950 text-white rounded-r-xl">
                <div className="text-xs text-neutral-400">You save</div>
                <div className="mt-1.5 font-mono-geist text-xl sm:text-2xl font-medium">${threeMonth - fee}</div>
                <div className="mt-0.5 text-[11px] text-neutral-400">${threeMonth} on your first</div>
              </div>
            </div>

            <p className="mt-5 text-sm text-neutral-500">
              Fees come from a prepaid wallet, so your card isn't charged $3 at a time.
            </p>
          </div>

          {/* Founding pass */}
          <div className="rounded-2xl bg-neutral-950 text-white p-7 sm:p-9 flex flex-col">
            <div className="text-sm text-neutral-400">Founding Pass</div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-5xl font-semibold tracking-tight">$69</span>
              <span className="text-neutral-400">once</span>
            </div>
            <p className="mt-3 text-[15px] text-neutral-300">For the first 200 startups.</p>
            <ul className="mt-7 space-y-3 text-[15px]">
              {["Unlimited swaps, no fees, for life", "Up to 10 open proposals", "Founding badge on your profile"].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 mt-1 shrink-0" strokeWidth={2.5} />
                  {t}
                </li>
              ))}
            </ul>
            <button
              onClick={focusStart}
              className="mt-10 h-11 rounded-lg bg-white text-neutral-950 text-sm font-medium hover:bg-neutral-200 transition inline-flex items-center justify-center gap-2"
            >
              Start with a free swap <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Codes guide ── */}
      <section id="codes" className="gutter py-24 sm:py-28 border-t border-neutral-200 scroll-mt-16">
        <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-14 lg:gap-20 items-start">
          <SectionHead
            eyebrow="Your code"
            title="Make a 90-day code in a minute."
            sub="Any billing tool with coupons works. No coupons? An invite link that grants Pro is fine too."
          />

          <div className="rounded-2xl border border-neutral-200 overflow-hidden">
            <div className="flex overflow-x-auto border-b border-neutral-200 bg-neutral-50">
              {Object.entries(BILLING_GUIDES).map(([id, g]) => (
                <button
                  key={id}
                  onClick={() => setGuide(id)}
                  className={`px-5 h-12 text-sm whitespace-nowrap border-b-2 -mb-px transition ${
                    guide === id
                      ? "border-neutral-950 text-neutral-950 font-medium bg-white"
                      : "border-transparent text-neutral-500 hover:text-neutral-950"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <ol className="p-6 sm:p-8 space-y-4">
              {BILLING_GUIDES[guide].steps.map((s, i) => (
                <li key={s} className="flex gap-4 text-[15px]">
                  <span className="w-6 h-6 rounded-full border border-neutral-300 text-xs font-mono-geist flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 text-neutral-700">{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="gutter py-24 sm:py-28 border-t border-neutral-200 scroll-mt-16">
        <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-14 lg:gap-20 items-start">
          <SectionHead eyebrow="FAQ" title="Questions founders ask." />
          <div className="divide-y divide-neutral-200 border-y border-neutral-200">
            {FAQS.map((f) => (
              <details key={f.q} className="faq group">
                <summary className="flex items-center justify-between gap-6 py-5 cursor-pointer text-[17px] font-medium">
                  {f.q}
                  <Plus className="faq-icon w-5 h-5 shrink-0 text-neutral-400 transition-transform" />
                </summary>
                <p className="pb-6 -mt-1 pr-10 text-[15px] leading-relaxed text-neutral-500">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="gutter pb-24 sm:pb-28">
        <div className="rounded-3xl bg-neutral-950 text-white px-7 py-16 sm:px-16 sm:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.05] max-w-[18ch]">
              Stop paying for tools you could swap for.
            </h2>
            <p className="mt-4 text-neutral-400 text-lg">Paste your URL and see your matches in under a minute.</p>
          </div>
          <button
            onClick={focusStart}
            className="h-12 px-6 rounded-lg bg-white text-neutral-950 font-medium hover:bg-neutral-200 transition inline-flex items-center justify-center gap-2 shrink-0"
          >
            Find my matches <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
