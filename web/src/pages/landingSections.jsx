// Generated from the approved landing design (see the design artifact). Static sections of the landing page.
import React, { useEffect, useRef } from "react";
import "./landing-sections.css";

// Adds "inview" once a section scrolls into view, so its animations start from the beginning there.
function useInView() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { el.classList.add("inview"); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { el.classList.add("inview"); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function HeroVisual() {
  return (
<>
{/* Product composition */}
<div style={{ position: "relative", padding: "24px 0 40px" }}>
<div aria-hidden="true" style={{ position: "absolute", inset: "-40px -20px", backgroundImage: "radial-gradient(#e5e5e5 1px, transparent 1px)", backgroundSize: "18px 18px", borderRadius: "28px", opacity: "0.7" }}></div>

<article style={{ position: "relative", maxWidth: "440px", marginLeft: "auto", background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "20px", padding: "24px", boxShadow: "0 30px 60px -30px rgba(10,10,10,0.25)" }}>
<div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
<div style={{ width: "46px", height: "46px", borderRadius: "12px", background: "#0a0a0a", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "600" }}>C</div>
<div style={{ flex: "1", minWidth: "0" }}>
<div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "17px", letterSpacing: "-0.01em" }}>CiteCheck <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" strokeWidth="2" aria-label="Verified founder" role="img"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"></path><path d="m9 12 2 2 4-4"></path></svg></div>
<div style={{ fontSize: "12px", color: "#737373" }}>citecheck.co ↗</div>
</div>
<span style={{ fontSize: "11px", fontWeight: "500", color: "#6b21d6" }}>9 claims done</span>
</div>
<p style={{ margin: "16px 0 0", fontSize: "15px", lineHeight: "1.55", color: "#525252" }}>Track your SaaS visibility across Perplexity, ChatGPT and Claude.</p>
<div style={{ marginTop: "18px", background: "#ffffff", border: "1px solid #e5e5e5", borderRadius: "14px", padding: "16px" }}>
<div style={{ fontSize: "12px", color: "#737373" }}>You get</div>
<div style={{ marginTop: "6px", display: "flex", alignItems: "center", justifyContent: "space-between", height: "40px", border: "1px solid #d4d4d4", borderRadius: "10px", padding: "0 12px" }}>
<span style={{ fontWeight: "600", fontSize: "14px" }}>Growth plan · 2 months</span>
<span style={{ fontSize: "12px", color: "#737373" }}>3 options ⌄</span>
</div>
<div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px", color: "#404040" }}>
<span style={{ display: "flex", gap: "8px" }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>Track 50 prompts daily</span>
<span style={{ display: "flex", gap: "8px" }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>Competitor share of voice</span>
<span style={{ display: "flex", gap: "8px" }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>Weekly visibility report</span>
</div>
</div>
<div style={{ marginTop: "18px", paddingTop: "16px", borderTop: "1px solid #efe6da", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
<div><div style={{ fontSize: "14px" }}><b>$78</b> <span style={{ color: "#737373" }}>credits</span></div><div style={{ fontSize: "12px", color: "#b45309" }}>1 seat left</div></div>
<a href="/#start" style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "40px", padding: "0 16px", borderRadius: "10px", background: "#0a0a0a", color: "#ffffff", fontSize: "14px", fontWeight: "500", textDecoration: "none" }}>Claim now</a>
</div>
</article>

<div className="hv-landed float-a" style={{ position: "absolute", left: "0", top: "70px", width: "236px", background: "#ffffff", border: "1px solid #e5e5e5", borderRadius: "16px", padding: "14px 16px", boxShadow: "0 20px 40px -24px rgba(10,10,10,0.35)" }}>
<div style={{ fontSize: "12px", color: "#737373" }}>Credits</div>
<div style={{ marginTop: "2px", display: "flex", alignItems: "baseline", gap: "8px" }}><span style={{ fontSize: "28px", fontWeight: "600", letterSpacing: "-0.03em", color: "#047857" }}>+$87</span><span style={{ fontSize: "12px", color: "#737373" }}>landed</span></div>
<div style={{ marginTop: "8px", fontSize: "12px", lineHeight: "1.5", color: "#525252" }}>FeedPing claimed your Clipo seat and confirmed it works.</div>
</div>

<div className="hv-hide-small float-b" style={{ position: "absolute", right: "18px", bottom: "0", display: "flex", alignItems: "center", gap: "10px", background: "#0a0a0a", color: "#ffffff", borderRadius: "14px", padding: "12px 14px", boxShadow: "0 20px 40px -20px rgba(10,10,10,0.5)" }}>
<span style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#047857", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.6" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg></span>
<span style={{ fontSize: "13px", lineHeight: "1.35" }}><b style={{ fontWeight: "600" }}>2 seats verified</b><br /><span style={{ color: "#a3a3a3" }}>Live for every founder</span></span>
</div>
</div>
</>
  );
}

export function HowItWorks() {
  return (
<>
{/* ───────── How it works ───────── */}
<section id="how" className="lp-gate" ref={useInView()} style={{ padding: "112px 0", background: "#f6f5f3" }}>
<div className="wrap">
<div style={{ maxWidth: "640px" }}>
<div className="mono" style={{ fontSize: "13px", color: "#737373" }}>How it works</div>
<h2 className="h2" style={{ margin: "14px 0 0", fontWeight: "600" }}>Offer a seat. Get verified. Claim anything.</h2>
<p className="hide-xs" style={{ margin: "16px 0 0", fontSize: "18px", lineHeight: "1.6", color: "#525252" }}>Three steps, and the first tool can be yours the same day.</p>
</div>

<div className="g3" style={{ marginTop: "56px" }}>

{/* Step 1: Offer seats */}
<article style={{ background: "#ffffff", borderRadius: "26px", padding: "26px 22px 22px", display: "flex", flexDirection: "column", boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}>
<div className="mono" style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", letterSpacing: "0.12em", color: "#404040" }}><span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#f59e0b" }}></span>SEATS</div>
<h3 style={{ margin: "18px 0 0", fontSize: "26px", lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "600" }}>Offer seats of your product</h3>
<p style={{ margin: "10px 0 0", fontSize: "15.5px", lineHeight: "1.6", color: "#525252" }}>A coupon code or invite link for your paid plan, 1 to 12 months. Each code is one seat.</p>
<div className="scene" style={{ marginTop: "22px" }}>
<div className="scene-bg bg-a" aria-hidden="true"></div>
<div aria-hidden="true" style={{ position: "relative" }}>
<div style={{ display: "flex", gap: "8px", alignItems: "center", height: "46px", background: "#ffffff", borderRadius: "999px", padding: "0 8px 0 16px", boxShadow: "0 6px 18px -10px rgba(0,0,0,0.25)" }}>
<span className="mono type s1-type" style={{ fontSize: "13px", color: "#0a0a0a", width: "14ch" }}>LAUNCH-3M-7KQ2</span>
<span style={{ flex: "1" }}></span>
<span className="s1-btn" style={{ height: "32px", padding: "0 14px", borderRadius: "999px", background: "#0a0a0a", color: "#ffffff", fontSize: "13px", fontWeight: "500", display: "flex", alignItems: "center" }}>+ Add</span>
</div>
<div style={{ marginTop: "10px", background: "#ffffff", borderRadius: "18px", padding: "8px", boxShadow: "0 10px 30px -14px rgba(0,0,0,0.25)" }}>
<div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "12px", background: "#f5f5f5" }}>
<span className="mono" style={{ fontSize: "12px", color: "#737373" }}>••••P9XD</span><span style={{ flex: "1", fontSize: "13px" }}>Pro · 3 months</span><span style={{ fontSize: "13px", fontWeight: "600" }}>$87</span>
</div>
<div className="s1-row" style={{ overflow: "hidden" }}>
<div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "12px", background: "#f5f5f5" }}>
<span className="mono" style={{ fontSize: "12px", color: "#737373" }}>••••7KQ2</span><span style={{ flex: "1", fontSize: "13px" }}>Pro · 3 months</span><span style={{ fontSize: "13px", fontWeight: "600" }}>$87</span>
</div>
</div>
<div style={{ position: "relative", height: "34px", marginTop: "4px", fontSize: "13px" }}>
<span className="s1-old" style={{ position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px", color: "#525252", opacity: "0" }}>1 seat <b style={{ color: "#0a0a0a" }}>You can earn $87</b></span>
<span className="s1-new" style={{ position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px", color: "#525252" }}>2 seats <b style={{ color: "#0a0a0a" }}>You can earn $174</b></span>
</div>
</div>
<div className="cursor s1-cursor" style={{ right: "30px", top: "22px" }}><svg width="18" height="18" viewBox="0 0 24 24" fill="#0a0a0a" stroke="#ffffff" strokeWidth="1.5"><path d="M4 2l16 9-7 2-3 7z"></path></svg><span className="you">You</span></div>
</div>
</div>
</article>

{/* Step 2: Verified by hand */}
<article style={{ background: "#ffffff", borderRadius: "26px", padding: "26px 22px 22px", display: "flex", flexDirection: "column", boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}>
<div className="mono" style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", letterSpacing: "0.12em", color: "#404040" }}><span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#10b981" }}></span>REVIEW</div>
<h3 style={{ margin: "18px 0 0", fontSize: "26px", lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "600" }}>We verify every code by hand</h3>
<p style={{ margin: "10px 0 0", fontSize: "15.5px", lineHeight: "1.6", color: "#525252" }}>We test every code at your checkout like a customer would: apply it, check the plan, and stop before paying. No Stripe or billing access needed. Usually live within 4 hours.</p>
<div className="scene" style={{ marginTop: "22px" }}>
<div className="scene-bg bg-b" aria-hidden="true"></div>
<div aria-hidden="true" style={{ position: "relative" }}>
<div style={{ display: "flex", alignItems: "center", gap: "10px", height: "46px", background: "#ffffff", borderRadius: "999px", padding: "0 10px 0 16px", boxShadow: "0 6px 18px -10px rgba(0,0,0,0.25)" }}>
<span className="mono" style={{ fontSize: "12px", color: "#737373" }}>••••7KQ2</span><span style={{ flex: "1", fontSize: "13px" }}>Pro · 3 months</span>
<span style={{ position: "relative", width: "74px", height: "24px" }}>
<span className="s2-review" style={{ position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "999px", background: "#fffbeb", color: "#92400e", fontSize: "11px", fontWeight: "600", opacity: "0" }}>In review</span>
<span className="s2-live" style={{ position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "999px", background: "#ecfdf5", color: "#047857", fontSize: "11px", fontWeight: "600" }}>Live</span>
</span>
</div>
<div style={{ marginTop: "10px", background: "#ffffff", borderRadius: "18px", padding: "8px", display: "flex", flexDirection: "column", gap: "6px", boxShadow: "0 10px 30px -14px rgba(0,0,0,0.25)" }}>
<div className="chk" style={{ background: "#f5f5f5" }}><span className="ico"><span className="spin s2-sp1"></span><span className="tick s2-ck1"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5"><path d="M20 6 9 17l-5-5"></path></svg></span></span><span className="s2-tx1">Code works at checkout</span></div>
<div className="chk" style={{ background: "#f5f5f5" }}><span className="ico"><span className="spin s2-sp2"></span><span className="tick s2-ck2"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5"><path d="M20 6 9 17l-5-5"></path></svg></span></span><span className="s2-tx2">Gives Pro for 3 months</span></div>
<div className="chk" style={{ background: "#f5f5f5" }}><span className="ico"><span className="spin s2-sp3"></span><span className="tick s2-ck3"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5"><path d="M20 6 9 17l-5-5"></path></svg></span></span><span className="s2-tx3">Stopped before paying</span></div>
</div>
<div className="toast s2-toast" style={{ right: "10px", bottom: "-8px" }}><span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }}></span>Live for every founder</div>
</div>
</div>
</article>

{/* Step 3: Claim with credits */}
<article style={{ background: "#ffffff", borderRadius: "26px", padding: "26px 22px 22px", display: "flex", flexDirection: "column", boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}>
<div className="mono" style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", letterSpacing: "0.12em", color: "#404040" }}><span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#8b5cf6" }}></span>CREDITS</div>
<h3 style={{ margin: "18px 0 0", fontSize: "26px", lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "600" }}>Claim any tool with credits</h3>
<p style={{ margin: "10px 0 0", fontSize: "15.5px", lineHeight: "1.6", color: "#525252" }}>Start before anyone claims yours. Once a seat is approved, you get a $200 credit line.</p>
<div className="scene" style={{ marginTop: "22px" }}>
<div className="scene-bg bg-c" aria-hidden="true"></div>
<div aria-hidden="true" style={{ position: "relative" }}>
<div style={{ background: "#ffffff", borderRadius: "18px", padding: "12px 14px", boxShadow: "0 10px 30px -14px rgba(0,0,0,0.25)" }}>
<div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
<span style={{ width: "30px", height: "30px", borderRadius: "9px", background: "#0a0a0a", color: "#ffffff", fontSize: "12px", fontWeight: "600", display: "flex", alignItems: "center", justifyContent: "center" }}>C</span>
<span style={{ flex: "1", minWidth: "0" }}><b style={{ fontSize: "13px", fontWeight: "600" }}>CiteCheck</b><br /><span style={{ fontSize: "12px", color: "#737373" }}>Growth · 2 months</span></span>
<span className="s3-btn" style={{ height: "30px", padding: "0 12px", borderRadius: "999px", background: "#0a0a0a", color: "#ffffff", fontSize: "12px", fontWeight: "500", display: "flex", alignItems: "center" }}>Claim now</span>
</div>
<div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px solid #f0f0f0", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "13px" }}>
<span style={{ color: "#737373" }}>Your balance</span>
<span style={{ position: "relative", width: "70px", height: "20px", textAlign: "right" }}>
<span className="mono s3-old" style={{ position: "absolute", right: "0", top: "0", opacity: "0" }}>$0</span>
<span className="mono s3-new" style={{ position: "absolute", right: "0", top: "0", fontWeight: "600" }}>−$78</span>
</span>
</div>
</div>
<div className="s3-panel" style={{ marginTop: "10px", background: "#ffffff", borderRadius: "18px", padding: "12px 14px", boxShadow: "0 10px 30px -14px rgba(0,0,0,0.25)" }}>
<div style={{ fontSize: "11px", color: "#737373" }}>Your code</div>
<div style={{ marginTop: "6px", height: "34px", display: "flex", alignItems: "center", padding: "0 10px", borderRadius: "10px", background: "#f5f5f5" }}><span className="mono type s3-type" style={{ fontSize: "13px", width: "12ch" }}>CITE-2M-QX41</span></div>
</div>
<div className="toast s3-toast" style={{ left: "10px", bottom: "-8px" }}><span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#8b5cf6" }}></span>48 hours to check it works</div>
<div className="cursor s3-cursor" style={{ right: "34px", top: "24px" }}><svg width="18" height="18" viewBox="0 0 24 24" fill="#0a0a0a" stroke="#ffffff" strokeWidth="1.5"><path d="M4 2l16 9-7 2-3 7z"></path></svg><span className="you">You</span></div>
</div>
</div>
</article>

</div>
</div>
</section>
</>
  );
}

// Step start times (seconds) inside the 16s demo loop.
const STEP_AT = [0, 3.45, 8.1, 12.05];

export function SeeInAction() {
  const ref = useInView();
  const listRef = useRef(null);
  // The open step's description changes height as the demo loops. Reserve room for the
  // longest one so the list never grows or shrinks (on phones that moved the whole page).
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let lastW = -1;
    const fit = () => {
      const w = list.clientWidth;
      if (w === lastW) return;
      lastW = w;
      const items = [...list.children];
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      let base = gap * (items.length - 1);
      let maxD = 0;
      items.forEach((it) => {
        const s = getComputedStyle(it);
        base += it.querySelector(".t").offsetHeight + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
        const d = it.querySelector(".d");
        d.style.setProperty("--dh", "none");
        const dh = d.scrollHeight;
        // Open/close to the exact height, so one step closing and the next opening add up to a steady total.
        d.style.setProperty("--dh", dh + "px");
        maxD = Math.max(maxD, dh);
      });
      // A fixed height (not min-height): whatever the descriptions do inside, the list's
      // footprint never changes, so sections below never move.
      list.style.height = Math.ceil(base + maxD + 8) + "px";
    };
    fit();
    const ro = "ResizeObserver" in window ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(list); else window.addEventListener("resize", fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastW = -1; fit(); });
    return () => { if (ro) ro.disconnect(); else window.removeEventListener("resize", fit); };
  }, []);
  const jump = (i) => {
    const el = ref.current;
    if (!el || !el.getAnimations) return;
    el.classList.add("inview");
    el.getAnimations({ subtree: true }).forEach((a) => {
      if (a.animationName && a.animationName.indexOf("ia-") === 0) a.currentTime = STEP_AT[i] * 1000;
    });
  };
  return (
<>
{/* ───────── See in action ───────── */}
<section id="action" className="lp-gate" ref={ref} style={{ padding: "112px 0", background: "#ffffff" }}>
<div className="wrap">
<div style={{ maxWidth: "640px" }}>
<div className="mono" style={{ fontSize: "13px", color: "#737373" }}>See in action</div>
<h2 className="h2" style={{ margin: "14px 0 0", fontWeight: "600" }}>From Claim to code in seconds.</h2>
<p className="hide-xs" style={{ margin: "16px 0 0", fontSize: "18px", lineHeight: "1.6", color: "#525252" }}>Pick a tool, confirm, and your code is on screen with the steps to use it.</p>
</div>

<div className="ia" style={{ marginTop: "52px" }}>
<div className="ia-list" ref={listRef}>
<button type="button" className="ia-item ia-1" onClick={() => jump(0)}><span className="t"><i>1</i><span>Pick a tool</span></span><span className="d" style={{ display: "block" }}>Browse verified seats picked for your startup and hit Claim now.</span></button>
<button type="button" className="ia-item ia-2" onClick={() => jump(1)}><span className="t"><i>2</i><span>Confirm the claim</span></span><span className="d" style={{ display: "block" }}>See exactly what it costs and what your balance will be. Nothing moves until you confirm.</span></button>
<button type="button" className="ia-item ia-3" onClick={() => jump(2)}><span className="t"><i>3</i><span>Get your code</span></span><span className="d" style={{ display: "block" }}>The code is revealed only to you, with the steps to redeem it on the founder's site.</span></button>
<button type="button" className="ia-item ia-4" onClick={() => jump(3)}><span className="t"><i>4</i><span>Confirm it works</span></span><span className="d" style={{ display: "block" }}>Check the plan is active and tap It works. Not working? Report it within 48 hours and your credits come back.</span></button>
</div>

<div className="ia-stage">
<div className="scene-bg bg-d" aria-hidden="true"></div>
<div className="ia-win" aria-hidden="true">
<div className="ia-bar"><b></b><b></b><b></b>
<span className="ia-url mono"><span className="ia-explore">solosaas.co/explore</span><span className="ia-claim">solosaas.co/claims/482</span></span>
</div>

{/* Explore */}
<div className="ia-layer ia-explore">
<div style={{ position: "absolute", left: "18px", right: "18px", top: "16px", display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
<div><div style={{ fontSize: "20px", fontWeight: "600", letterSpacing: "-0.02em" }}>Picked for you</div><div style={{ marginTop: "2px", fontSize: "12px", color: "#737373" }}>Best fits for Clipo first</div></div>
<span className="mono" style={{ padding: "5px 10px", border: "1px solid #e5e5e5", borderRadius: "8px", fontSize: "11px" }}>$0 credits</span>
</div>
<div className="ia-card" style={{ left: "18px" }}>
<div style={{ display: "flex", alignItems: "center", gap: "10px" }}><span className="ia-logo" style={{ background: "#0a0a0a" }}>C</span><span><b style={{ fontWeight: "600" }}>CiteCheck</b><br /><span style={{ fontSize: "11px", color: "#737373" }}>citecheck.co</span></span></div>
<div style={{ marginTop: "12px", background: "#fff", border: "1px solid #ececec", borderRadius: "10px", padding: "10px" }}><div style={{ fontSize: "10px", color: "#737373" }}>You get</div><b style={{ fontWeight: "600", fontSize: "12px" }}>Growth plan · 2 months</b><div style={{ marginTop: "4px", fontSize: "11px", color: "#525252" }}>50 prompts daily · weekly report</div></div>
<div style={{ position: "absolute", left: "14px", bottom: "20px", fontSize: "12px" }}><b>$78</b> <span style={{ color: "#737373" }}>credits</span></div>
<span className="ia-btn ia-claimbtn" style={{ right: "14px", bottom: "14px", width: "84px", height: "30px" }}>Claim now</span>
</div>
<div className="ia-card" style={{ left: "246px" }}>
<div style={{ display: "flex", alignItems: "center", gap: "10px" }}><span className="ia-logo" style={{ background: "#7c3aed" }}>P</span><span><b style={{ fontWeight: "600" }}>Pulseboard</b><br /><span style={{ fontSize: "11px", color: "#737373" }}>pulseboard.app</span></span></div>
<div style={{ marginTop: "12px", background: "#fff", border: "1px solid #ececec", borderRadius: "10px", padding: "10px" }}><div style={{ fontSize: "10px", color: "#737373" }}>You get</div><b style={{ fontWeight: "600", fontSize: "12px" }}>Pro plan · 1 month</b><div style={{ marginTop: "4px", fontSize: "11px", color: "#525252" }}>Funnels · cookie-free tracking</div></div>
<div style={{ position: "absolute", left: "14px", bottom: "20px", fontSize: "12px" }}><b>$22</b> <span style={{ color: "#737373" }}>credits</span></div>
<span className="ia-btn" style={{ right: "14px", bottom: "14px", width: "84px", height: "30px" }}>Claim now</span>
</div>
<div style={{ position: "absolute", left: "18px", right: "18px", top: "292px", display: "flex", gap: "12px" }}>
<span style={{ flex: "1", height: "80px", borderRadius: "14px", background: "#fafafa", border: "1px solid #f0f0f0" }}></span><span style={{ flex: "1", height: "80px", borderRadius: "14px", background: "#fafafa", border: "1px solid #f0f0f0" }}></span>
</div>
<div className="ia-dim"></div>
<div className="ia-dialog">
<div style={{ display: "flex", alignItems: "center", gap: "10px" }}><span className="ia-logo" style={{ background: "#0a0a0a" }}>C</span><span><b style={{ fontWeight: "600", fontSize: "15px" }}>Claim CiteCheck?</b><br /><span style={{ fontSize: "12px", color: "#737373" }}>Growth plan · 2 months</span></span></div>
<div style={{ marginTop: "12px" }}>
<div className="ia-row"><span style={{ color: "#737373" }}>Cost</span><b className="mono" style={{ fontWeight: "500" }}>78 credits</b></div>
<div className="ia-row"><span style={{ color: "#737373" }}>Your balance</span><span className="mono">$0 → <b style={{ fontWeight: "600" }}>−$78</b></span></div>
</div>
<div style={{ marginTop: "10px", fontSize: "11px", lineHeight: "1.5", color: "#737373", maxWidth: "170px" }}>You get the code right away. 48 hours to report a problem.</div>
<span style={{ position: "absolute", left: "196px", bottom: "18px", height: "38px", display: "flex", alignItems: "center", fontSize: "12px", color: "#525252" }}>Cancel</span>
<span className="ia-btn ia-confirm" style={{ right: "18px", bottom: "18px", width: "130px", height: "38px" }}>
<span className="ia-cf-a" style={{ position: "absolute" }}>Confirm claim</span>
<span className="ia-cf-b" style={{ position: "absolute", display: "flex", alignItems: "center", gap: "8px" }}><span className="ia-spin"></span>Claiming</span>
</span>
</div>
</div>

{/* Claim page: the code is revealed */}
<div className="ia-layer ia-claim">
<div style={{ position: "absolute", left: "20px", right: "20px", top: "16px", display: "flex", alignItems: "center", gap: "10px" }}>
<span className="ia-logo" style={{ background: "#0a0a0a" }}>C</span>
<span style={{ flex: "1" }}><b style={{ fontWeight: "600", fontSize: "15px" }}>CiteCheck</b><br /><span style={{ fontSize: "12px", color: "#737373" }}>Growth plan · 2 months</span></span>
<span style={{ padding: "4px 10px", borderRadius: "999px", background: "#ecfdf5", color: "#047857", fontSize: "11px", fontWeight: "600" }}>Claimed</span>
</div>
<div style={{ position: "absolute", left: "20px", right: "20px", top: "68px", height: "60px", boxSizing: "border-box", borderRadius: "12px", background: "#f5f5f5", border: "1px dashed #d4d4d4" }}>
<div style={{ position: "absolute", left: "14px", top: "8px", fontSize: "10px", color: "#737373" }}>Your code</div>
<div style={{ position: "absolute", left: "14px", top: "26px", fontSize: "16px", fontWeight: "600" }} className="mono"><span className="ia-code">CITE-2M-QX41</span></div>
<span className="ia-btn" style={{ right: "10px", top: "11px", width: "74px", height: "36px", background: "#fff", color: "#0a0a0a", border: "1px solid #e5e5e5", boxSizing: "border-box" }}>
<span className="ia-copy-a" style={{ position: "absolute" }}>Copy</span><span className="ia-copy-b" style={{ position: "absolute", color: "#047857" }}>Copied ✓</span>
</span>
</div>
<div style={{ position: "absolute", left: "20px", right: "20px", top: "146px" }}>
<div style={{ fontSize: "12px", fontWeight: "600" }}>How to use it</div>
<div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "10px", fontSize: "12.5px", color: "#404040" }}>
<div className="ia-step"><i>1</i><span>Go to <u>citecheck.co/redeem</u> ↗</span></div>
<div className="ia-step"><i>2</i><span>Sign in and paste the code at checkout</span></div>
<div className="ia-step"><i>3</i><span>Check Growth is active, then tap It works</span></div>
</div>
</div>
<span className="ia-btn ia-works" style={{ left: "20px", top: "294px", width: "200px", height: "40px" }}>
<span className="ia-wk-a" style={{ position: "absolute" }}>It works</span><span className="ia-wk-b" style={{ position: "absolute" }}>Confirmed ✓</span>
</span>
<span style={{ position: "absolute", left: "236px", top: "294px", height: "40px", display: "flex", alignItems: "center", fontSize: "12px", color: "#525252" }}>Report a problem</span>
<div style={{ position: "absolute", left: "20px", right: "20px", top: "346px", display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: "#737373" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>47:59 left to check it works</div>
<div className="toast ia-toast1" style={{ left: "50%", top: "366px", whiteSpace: "nowrap" }}><span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }}></span>Code copied</div>
<div className="toast ia-toast2" style={{ left: "50%", top: "366px", whiteSpace: "nowrap" }}><span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }}></span>Thanks! CiteCheck gets its credits</div>
</div>

<div className="ia-cur"><svg width="18" height="18" viewBox="0 0 24 24" fill="#0a0a0a" stroke="#ffffff" strokeWidth="1.5"><path d="M4 2l16 9-7 2-3 7z"></path></svg><span className="you">You</span></div>
</div>
</div>
</div>
</div>
</section>
</>
  );
}

