import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import handshakeIcon from "../assets/handshake.svg";
import "./landing.css";
import ProfileDialog from "../components/ProfileDialog";
import SignUpDialog from "../components/SignUpDialog";
import {
  ArrowRight,
  ArrowLeftRight,
  Video,
  Radar,
  BadgeCheck,
  Check,
  Clock,
  Flag,
  Loader2,
  Lock,
  Plus,
  Coins,
  MessageSquare,
  Database,
} from "lucide-react";

/* ───────────────────────── helpers ───────────────────────── */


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

// Example only: shows what offering and claiming look like before the visitor scans.
function MatchPreview() {
  return (
    <figure className="deal">
      <div className="deal-pair">
        <div className="ticket ticket-give">
          <span className="ticket-label">You offer</span>
          <Video aria-hidden="true" />
          <strong>Clipo Pro</strong>
          <p>Launch video maker</p>
          <div className="ticket-term">3 months per seat<span className="mt-1 block font-normal">Earn $87 credits</span></div>
        </div>
        <span className="deal-link" aria-hidden="true"><Coins /></span>
        <div className="ticket ticket-get">
          <span className="ticket-label">You claim</span>
          <Radar aria-hidden="true" />
          <strong>CiteCheck Pro</strong>
          <p>AI search tracking</p>
          <div className="ticket-term">2 months of access<span className="mt-1 block font-normal">$98 credits</span></div>
        </div>
      </div>
    </figure>
  );
}

/* ── How credits work: four wallets, one step at a time ── */

const FLOW_WALLETS = [
  { id: "clipo", name: "Clipo", what: "Video", icon: Video },
  { id: "cite", name: "CiteCheck", what: "AI search", icon: Radar },
  { id: "feed", name: "FeedPing", what: "Feedback", icon: MessageSquare },
  { id: "supa", name: "SupaStack", what: "Database", icon: Database },
];

// Each step: the seat that moved (giver → claimer) and every wallet's balance after it.
const FLOW_STEPS = [
  { label: "Everyone starts at $0", seat: null, bal: { clipo: 0, cite: 0, feed: 0, supa: 0 } },
  { label: "Clipo claims CiteCheck", seat: { from: "cite", to: "clipo", what: "CiteCheck · 2 months", value: 78 }, bal: { clipo: -78, cite: 78, feed: 0, supa: 0 } },
  { label: "FeedPing claims Clipo", seat: { from: "clipo", to: "feed", what: "Clipo · 3 months", value: 87 }, bal: { clipo: 9, cite: 78, feed: -87, supa: 0 } },
  { label: "CiteCheck claims SupaStack", seat: { from: "supa", to: "cite", what: "SupaStack · 3 months", value: 78 }, bal: { clipo: 9, cite: 0, feed: -87, supa: 78 } },
];

const signed = (n) => (n === 0 ? "$0" : `${n < 0 ? "−" : "+"}$${Math.abs(n)}`);

