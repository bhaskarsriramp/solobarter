import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import "./landing.css";
import ProfileDialog from "../components/ProfileDialog";
import SignUpDialog from "../components/SignUpDialog";
import { ArrowRight, Check, Loader2, Plus } from "lucide-react";
import { HeroVisual, HowItWorks, SeeInAction, BenefitsSection, CreditsSection, TrustSection, ProductPreview } from "./landingSections";
import ClaimedDialog from "../components/ClaimedDialog";
import WaitlistThanks from "../components/WaitlistThanks";
import { refreshWaitlist, useWaitlist } from "../components/waitlist";

/* ───────────────────────── helpers ───────────────────────── */


function Eyebrow({ children }) {
  return (
    <div className="text-[13px] font-medium text-neutral-500 font-mono-geist tracking-tight">{children}</div>
  );
}

function SectionHead({ eyebrow, title, sub, center = false }) {
  return (
    <div className={center ? "text-center mx-auto" : ""}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className={`${eyebrow ? "mt-3 " : ""}text-3xl sm:text-[44px] leading-[1.08] font-semibold tracking-[-0.03em] text-neutral-950`}>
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

/** Turn back on once real founders' quotes replace the samples above. */
const SHOW_VOICES = false;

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

/* ───────────────────────── waitlist ───────────────────────── */

/**
 * Waitlist sign-up: work email → 6-digit code. Once the code checks out the server starts reading
 * the website, and onJoined gets the founder's entry (position, reading status, card).
 */
function WaitlistForm({ onJoined, disabled }) {
  const [step, setStep] = useState("email"); // email | code
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [note, setNote] = useState("");
  const codeRef = useRef(null);

  const send = async (resend = false) => {
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    setErrorCode("");
    setNote("");
    try {
      const res = await fetch("/api/waitlist/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorCode(data.code || "");
        throw new Error(data.error || "Something went wrong. Please try again.");
      }
      setEmail(data.email || email.trim());
      setStep("code");
      setCode("");
      setNote(resend ? "New code sent." : "");
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e?.preventDefault();
    const c = code.replace(/\D/g, "");
    if (c.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/waitlist/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: c }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "That code didn't work. Try again.");
      onJoined(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const shell = "flex flex-col sm:flex-row gap-2 p-1.5 rounded-[14px] border border-neutral-300 bg-white focus-within:border-neutral-950 transition shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-18px_rgba(0,0,0,0.18)]";
  const btn = "h-[46px] px-[18px] rounded-[10px] bg-brand-600 text-white text-[15px] font-medium hover:bg-brand-700 transition disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0";

  return (
    <div id="start" className="scroll-mt-28" style={{ marginTop: 32, maxWidth: 520 }}>
      {step === "email" ? (
        <form onSubmit={(e) => { e.preventDefault(); send(false); }} className={shell}>
          <input
            id="start-url"
            type="email"
            autoComplete="email"
            placeholder="you@yourstartup.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy || disabled}
            aria-label="Your work email"
            className="flex-1 min-w-0 h-11 px-3 bg-transparent text-[15px] placeholder-neutral-400 focus:outline-none"
          />
          <button type="submit" disabled={busy || disabled} className={btn}>
            {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Checking</> : <>Join the waitlist <ArrowRight className="w-4 h-4" /></>}
          </button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p className="mb-3 text-sm text-neutral-600">
            We sent a 6-digit code to <b className="font-medium text-neutral-950 break-all">{email}</b>.
          </p>
          <div className={shell}>
            <input
              ref={codeRef}
              id="start-url"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={busy || disabled}
              aria-label="6-digit code"
              className="flex-1 min-w-0 h-11 px-3 bg-transparent text-[20px] tracking-[0.4em] font-mono-geist placeholder-neutral-300 focus:outline-none"
            />
            <button type="submit" disabled={busy || disabled || code.length !== 6} className={btn}>
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Checking</> : <>Verify <ArrowRight className="w-4 h-4" /></>}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <button type="button" onClick={() => { setStep("email"); setError(""); setNote(""); }} className="text-neutral-500 hover:text-neutral-950 underline underline-offset-2">
              Change email
            </button>
            <button type="button" onClick={() => send(true)} disabled={busy} className="text-neutral-500 hover:text-neutral-950 underline underline-offset-2">
              Resend code
            </button>
            {note && <span className="text-emerald-700">{note}</span>}
          </div>
        </form>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-600">
          {error}{" "}
          {errorCode === "has_account" && (
            <button type="button" onClick={() => window.dispatchEvent(new Event("open-signin"))} className="underline underline-offset-2 font-medium">
              Sign in
            </button>
          )}
        </p>
      )}
    </div>
  );
}

function WaitlistTeaser({ waitlist }) {
  if (!waitlist.categories?.length) return null;
  return (
    <div className="mt-6" style={{ maxWidth: 520 }}>
      <div className="text-[13px] text-neutral-500">
        <b className="font-semibold text-neutral-950">{waitlist.count} startups</b> have joined so far, offering
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {waitlist.categories.map((c) => (
          <span key={c} className="px-2.5 py-1 rounded-md border border-neutral-200 bg-white text-xs font-medium text-neutral-700">{c}</span>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

const FAQS = [
  {
    q: "How do credits work?",
    a: "Offer seats of your own product (coupon codes or invite links). When a founder claims one, you earn its value in credits, for example $87 for 3 months of a $29 plan. Spend credits on any other tool here. Nobody has to want your product back.",
  },
  {
    q: "Can I claim before anyone claims my seats?",
    a: "Yes. Once one of your seats is approved, you get a $200 credit line, so you can claim right away. Your balance shows below $0 until founders claim your seats and you earn it back.",
  },
  {
    q: "What if the code I claim doesn't work?",
    a: "You see the code straight away and have 24 hours to report it. The founder gets 24 hours to send a working one. If they don't, your credits come back and their seat is removed. If a seat stops working later in the plan, report it from your claim: the founder gets 3 days to restore it, or you get the unused months back in credits.",
  },
  {
    q: "What if nobody claims my seats, or I find nothing to spend on?",
    a: "Your seats stay live and new startups join every week. Your seats pause once your balance reaches +$300, so you never pile up more credits than you can use.",
  },
  {
    q: "Can I cash out credits? What does it cost?",
    a: "Credits only buy tools on SoloSaaS; they can't be turned into cash. Listing seats is always free. Your first claim is free too. After that, each claim has a 10% fee, or get Lifetime once and skip fees.",
  },
  {
    q: "My tool costs me money per user (AI, API calls). Is this worth it?",
    a: "You decide how many seats and for how long. One seat for one month is enough to start. You can also claim before anyone claims yours, with your $200 credit line. Your seats pause once you've earned $300 of credits, so you never give away more than you can spend.",
  },
  {
    q: "Why do I need an email at my startup's domain?",
    a: "It proves you run the product you're offering. Anyone can open an X account; only the founder has the company inbox. You can sign up with Gmail to see which startups are listed. Seats and prices unlock once you offer a seat, and that needs your work email.",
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
  const [scanId, setScanId] = useState(null); // shared: for watching the scan
  const [draftId, setDraftId] = useState(null); // private to this visitor: edits and sign-up
  const [claimedDomain, setClaimedDomain] = useState(""); // the pasted website already has an account
  const [error, setError] = useState("");

  const [profileOpen, setProfileOpen] = useState(false);
  const [signUpOpen, setSignUpOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const pollRef = useRef(null);
  const visualRef = useRef(null);

  // Waitlist mode
  const waitlist = useWaitlist();
  const waitlistOn = !!waitlist.on;
  const [entry, setEntry] = useState(null); // this founder's waitlist entry, once verified
  const [thanksOpen, setThanksOpen] = useState(false);
  const [wlProfileOpen, setWlProfileOpen] = useState(false);

  const showResult = (d) => {
    setWlProfileOpen(d.status === "joined" && !!d.profile);
    setThanksOpen(true);
  };

  const onJoined = (data) => {
    setEntry(data);
    refreshWaitlist();
    if (data.status === "joined" || data.status === "failed") return showResult(data);
    // Reading the website: show the steps, then the card and the thank-you.
    if (window.innerWidth < 1024) setTimeout(() => visualRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const r = await fetch(`/api/waitlist/me/${data.key}`);
        if (!r.ok) return;
        const d = await r.json();
        setEntry(d);
        if (d.status === "joined" || d.status === "failed") {
          clearInterval(pollRef.current);
          showResult(d);
        }
      } catch {
        // keep polling
      }
    }, 2000);
  };

  // Closing the profile (or the thanks, when there is no profile) returns to the plain home page.
  const leaveWaitlistView = () => {
    clearInterval(pollRef.current);
    setThanksOpen(false);
    setWlProfileOpen(false);
    setEntry(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
        setClaimedDomain(data.domain);
        return;
      }

      setScanId(data.scanId);
      setDraftId(data.draftId || null);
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
      const res = await fetch(`/api/onboard/draft/${draftId}`, {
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
    <div className="lp text-neutral-950 overflow-x-clip" style={{ fontFamily: "Geist, Inter, system-ui, sans-serif" }}>
      {/* ── Hero ── */}
      <section id="top" style={{ padding: "88px 0 72px" }} className="max-sm:!pt-12">
        <div className="wrap hero">
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px 5px 6px", border: "1px solid #e5e5e5", borderRadius: 999, fontSize: 13, color: "#525252" }}>
              <span className="bg-brand-600" style={{ padding: "3px 9px", borderRadius: 999, color: "#ffffff", fontSize: 11, fontWeight: 600 }}>{waitlistOn ? "Waitlist" : "New"}</span>
              {waitlistOn ? "Opening soon for SaaS founders" : "For SaaS founders"}
            </div>
            <h1 className="h1" style={{ margin: "26px 0 0", fontWeight: 600 }}>
              Turn your Pro plan into the tools you{" "}
              <span style={{ whiteSpace: "nowrap" }}>need<span className="shake" aria-hidden="true"><img src="/logo.svg" alt="" /></span></span>
            </h1>
            <p style={{ margin: "22px 0 0", fontSize: 19, lineHeight: 1.6, color: "#525252", maxWidth: "30em" }}>
              Offer a few seats of your paid plan. Earn credits when founders claim them, and spend those credits on any tool listed here.
              {waitlistOn && " Join the waitlist with your work email and we'll set up your startup's card for launch day."}
            </p>

            {waitlistOn && (
              <>
                <WaitlistForm onJoined={onJoined} disabled={!!entry && entry.status === "reading"} />
                <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 18, fontSize: 13, color: "#525252" }}>
                  {["Work email only", "Free to list", "Verified founders only"].map((t) => (
                    <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Check className="w-[15px] h-[15px] text-emerald-700" strokeWidth={2.4} aria-hidden="true" />
                      {t}
                    </span>
                  ))}
                </div>
                <WaitlistTeaser waitlist={waitlist} />
              </>
            )}

            {!waitlistOn && <form id="start" onSubmit={handleScan} className="scroll-mt-28" style={{ marginTop: 32, maxWidth: 520 }}>
              <div className="flex flex-col sm:flex-row gap-2 p-1.5 rounded-[14px] border border-neutral-300 bg-white focus-within:border-neutral-950 transition shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-18px_rgba(0,0,0,0.18)]">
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
                    className="flex-1 min-w-0 h-11 pl-0 pr-3 bg-transparent text-[15px] placeholder-neutral-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={scanning}
                  className="h-[46px] px-[18px] rounded-[10px] bg-brand-600 text-white text-[15px] font-medium hover:bg-brand-700 transition disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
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
              <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 18, fontSize: 13, color: "#525252" }}>
                {["Lifetime free to list", "Verified founders only"].map((t) => (
                  <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Check className="w-[15px] h-[15px] text-emerald-700" strokeWidth={2.4} aria-hidden="true" />
                    {t}
                  </span>
                ))}
              </div>
            </form>}
          </div>

          <div ref={visualRef} className="scroll-mt-24">
            {waitlistOn && entry?.status === "reading" ? (
              <ScanProgress domain={entry.domain} steps={entry.steps?.length ? entry.steps : ["Checking your website is live"]} />
            ) : scanResult ? (
              <ReadyCard result={scanResult} onOpen={() => setProfileOpen(true)} />
            ) : scanning ? (
              <ScanProgress domain={domainOf(url)} steps={scanSteps} />
            ) : (
              <HeroVisual />
            )}
          </div>
        </div>
      </section>

      <HowItWorks />
      <SeeInAction />
      <BenefitsSection />
      <CreditsSection />
      <TrustSection />
      {/* Founder voices hidden until there are real quotes (the sample "@demo_" posts read as "nobody uses this yet"). */}
      {SHOW_VOICES && <FounderVoices />}
      <ProductPreview />

      {/* ── FAQ ── */}
      <section id="faq" className="wrap py-24 sm:py-28 border-t border-neutral-200 scroll-mt-16">
        <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-14 lg:gap-20 items-start">
          <SectionHead title="Questions founders ask." />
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
      <section className="wrap pb-24 sm:pb-28">
        <div className="rounded-3xl bg-neutral-950 text-white px-7 py-16 sm:px-16 sm:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.05] max-w-[18ch]">
              Stop paying for tools you could earn.
            </h2>
            <p className="mt-4 text-neutral-400 text-lg">
              {waitlistOn ? "Join the waitlist with your work email. Your startup's card will be ready on launch day." : "Paste your URL, offer a seat, and claim your first tool today."}
            </p>
          </div>
          <button
            onClick={focusStart}
            className="h-12 px-6 rounded-lg bg-white text-neutral-950 font-medium hover:bg-neutral-200 transition inline-flex items-center justify-center gap-2 shrink-0"
          >
            {waitlistOn ? "Join the waitlist" : "List my startup"} <ArrowRight className="w-4 h-4" />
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
      {entry && (
        <ProfileDialog
          open={wlProfileOpen}
          profile={entry.profile}
          readOnly
          badge={`#${entry.position} on the waitlist`}
          footnote={`This is how ${entry.profile?.name || entry.domain} will look to other founders on launch day.`}
          onClose={thanksOpen ? () => setThanksOpen(false) : leaveWaitlistView}
        />
      )}
      {entry && (
        <WaitlistThanks
          open={thanksOpen}
          position={entry.position}
          email={entry.email}
          domain={entry.domain}
          liveAt={waitlist.liveAt}
          failed={entry.status === "failed"}
          onClose={wlProfileOpen ? () => setThanksOpen(false) : leaveWaitlistView}
        />
      )}
      {claimedDomain && <ClaimedDialog domain={claimedDomain} onClose={() => setClaimedDomain("")} />}
      <SignUpDialog
        open={signUpOpen}
        domain={scanResult?.domain || ""}
        name={scanResult?.name}
        logoUrl={scanResult?.logoUrl}
        draftId={draftId}
        onClose={() => setSignUpOpen(false)}
        onBack={() => {
          setSignUpOpen(false);
          setProfileOpen(true);
        }}
      />
    </div>
  );
}