export function CreditsSection() {
  return (
<>
{/* ───────── Credits ───────── */}
<section id="credits" ref={useInView()} style={{ padding: "112px 0", background: "#fdfbf8", borderTop: "1px solid #f3e9dc", borderBottom: "1px solid #f3e9dc" }}>
<div className="wrap">
<div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "24px" }}>
<div style={{ maxWidth: "600px" }}>
<div className="mono" style={{ fontSize: "13px", color: "#737373" }}>How credits work</div>
<h2 className="h2" style={{ margin: "14px 0 0", fontWeight: "600" }}>Value moves in a circle.</h2>
<p style={{ margin: "16px 0 0", fontSize: "18px", lineHeight: "1.6", color: "#525252" }}>Credits only move between founders, so every wallet together always adds up to $0. Credits buy tools here and can't be cashed out.</p>
</div>
<div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 18px", borderRadius: "16px", background: "#0a0a0a", color: "#ffffff" }}>
<span style={{ fontSize: "13px", color: "#a3a3a3" }}>All wallets together</span><span style={{ fontSize: "28px", fontWeight: "600", letterSpacing: "-0.02em" }}>$0</span>
</div>
</div>

<div className="g4" style={{ marginTop: "48px" }}>
<div style={{ background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "18px", padding: "20px" }}>
<div style={{ fontSize: "15px", fontWeight: "600" }}>Clipo</div><div style={{ fontSize: "12px", color: "#737373" }}>Demo video</div>
<div style={{ marginTop: "18px", fontSize: "12px", color: "#737373" }}>Credits</div>
<div style={{ display: "flex", alignItems: "center", gap: "8px" }}><span className="count-pop" style={{ fontSize: "32px", fontWeight: "600", letterSpacing: "-0.03em", color: "#047857" }}>+$<span className="count" style={{ "--to": "9" }} aria-hidden="true"></span><span className="sr-only">9</span></span><span style={{ padding: "2px 8px", borderRadius: "999px", background: "#047857", color: "#ffffff", fontSize: "12px", fontWeight: "600" }}>+$87</span></div>
<div style={{ marginTop: "6px", fontSize: "12px", color: "#525252" }}>FeedPing claimed a seat</div>
</div>
<div style={{ background: "#ffffff", border: "1px solid #ececec", borderRadius: "18px", padding: "20px" }}>
<div style={{ fontSize: "15px", fontWeight: "600" }}>CiteCheck</div><div style={{ fontSize: "12px", color: "#737373" }}>AI search</div>
<div style={{ marginTop: "18px", fontSize: "12px", color: "#737373" }}>Credits</div>
<div style={{ fontSize: "32px", fontWeight: "600", letterSpacing: "-0.03em", color: "#047857" }}><span className="count-pop" style={{ display: "inline-block" }}>+$<span className="count" style={{ "--to": "78" }} aria-hidden="true"></span><span className="sr-only">78</span></span></div>
<div style={{ marginTop: "6px", fontSize: "12px", color: "#525252" }}>Clipo claimed a seat</div>
</div>
<div style={{ background: "#ffffff", border: "1px solid #0a0a0a", borderRadius: "18px", padding: "20px" }}>
<div style={{ fontSize: "15px", fontWeight: "600" }}>FeedPing</div><div style={{ fontSize: "12px", color: "#737373" }}>Feedback</div>
<div style={{ marginTop: "18px", fontSize: "12px", color: "#737373" }}>Credits</div>
<div style={{ display: "flex", alignItems: "center", gap: "8px" }}><span style={{ fontSize: "32px", fontWeight: "600", letterSpacing: "-0.03em" }}>−$87</span><span style={{ padding: "2px 8px", borderRadius: "999px", background: "#0a0a0a", color: "#ffffff", fontSize: "12px", fontWeight: "600" }}>−$87</span></div>
<div style={{ marginTop: "6px", fontSize: "12px", color: "#525252" }}>Claimed a tool before earning</div>
</div>
<div style={{ background: "#ffffff", border: "1px solid #ececec", borderRadius: "18px", padding: "20px" }}>
<div style={{ fontSize: "15px", fontWeight: "600" }}>SupaStack</div><div style={{ fontSize: "12px", color: "#737373" }}>Database</div>
<div style={{ marginTop: "18px", fontSize: "12px", color: "#737373" }}>Credits</div>
<div style={{ fontSize: "32px", fontWeight: "600", letterSpacing: "-0.03em" }}>$0</div>
<div style={{ marginTop: "6px", fontSize: "12px", color: "#525252" }}>Seats live, waiting for a claim</div>
</div>
</div>