function CreditFlow() {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const s = FLOW_STEPS[step];
  const prev = FLOW_STEPS[Math.max(0, step - 1)].bal;

  // Plays on its own until the visitor taps a step (and never for reduced-motion users).
  useEffect(() => {
    if (!auto || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setStep((i) => (i + 1) % FLOW_STEPS.length), step === 0 ? 2200 : 3400);
    return () => clearTimeout(t);
  }, [step, auto]);

  const pick = (i) => {
    setAuto(false);
    setStep(i);
  };
  const total = Object.values(s.bal).reduce((a, b) => a + b, 0);
  const nameOf = (id) => FLOW_WALLETS.find((w) => w.id === id)?.name;

  return (
    <section id="credits" aria-labelledby="credits-title" className="gutter scroll-mt-16 py-16 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <Eyebrow>How credits work</Eyebrow>
          <h2 id="credits-title" className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-5xl">
            Value moves in a circle.
          </h2>
          <p className="mt-3 text-lg text-neutral-500">Nobody has to want your product back.</p>
        </div>

        {/* Steps */}
        <ol className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Steps">
          {FLOW_STEPS.map((x, i) => (
            <li key={x.label}>
              <button
                onClick={() => pick(i)}
                aria-current={i === step ? "step" : undefined}
                className={`w-full h-full text-left rounded-xl border px-3.5 py-3 transition ${
                  i === step ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
                }`}
              >
                <span className={`block font-mono text-xs ${i === step ? "text-neutral-400" : "text-neutral-400"}`}>0{i + 1}</span>
                <span className="mt-1 block text-sm font-medium leading-snug">{x.label}</span>
              </button>
            </li>
          ))}
        </ol>

        {/* What moved */}
        <div className="mt-6 min-h-[56px] flex items-center justify-center">
          {s.seat ? (
            <div key={step} className="credit-move inline-flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm">
              <span className="px-3 py-1.5 rounded-full bg-[#fdfbf8] border border-[#f6eee3] font-medium">{s.seat.what} seat</span>
              <ArrowRight className="w-4 h-4 text-neutral-400" aria-hidden="true" />
              <span className="font-medium">{nameOf(s.seat.to)}</span>
              <span className="hidden sm:inline text-neutral-300" aria-hidden="true">·</span>
              <span className="px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 font-semibold tabular-nums">
                ${s.seat.value} credits → {nameOf(s.seat.from)}
              </span>
            </div>
          ) : (
            <span className="text-sm text-neutral-500">Each founder offers seats of their own product.</span>
          )}
        </div>

        {/* Wallets */}
        <ul className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {FLOW_WALLETS.map(({ id, name, what, icon: Icon }) => {
            const bal = s.bal[id];
            const delta = bal - prev[id];
            const role = s.seat?.to === id ? "claimed" : s.seat?.from === id ? "earned" : null;
            return (
              <li
                key={id}
                className={`relative rounded-2xl border p-4 sm:p-5 transition-colors duration-500 ${
                  role === "earned" ? "border-emerald-300 bg-emerald-50/60" : role === "claimed" ? "border-neutral-950 bg-white" : "border-neutral-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-neutral-100">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-[15px] leading-tight truncate">{name}</span>
                    <span className="block text-xs text-neutral-500">{what}</span>
                  </span>
                </div>
                <div className="mt-4 text-xs text-neutral-500">Credits</div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-500 ${bal > 0 ? "text-emerald-700" : "text-neutral-950"}`}>
                    {signed(bal)}
                  </span>
                  {step > 0 && delta !== 0 && (
                    <span
                      key={`${id}-${step}`}
                      className={`credit-delta px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${delta > 0 ? "bg-emerald-600 text-white" : "bg-neutral-950 text-white"}`}
                    >
                      {signed(delta)}
                    </span>
                  )}
                </div>
                {role && <div className="mt-1 text-xs font-medium text-neutral-500">{role === "earned" ? "Earned" : "Claimed a tool"}</div>}
              </li>
            );
          })}
        </ul>

        {/* Total + limits */}
        <div className="mt-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="rounded-2xl bg-neutral-950 text-white px-5 py-4 flex items-center justify-between">
            <span className="text-sm text-neutral-400">All wallets together</span>
            <span className="text-2xl font-semibold tabular-nums">${total}</span>
          </div>
          <div className="rounded-2xl border border-neutral-200 px-5 py-4">
            <div className="relative h-2 rounded-full bg-gradient-to-r from-neutral-300 via-neutral-100 to-emerald-300">
              <span className="absolute top-1/2 -translate-y-1/2 w-px h-4 bg-neutral-400" style={{ left: "40%" }} aria-hidden="true" />
            </div>
            <div className="mt-2 grid grid-cols-3 text-xs">
              <span>
                <strong className="block text-neutral-950 tabular-nums">−$200</strong>
                <span className="text-neutral-500">Claim before you earn</span>
              </span>
              <span className="text-center" style={{ marginLeft: "-6%" }}>
                <strong className="block text-neutral-950">$0</strong>
                <span className="text-neutral-500">Start</span>
              </span>
              <span className="text-right">
                <strong className="block text-neutral-950 tabular-nums">+$300</strong>
                <span className="text-neutral-500">Seats pause</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const samplePosts = [
  { name: "Mira Shah", handle: "mirabuilds", initials: "MS", color: "bg-orange-100", text: "I needed a demo video for Thursday. Claimed a video tool with credits the same afternoon, and the founder never had to want my product back." },
  { name: "Owen Park", handle: "owenmakes", initials: "OP", color: "bg-sky-100", text: "My favorite part was skipping the listing form. Pasted my URL, added three seats of our Pro plan, and claimed an analytics tool before anyone had claimed mine." },
  { name: "Nia Cole", handle: "niaships", initials: "NC", color: "bg-violet-100", text: "Two founders claimed my feedback widget, and I spent the credits on email reporting. Found my first broken welcome email on day one." },
  { name: "Dev Rao", handle: "devatwork", initials: "DR", color: "bg-amber-100", text: "The code showed up the second I claimed. Tiny detail, but no waiting on another founder to reply made it feel like buying, not bargaining." },
  { name: "Lena Moss", handle: "lenamakes", initials: "LM", color: "bg-rose-100", text: "A founder who claimed my scheduler sent a screenshot of the exact step that confused her. I fixed the label before lunch. That seat paid for itself." },
  { name: "Sam Vale", handle: "samships", initials: "SV", color: "bg-indigo-100", text: "I offered a few help desk seats and spent the credits on a changelog tool. Finally sent customers a release note the same day we shipped." },
];

function FounderPost({ post }) {
  return (
    <figure className="founder-post rounded-2xl border border-neutral-800 bg-black text-white p-6">
      <figcaption className="flex items-center gap-3">
        <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-neutral-950 ${post.color}`}>{post.initials}</span>
        <span><strong className="block text-base">{post.name}</strong><span className="text-sm text-neutral-400">@demo_{post.handle}</span></span>
        <svg aria-hidden="true" className="ml-auto h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
      </figcaption>
      <blockquote className="mt-4 text-base leading-relaxed text-neutral-100">{post.text}</blockquote>
    </figure>
  );
}

function FounderVoices() {
  return (
    <section id="founder-voices" aria-labelledby="voices-title" className="gutter border-t border-neutral-200 bg-neutral-50 py-16 sm:py-24">
      <h2 id="voices-title" className="text-center text-3xl font-semibold tracking-tight sm:text-5xl">What founders are saying.</h2>
      <div className="founder-posts">
        {samplePosts.slice(0, 5).map(post => <FounderPost key={post.handle} post={post} />)}
      </div>
      <div className="voices-mobile">
        {[samplePosts.slice(0, 3), samplePosts.slice(3)].map(row => (
          <div className="voices-lane" key={row[0].handle}>
            <div className="voices-track">
              {[false, true].map(copy => (
                <div className="voices-group" key={String(copy)} aria-hidden={copy || undefined}>
                  {row.map(post => <FounderPost key={post.handle} post={post} />)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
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
                  last ? "border-2 border-brand-100 border-t-brand-600 animate-spin" : "bg-brand-600 text-white"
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

function ReadyCard({ result, onOpen }) {
  return (
    <div className="rounded-2xl bg-white border border-neutral-200 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)] p-6">
      <div className="flex items-center gap-3.5">
        <Monogram name={result.name} src={result.logoUrl} size="w-12 h-12" dark />
        <div className="min-w-0">
          <div className="text-lg font-semibold tracking-tight truncate">{result.name}</div>
          <div className="text-xs text-neutral-500 truncate">{result.domain}</div>
        </div>
      </div>
      {result.tagline && <p className="mt-4 text-sm leading-relaxed text-neutral-600">{result.tagline}</p>}
      <button
        onClick={onOpen}
        className="mt-5 w-full h-11 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition inline-flex items-center justify-center gap-2"
      >
        Review your profile <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

const BILLING_GUIDES = {
  stripe: {
    label: "Stripe",
    steps: [
      "Product catalog → Coupons → Create coupon.",
      "Set the discount to 100% for the seat's length in months.",
      "Generate a promotion code and limit it to 1 redemption.",
      "Paste the code on your Seats page.",
    ],
  },
  dodo: {
    label: "Dodo Payments",
    steps: [
      "Create a percentage discount for the product you’re offering.",
      "Set it to 100% for the seat's number of billing cycles.",
      "Limit the discount code to one redemption.",
      "Add the code and checkout link on your Seats page.",
    ],
  },
  razorpay: {
    label: "Razorpay",
    steps: [
      "In Subscriptions, create a subscription link for the plan you're offering.",
      "Set billing to start after the seat's access period and leave the upfront amount empty.",
      "Confirm the authorization and renewal terms with the other founder. Billing starts automatically unless the subscription is cancelled.",
      "Add the link on your Seats page and grant access for the trial period.",
    ],
  },
  paddle: {
    label: "Paddle",
    steps: [
      "Discounts → New discount.",
      "Choose a recurring 100% discount for the seat's length.",
      "Set the usage limit to 1.",
      "Paste the code on your Seats page.",
    ],
  },
  coupon: {
    label: "Coupon code",
    steps: [
      "Create a coupon for the paid plan you're offering.",
      "Set the discount to 100% for the seat's length.",
      "Limit the code to one redemption.",
      "Paste the coupon code and its redemption link on your Seats page.",
    ],
  },
  invite: {
    label: "Invite link",
    steps: [
      "No coupon support? Create a sign-up or team invite link.",
      "Make it grant the plan you're offering, for the seat's length.",
      "Paste the link on your Seats page instead of a code.",
    ],
  },
};

const FAQS = [
  {
    q: "How do credits work?",
    a: "Offer seats of your own product (coupon codes or invite links). When a founder claims one, you earn its value in credits, for example $87 for 3 months of a $29 plan. Spend credits on any other tool here. Nobody has to want your product back.",
  },
  {
    q: "Can I claim before anyone claims my seats?",
    a: "Yes. Once one of your seats is approved, your balance can go down to −$200, so you can claim right away. You earn it back as founders claim your seats.",
  },
  {
    q: "What if the code I claim doesn't work?",
    a: "You see the code straight away and have 48 hours to report it. The founder gets 24 hours to send a working one. If they don't, your credits come back and their seat is removed.",
  },
  {
    q: "What if nobody claims my seats, or I find nothing to spend on?",
    a: "Your seats stay live and new startups join every week. Your seats pause once your balance reaches +$300, so you never pile up more credits than you can use.",
  },
  {
    q: "Can I cash out credits? What does it cost?",
    a: "Credits only buy tools on SoloSaaS; they can't be turned into cash. Offering seats and claiming tools are both free right now.",
  },
  {
    q: "Why do I need an email at my startup's domain?",
    a: "It proves you run the product you're offering. Anyone can open an X account; only the founder has the company inbox. You can sign up with Gmail and look around, but offering seats and claiming needs your work email.",
  },
  {
    q: "What do I have to write?",
    a: "Almost nothing. We read your website for what you do, who it's for, your pricing and your stack. You confirm it with a few taps, then paste one code per seat.",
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

  const [profileOpen, setProfileOpen] = useState(false);
  const [signUpOpen, setSignUpOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [guide, setGuide] = useState("stripe");

  const pollRef = useRef(null);
  const visualRef = useRef(null);

  useEffect(() => {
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
    setProfileOpen(false);
    setSignUpOpen(false);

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
        setError("This startup is already on SoloSaaS. Sign in to continue.");
        window.dispatchEvent(new Event("open-signin"));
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
            setProfileOpen(true);
          } else if (pollData.status === "failed") {
            clearInterval(pollRef.current);
            setScanning(false);
            setError(pollData.error || "We couldn't read that website. Check the address and try again.");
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

  // Profile "Submit": save the founder's chip choices, then ask for the work email.
  const handleProfileSubmit = async ({ offers, needs }) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/onboard/draft/${scanId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileData: { offers, needs } }),
      });
      if (res.ok) setScanResult((r) => ({ ...r, offers, needs }));
    } catch {
      // the draft keeps the scanned values; sign-up still works
    } finally {
      setSaving(false);
      setProfileOpen(false);
      setSignUpOpen(true);
    }
  };

  const focusStart = () => {
    document.getElementById("start")?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => document.getElementById("start-url")?.focus({ preventScroll: true }), 450);
  };


  return (
    <div className="text-neutral-950 overflow-x-clip">
      {/* ── Hero ── */}
      <section className="gutter pt-14 sm:pt-20 pb-20 sm:pb-28 grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-y-8 lg:gap-x-20 lg:gap-y-9 items-center">
        <div>
          <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-neutral-200 text-[13px] text-neutral-600">
            <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[11px] font-medium">New</span>
            For SaaS founders
          </div>

          <h1 className="mt-7 text-[44px] sm:text-6xl xl:text-[76px] leading-[1.02] font-semibold tracking-[-0.045em]">
            Turn your Pro plan into the tools you <span className="whitespace-nowrap">need<img src={handshakeIcon} alt="" className="ml-[16px] inline-block h-[0.9386em] w-[0.9386em] align-baseline translate-y-[calc(16%_+_9px)]" /></span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl leading-relaxed text-neutral-500 max-w-[46ch]">
            Paste your website and offer a few seats of your paid plan. Earn credits when founders claim them, and spend credits on any tool here.
          </p>
        </div>

        <div ref={visualRef} className="relative scroll-mt-24 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div className="absolute -inset-6 sm:-inset-10 dot-field rounded-3xl [mask-image:radial-gradient(closest-side,black,transparent)]" aria-hidden="true" />
          <div className="relative">
            {scanResult ? (
              <ReadyCard result={scanResult} onOpen={() => setProfileOpen(true)} />
            ) : scanning ? (
              <ScanProgress domain={domainOf(url)} steps={scanSteps} />
            ) : (
              <MatchPreview />
            )}
          </div>
        </div>

        <form id="start" onSubmit={handleScan} className="w-full max-w-xl scroll-mt-28 lg:col-start-1 lg:row-start-2">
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
              className="h-11 px-5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Reading
                </>
              ) : (
                <>
                  List my startup <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-500">
            {["Verified founders only", "No card needed"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-neutral-950" strokeWidth={2.5} />
                {t}
              </span>
            ))}
          </div>
        </form>
      </section>

      <FounderVoices />

      <section id="how-it-works" aria-labelledby="how-title" className="gutter scroll-mt-16 bg-neutral-950 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
            <header>
              <p className="mb-5 flex items-center gap-2 text-sm font-medium text-indigo-200"><Lock size={16} aria-hidden="true" /> How it works</p>
              <h2 id="how-title" className="text-5xl font-semibold leading-none tracking-tight sm:text-7xl">One code.<br /><em className="font-serif font-normal text-indigo-200">One seat.</em></h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-neutral-300">Each seat you offer is one coupon code or invite link for your paid plan. Create them in your billing tool, add them on your Seats page, and we check them before they go live.</p>
            </header>
            <div id="codes" className="scroll-mt-24 rounded-2xl border-t-4 border-indigo-400 bg-white p-6 text-neutral-950 sm:p-8">
              <h3 className="text-2xl font-semibold tracking-tight">{guide === "razorpay" || guide === "invite" ? "Create your access link" : "Create your access code"}</h3>
              <label htmlFor="billing-guide" className="mb-2 mt-5 block text-sm font-medium text-neutral-600">Your billing tool</label>
              <select id="billing-guide" value={guide} onChange={event => setGuide(event.target.value)} className="w-full rounded-lg border border-neutral-300 bg-white p-3 focus-visible:outline-indigo-600">
                {Object.entries(BILLING_GUIDES).map(([id, tool]) => <option key={id} value={id}>{tool.label}</option>)}
              </select>
              <ol className="mt-5 hidden list-decimal md:block space-y-3 pl-6 leading-relaxed text-neutral-700 marker:font-mono marker:text-indigo-700">
                {BILLING_GUIDES[guide].steps.map(step => <li key={step} className="pl-1">{step}</li>)}
              </ol>
            </div>
          </div>
          <ul id="trust" aria-label="Credit Pool protections" tabIndex={0} className="protection-row scroll-mt-24">
            {[
              { icon: BadgeCheck, variant: "identity", title: "Work email verified", body: "Each founder verifies an email at their product’s domain before trading." },
              { icon: Clock, variant: "term", title: "You set the length", body: "Offer 1 seat or many, from 1 to 12 months each. Each code gives exactly what you chose." },
              { icon: Lock, variant: "reveal", title: "Checked before live", body: "We check every code before it can be claimed. Codes stay encrypted until a founder claims them." },
              { icon: Flag, variant: "report", title: "48 hours to report", body: "Report a broken code within 48 hours. The founder has 24 hours to fix it, or your credits come back." },
            ].map(({ icon: Icon, variant, title, body }) => (
              <li key={variant} className={`protection-card protection-${variant}`}>
                <div className="protection-art" aria-hidden="true">
                  {variant === "identity" && <div className="domain-slip"><span>@startup.co</span><Icon size={25} /></div>}
                  {variant === "reveal" && <div className="code-pair"><span>••••</span><Icon size={23} /><span>••••</span></div>}
                  {variant === "term" && <div className="timer-dial"><span>3<small> mo</small></span></div>}
                  {variant === "report" && <div className="report-ticket"><Icon size={22} /><span>48 hours</span></div>}
                </div>
                <div className="protection-copy"><h3>{title}</h3><p>{body}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CreditFlow />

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
              Stop paying for tools you could earn.
            </h2>
            <p className="mt-4 text-neutral-400 text-lg">Paste your URL, offer a seat, and claim your first tool today.</p>
          </div>
          <button
            onClick={focusStart}
            className="h-12 px-6 rounded-lg bg-white text-neutral-950 font-medium hover:bg-neutral-200 transition inline-flex items-center justify-center gap-2 shrink-0"
          >
            List my startup <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <ProfileDialog
        open={profileOpen}
        profile={scanResult}
        submitting={saving}
        onClose={() => setProfileOpen(false)}
        onSubmit={handleProfileSubmit}
      />
      <SignUpDialog
        open={signUpOpen}
        domain={scanResult?.domain || ""}
        name={scanResult?.name}
        logoUrl={scanResult?.logoUrl}
        scanId={scanId}
        onClose={() => setSignUpOpen(false)}
        onBack={() => {
          setSignUpOpen(false);
          setProfileOpen(true);
        }}
      />
    </div>
  );
}