<div style={{ marginTop: "20px", background: "#ffffff", border: "1px solid #ececec", borderRadius: "18px", padding: "20px 24px" }}>
<div style={{ position: "relative", height: "8px", borderRadius: "999px", background: "linear-gradient(90deg, #d4d4d4, #f5f5f5 40%, #6ee7b7)" }}>
<span aria-hidden="true" style={{ position: "absolute", left: "40%", top: "-4px", width: "2px", height: "16px", background: "#a3a3a3" }}></span>
</div>
<div style={{ marginTop: "12px", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", fontSize: "13px" }}>
<span><b className="mono">−$200</b><br /><span style={{ color: "#737373" }}>Your credit line</span></span>
<span style={{ textAlign: "center" }}><b className="mono">$0</b><br /><span style={{ color: "#737373" }}>Everyone starts here</span></span>
<span style={{ textAlign: "right" }}><b className="mono">+$300</b><br /><span style={{ color: "#737373" }}>Seats pause, so you spend</span></span>
</div>
</div>
</div>
</section>
</>
  );
}

export function TrustSection() {
  return (
<>
{/* ───────── Trust ───────── */}
<section id="trust" className="lp-gate" ref={useInView()} style={{ padding: "112px 0", background: "#0a0a0a", color: "#ffffff" }}>
<div className="wrap">
<div style={{ maxWidth: "640px" }}>
<div className="mono" style={{ fontSize: "13px", color: "#a3a3a3" }}>Trust and safety</div>
<h2 className="h2" style={{ margin: "14px 0 0", fontWeight: "600" }}>Built so nobody gets burned.</h2>
<p style={{ margin: "16px 0 0", fontSize: "18px", lineHeight: "1.6", color: "#a3a3a3" }}>Every rule below is enforced by the product.</p>
</div>
<div className="g4 tgrid" style={{ marginTop: "52px" }}>

<article className="tcard">
<div className="tviz" style={{ "--glow": "rgba(16,185,129,0.22)" }} aria-hidden="true">
<div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", maxWidth: "236px" }}>
<div className="tv-pill tv-ok"><span className="mono" style={{ fontSize: "12px" }}>maya<span className="tv-dom">@feedping.co</span></span><span className="tv-chip tv-okchip"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6 9 17l-5-5"></path></svg>Match</span></div>
<div className="tv-pill tv-bad"><span className="mono" style={{ fontSize: "12px" }}>maya@gmail.com</span><span className="tv-chip tv-badchip"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6 6 18M6 6l12 12"></path></svg>Turned away</span></div>
<div className="mono" style={{ fontSize: "10.5px", color: "#737373", textAlign: "center" }}>site: feedping.co</div>
</div>
</div>
<div style={{ padding: "22px" }}>
<div style={{ fontSize: "16px", fontWeight: "600" }}>Work email, verified</div>
<p style={{ margin: "8px 0 0", fontSize: "14px", lineHeight: "1.6", color: "#a3a3a3" }}>Founders sign up with an email at their product's own domain. Dummy and parked sites are turned away.</p>
</div>
</article>

<article className="tcard">
<div className="tviz" style={{ "--glow": "rgba(245,158,11,0.2)" }} aria-hidden="true">
<div className="tv-code">
<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}><span className="mono" style={{ fontSize: "13px", color: "#e5e5e5" }}>••••7KQ2</span><span style={{ fontSize: "11px", color: "#a3a3a3" }}>Pro · 3 mo</span></div>
<div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "6px" }}><span className="tv-line" style={{ width: "82%" }}></span><span className="tv-line" style={{ width: "58%" }}></span></div>
<span className="tv-scan"></span>
<span className="tv-stamp mono">VERIFIED</span>
</div>
</div>
<div style={{ padding: "22px" }}>
<div style={{ fontSize: "16px", fontWeight: "600" }}>Codes checked by hand</div>
<p style={{ margin: "8px 0 0", fontSize: "14px", lineHeight: "1.6", color: "#a3a3a3" }}>Every code is tested at the founder's checkout before anyone can claim it. We stop before paying, so it's never used.</p>
</div>
</article>

<article className="tcard">
<div className="tviz" style={{ "--glow": "rgba(56,189,248,0.2)" }} aria-hidden="true">
<div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
<div style={{ position: "relative", width: "92px", height: "92px" }}>
<svg width="92" height="92" viewBox="0 0 92 92" style={{ transform: "rotate(-90deg)" }}><circle cx="46" cy="46" r="38" fill="none" stroke="#262626" strokeWidth="6"></circle><circle className="tv-ring" cx="46" cy="46" r="38" fill="none" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" strokeDasharray="238.8"></circle></svg>
<div style={{ position: "absolute", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}><span className="mono" style={{ fontSize: "17px", fontWeight: "500" }}>48h</span><span style={{ fontSize: "10px", color: "#a3a3a3" }}>to report</span></div>
</div>
<div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
<span className="tv-tag">Reported</span>
<span className="tv-tag">24h to fix</span>
<span className="tv-tag tv-refund">Credits back</span>
</div>
</div>
</div>
<div style={{ padding: "22px" }}>
<div style={{ fontSize: "16px", fontWeight: "600" }}>48 hours to report</div>
<p style={{ margin: "8px 0 0", fontSize: "14px", lineHeight: "1.6", color: "#a3a3a3" }}>A broken code? Report it. The founder has 24 hours to fix it, or your credits come back automatically. Seat stops working later? You get the unused months back.</p>
</div>
</article>

<article className="tcard">
<div className="tviz" style={{ "--glow": "rgba(139,92,246,0.24)" }} aria-hidden="true">
<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
<span className="tv-plain mono">SUPA-3M-8HZ2</span>
<span className="tv-lock"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path className="tv-shackle" d="M8 11V8a4 4 0 0 1 8 0v3"></path></svg></span>
<span className="tv-cipher mono"><span>7f3a·c91e·b04d</span><span>e2b8·05fa·9c71</span><span>a90c·7d3e·41bf</span></span>
<span className="mono" style={{ fontSize: "10.5px", color: "#737373" }}>AES-256-GCM</span>
</div>
</div>
<div style={{ padding: "22px" }}>
<div style={{ fontSize: "16px", fontWeight: "600" }}>Encrypted codes</div>
<p style={{ margin: "8px 0 0", fontSize: "14px", lineHeight: "1.6", color: "#a3a3a3" }}>Codes are stored with AES-256 and shown only to the founder who claims them.</p>
</div>
</article>

</div>
</div>
</section>
</>
  );
}

export function ProductPreview() {
  return (
<>
{/* ───────── Product preview ───────── */}
<section className="hide-xs" style={{ padding: "112px 0" }}>
<div className="wrap">
<div style={{ textAlign: "center", maxWidth: "640px", margin: "0 auto" }}>
<div className="mono" style={{ fontSize: "13px", color: "#737373" }}>Inside SoloSaaS</div>
<h2 className="h2" style={{ margin: "14px 0 0", fontWeight: "600" }}>Everything in one place.</h2>
<p style={{ margin: "16px 0 0", fontSize: "18px", lineHeight: "1.6", color: "#525252" }}>Explore tools, manage your seats, follow claims and watch your credits, all from one dashboard.</p>
</div>

<div style={{ marginTop: "52px", border: "1px solid #e5e5e5", borderRadius: "22px", overflow: "hidden", boxShadow: "0 40px 80px -40px rgba(10,10,10,0.3)" }}>
<div style={{ height: "44px", background: "#f5f5f5", borderBottom: "1px solid #e5e5e5", display: "flex", alignItems: "center", gap: "8px", padding: "0 16px" }}>
<span style={{ width: "11px", height: "11px", borderRadius: "50%", background: "#d4d4d4" }}></span><span style={{ width: "11px", height: "11px", borderRadius: "50%", background: "#d4d4d4" }}></span><span style={{ width: "11px", height: "11px", borderRadius: "50%", background: "#d4d4d4" }}></span>
<span className="mono" style={{ marginLeft: "16px", fontSize: "12px", color: "#737373", background: "#ffffff", border: "1px solid #e5e5e5", borderRadius: "8px", padding: "4px 12px" }}>solosaas.co/explore</span>
</div>
<div style={{ background: "#ffffff", padding: "22px 26px 28px" }}>
<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingBottom: "18px", borderBottom: "1px solid #f0f0f0" }}>
<span style={{ fontWeight: "600" }}>SoloSaaS</span>
<div style={{ display: "flex", flexWrap: "wrap", gap: "6px", fontSize: "13px" }}>
<span style={{ padding: "7px 11px", borderRadius: "8px", background: "#f5f5f5" }}>Explore</span><span style={{ padding: "7px 11px" }}>Your seats</span><span style={{ padding: "7px 11px" }}>Claims</span>
<span style={{ padding: "6px 11px", border: "1px solid #e5e5e5", borderRadius: "8px" }} className="mono">$9 credits</span>
</div>
</div>
<div style={{ marginTop: "22px", fontSize: "26px", fontWeight: "600", letterSpacing: "-0.02em" }}>Picked for you</div>
<div style={{ fontSize: "14px", color: "#737373" }}>Tools picked for Clipo, best fits first.</div>
<div className="g3" style={{ marginTop: "18px" }}>
<div style={{ background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "16px", padding: "18px" }}>
<div style={{ fontWeight: "600" }}>SupaStack</div><div style={{ fontSize: "12px", color: "#737373" }}>supastack.io</div>
<div style={{ marginTop: "12px", background: "#ffffff", border: "1px solid #ececec", borderRadius: "12px", padding: "12px", fontSize: "13px" }}><div style={{ fontSize: "11px", color: "#737373" }}>You get</div><b>Pro plan · 3 months</b><div style={{ marginTop: "6px", color: "#525252" }}>8 GB database · daily backups</div></div>
<div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}><span><b>$75</b> credits</span><span style={{ padding: "7px 12px", borderRadius: "8px", background: "#0a0a0a", color: "#ffffff" }}>Claim now</span></div>
</div>
<div style={{ background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "16px", padding: "18px" }}>
<div style={{ fontWeight: "600" }}>Pulseboard</div><div style={{ fontSize: "12px", color: "#737373" }}>pulseboard.app</div>
<div style={{ marginTop: "12px", background: "#ffffff", border: "1px solid #ececec", borderRadius: "12px", padding: "12px", fontSize: "13px" }}><div style={{ fontSize: "11px", color: "#737373" }}>You get</div><b>Pro plan · 1 month</b><div style={{ marginTop: "6px", color: "#525252" }}>Funnels · cookie-free tracking</div></div>
<div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}><span><b>$22</b> credits</span><span style={{ padding: "7px 12px", borderRadius: "8px", background: "#0a0a0a", color: "#ffffff" }}>Claim now</span></div>
</div>
<div style={{ background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "16px", padding: "18px" }}>
<div style={{ fontWeight: "600" }}>FeedPing</div><div style={{ fontSize: "12px", color: "#737373" }}>feedping.co</div>
<div style={{ marginTop: "12px", position: "relative", background: "#ffffff", border: "1px solid #ececec", borderRadius: "12px", padding: "12px", overflow: "hidden" }}>
<div style={{ fontSize: "11px", color: "#737373" }}>You get</div>
<span className="lp-blur" style={{ marginTop: "6px", height: "14px", width: "70%" }}></span><span className="lp-blur" style={{ marginTop: "8px", height: "10px", width: "85%" }}></span>
<span style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", padding: "4px 10px", borderRadius: "999px", background: "#0a0a0a", color: "#ffffff", fontSize: "11px", whiteSpace: "nowrap" }}>Unlock to see seats</span>
</div>
<div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}><span style={{ color: "#737373" }}>Offer a seat to see it</span><span style={{ padding: "7px 12px", borderRadius: "8px", background: "#0a0a0a", color: "#ffffff" }}>Unlock</span></div>
</div>
</div>
<div className="g3" style={{ marginTop: "20px" }}>
<div style={{ background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "16px", padding: "18px" }}>
<div style={{ fontWeight: "600" }}>Mailcraft</div><div style={{ fontSize: "12px", color: "#737373" }}>mailcraft.io</div>
<div style={{ marginTop: "12px", background: "#ffffff", border: "1px solid #ececec", borderRadius: "12px", padding: "12px", fontSize: "13px" }}><div style={{ fontSize: "11px", color: "#737373" }}>You get</div><b>Starter plan · 6 months</b><div style={{ marginTop: "6px", color: "#525252" }}>10k emails a month · automations</div></div>
<div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}><span><b>$54</b> credits</span><span style={{ padding: "7px 12px", borderRadius: "8px", background: "#0a0a0a", color: "#ffffff" }}>Claim now</span></div>
</div>
<div style={{ background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "16px", padding: "18px" }}>
<div style={{ fontWeight: "600" }}>Formbase</div><div style={{ fontSize: "12px", color: "#737373" }}>formbase.so</div>
<div style={{ marginTop: "12px", background: "#ffffff", border: "1px solid #ececec", borderRadius: "12px", padding: "12px", fontSize: "13px" }}><div style={{ fontSize: "11px", color: "#737373" }}>You get</div><b>Pro plan · 2 months</b><div style={{ marginTop: "6px", color: "#525252" }}>Unlimited forms · logic jumps</div></div>
<div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}><span><b>$30</b> credits<br /><span style={{ fontSize: "12px", color: "#b45309" }}>1 seat left</span></span><span style={{ padding: "7px 12px", borderRadius: "8px", background: "#0a0a0a", color: "#ffffff" }}>Claim now</span></div>
</div>
<div style={{ background: "#fdfbf8", border: "1px solid #f1e6d8", borderRadius: "16px", padding: "18px" }}>
<div style={{ fontWeight: "600" }}>Uptimer</div><div style={{ fontSize: "12px", color: "#737373" }}>uptimer.dev</div>
<div style={{ marginTop: "12px", background: "#ffffff", border: "1px solid #ececec", borderRadius: "12px", padding: "12px", fontSize: "13px" }}><div style={{ fontSize: "11px", color: "#737373" }}>You get</div><b>Team plan · 3 months</b><div style={{ marginTop: "6px", color: "#525252" }}>1-minute checks · status page</div></div>
<div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}><span><b>$45</b> credits</span><span style={{ padding: "7px 12px", borderRadius: "8px", background: "#0a0a0a", color: "#ffffff" }}>Claim now</span></div>
</div>
</div>
</div>
</div>
</div>
</section>
</>
  );
}

const BN_TICK = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
    <path d="M20 6 9 17l-5-5"></path>
  </svg>
);

/** Benefits: what founders get from SoloSaaS beyond the tools (each one is something the product does today). */
export function BenefitsSection() {
  return (
    <section id="benefits" className="lp-gate" ref={useInView()} style={{ padding: "112px 0", background: "#f6f5f3" }}>
      <div className="wrap">
        <div className="mono" style={{ fontSize: "13px", color: "#8a8a8a" }}>Benefits</div>
        <h2 className="h2 bn-h2" style={{ margin: "14px 0 0", fontWeight: "600" }}>What comes with every seat you offer.</h2>
        <p style={{ margin: "16px 0 0", fontSize: "18px", lineHeight: "1.6", color: "#525252", maxWidth: "56ch" }}>
          The tools you claim are only half of it. Here's what else founders get from SoloSaaS.
        </p>

        <div className="bn-grid">
          <article className="bn-card">
            <div className="bn-viz" aria-hidden="true">
              <div className="bn-ui">
                <div className="bn-row"><span className="bn-co"><span className="bn-logo">C</span><span><b>CiteCheck</b><br /><span className="bn-k">Growth · 2 months</span></span></span></div>
                <div className="bn-hr" />
                <div className="bn-row"><span className="bn-k">Credits</span><span className="bn-v">$78</span></div>
                <div className="bn-row"><span className="bn-k">Cash</span><span className="bn-v bn-ok bn-glow">$0</span></div>
              </div>
            </div>
            <div className="bn-body">
              <h3>Paid tools, without the bill</h3>
              <p>Claim real paid plans, 1 to 12 months, with credits instead of cash. Two months of a $39 plan is $78 in credits.</p>
            </div>
          </article>

          <article className="bn-card">
            <div className="bn-viz" aria-hidden="true">
              <div className="bn-ui">
                <div className="bn-row"><span className="bn-tag bn-tag-brand bn-shine">Picked for you</span><span className="bn-k">Explore</span></div>
                <div className="bn-row" style={{ marginTop: "10px" }}><span className="bn-co"><span className="bn-logo">F</span><b>FeedPing</b></span></div>
                <div className="bn-row"><span className="bn-k">You need</span><span className="bn-ok">Feedback <span className="bn-pop">✓</span></span></div>
              </div>
            </div>
            <div className="bn-body">
              <h3>Seen by founders who need you</h3>
              <p>Your startup is shown to every verified founder on SoloSaaS. Founders who need what you offer see you first, under "Picked for you".</p>
            </div>
          </article>

          <article className="bn-card">
            <div className="bn-viz" aria-hidden="true">
              <div className="bn-ui">
                <div className="bn-row">
                  <span className="bn-faces"><span className="bn-f1" style={{ background: "#1b17ff" }}>M</span><span className="bn-f2" style={{ background: "#0a0a0a" }}>R</span><span className="bn-f3" style={{ background: "#047857" }}>A</span></span>
                  <span className="bn-tag bn-tag-ok bn-verify">Verified</span>
                </div>
                <div style={{ marginTop: "10px", fontWeight: 600 }}>3 founders using FeedPing</div>
                <div className="bn-k" style={{ marginTop: "2px" }}>tasko.app · quillr.ai · mailmint.io</div>
              </div>
            </div>
            <div className="bn-body">
              <h3>Real founders using your product</h3>
              <p>Each claim puts your product in the hands of a verified founder who chose it. That's real usage, feedback and word of mouth from people who build too.</p>
            </div>
          </article>

          <article className="bn-card">
            <div className="bn-viz" aria-hidden="true">
              <div className="bn-ui">
                <div className="bn-row"><span className="bn-k">Your balance will be</span><span className="bn-v">−$78</span></div>
                <div className="bn-row"><span className="bn-k">Claim fee</span><span><span className="bn-strike">$7.80</span> <span className="bn-ok bn-free">Free</span></span></div>
                <div className="bn-hr" />
                <div className="bn-row"><span className="bn-k">Your credit line</span><span className="bn-v">$200</span></div>
              </div>
            </div>
            <div className="bn-body">
              <h3>Start today, not after your first sale</h3>
              <p>Once a seat is approved, you get a $200 credit line, so you can claim before anyone claims yours. And your first claim has no fee.</p>
            </div>
          </article>
        </div>

        <div className="bn-ticks">
          <span>{BN_TICK}Free to list, forever</span>
          <span>{BN_TICK}You choose how many seats and how long</span>
          <span>{BN_TICK}Cancel unclaimed seats anytime</span>
          <span>{BN_TICK}Verified founders only</span>
        </div>
      </div>
    </section>
  );
}
