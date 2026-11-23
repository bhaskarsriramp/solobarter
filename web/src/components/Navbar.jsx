import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutGrid, Ticket, Layers, Coins, Shield, ShieldCheck, LogOut, CheckCircle, ChevronRight, ArrowRight, User, Workflow, PlayCircle, HelpCircle } from "lucide-react";
import Logo from "./Logo";
import { Sk } from "./Skeleton";
import SignInDialog from "./SignInDialog";
import { useWaitlist } from "./waitlist";
import { StartupLogo } from "./trade";
import { creditText } from "./pool";

/** Profile button: opens a small card with the signed-in email and Sign out. Closes on outside click or Esc. */
function ProfileMenu({ user, startup, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const email = user?.email || "";
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Your account"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${open ? "border-neutral-950 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"}`}
      >
        <User className="w-4 h-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-neutral-200 bg-white text-neutral-950 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.25)] p-2 z-50">
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            <span className="w-9 h-9 shrink-0 rounded-full bg-neutral-950 text-white flex items-center justify-center text-sm font-semibold">
              {(email || "?").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="text-xs text-neutral-500">Signed in as</div>
              <div className="text-sm font-medium truncate" title={email}>{email}</div>
              {startup?.name && <div className="text-xs text-neutral-500 truncate">{startup.name}</div>}
              {startup && (
                startup.verified ? (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                ) : (
                  <span className="mt-1.5 inline-flex items-center rounded-full bg-amber-50 border border-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">Unverified</span>
                )
              )}
            </div>
          </div>
          <div className="my-1 h-px bg-neutral-100" />
          <button
            role="menuitem"
            onClick={() => { setOpen(false); onLogout?.(); }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Three lines that turn into an X while the drawer is open. */
function Burger({ open }) {
  const line = "absolute left-0 w-full h-[2px] rounded bg-neutral-950 transition-all duration-300";
  return (
    <span className="relative block w-[22px] h-[18px]" aria-hidden="true">
      <span className={`${line} ${open ? "top-[8px] rotate-45" : "top-[2px]"}`} />
      <span className={`${line} top-[8px] ${open ? "opacity-0" : "opacity-100"}`} />
      <span className={`${line} ${open ? "top-[8px] -rotate-45" : "top-[14px]"}`} />
    </span>
  );
}

function DrawerItem({ to, href, icon: Icon, label, right, active, onClick }) {
  const Tag = href ? "a" : Link;
  return (
    <Tag
      {...(href ? { href } : { to })}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 h-14 rounded-xl transition ${active ? "bg-neutral-100" : "hover:bg-neutral-50"}`}
    >
      <span className="w-9 h-9 rounded-lg border border-neutral-200 bg-white flex items-center justify-center shrink-0">
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <span className="flex-1 text-[15px] font-medium">{label}</span>
      {right}
      <ChevronRight className="w-4 h-4 text-neutral-400" />
    </Tag>
  );
}

export default function Navbar({ user, startup, pool, onLogout, onLoginSuccess, light = false, authLoading = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [signInOpen, setSignInOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Waitlist mode: no Sign in button for visitors; "Join the waitlist" instead of "Get started".
  // Admins and existing founders sign in at solosaas.co/?signin.
  const waitlist = useWaitlist();
  const waitlistOn = !!waitlist.on;
  const ctaLabel = waitlistOn ? "Join the waitlist" : "Get started";
  useEffect(() => {
    if (new URLSearchParams(location.search).has("signin")) setSignInOpen(true);
  }, [location.search]);

  // Other parts of the page can ask for the sign-in dialog (e.g. a startup that is already claimed).
  useEffect(() => {
    const open = () => setSignInOpen(true);
    window.addEventListener("open-signin", open);
    return () => window.removeEventListener("open-signin", open);
  }, []);

  // Hide the bar while reading down the page; bring it back as soon as the visitor scrolls up.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - last;
        if (y < 64) setHidden(false); // always visible near the top
        else if (delta > 6) setHidden(true); // reading down
        else if (delta < -6) setHidden(false); // heading back up
        if (Math.abs(delta) > 6 || y < 64) last = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setHidden(false), [location.pathname]);

  // Close the drawer on navigation, on Escape, and when the screen grows past phone size.
  useEffect(() => setMenuOpen(false), [location.pathname, location.hash]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    const mq = window.matchMedia("(min-width: 768px)");
    const onWide = () => mq.matches && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onWide);
    // Keep the page behind still while the drawer is open.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onWide);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  const goStart = (e) => {
    e?.preventDefault();
    setMenuOpen(false);
    const el = document.getElementById("start");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => document.getElementById("start-url")?.focus({ preventScroll: true }), 450);
    } else {
      navigate("/#start");
    }
  };

  // Drawer links to landing sections: close first (frees the scroll lock), then scroll.
  const goSection = (id) => (e) => {
    e.preventDefault();
    setMenuOpen(false);
    const jump = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (document.getElementById(id)) setTimeout(jump, 320);
    else {
      navigate("/");
      setTimeout(jump, 500);
    }
  };

  const shell = light ? "bg-white/85 border-neutral-200/80 text-neutral-950" : "bg-slate-950/80 border-slate-800/80 text-white";
  const quiet = light ? "text-neutral-500 hover:text-neutral-950" : "text-slate-400 hover:text-slate-200";
  const at = (p) => location.pathname === p || location.pathname.startsWith(p + "/");
  const close = () => setMenuOpen(false);
  // On the landing page the bar floats as a rounded pill.
  const pill = location.pathname === "/";

  return (
    <>
      <nav
        className={`sticky top-0 z-50 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
          pill ? "px-4 pt-3" : `border-b backdrop-blur-md ${shell}`
        } ${hidden && !menuOpen ? "-translate-y-[120%]" : "translate-y-0"}`}
      >
        <div
          className={
            pill
              ? "mx-auto max-w-[1200px] h-16 pl-5 pr-3 flex items-center justify-between gap-6 rounded-[20px] border border-neutral-200 bg-white/90 backdrop-blur-md text-neutral-950 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)]"
              : "gutter h-16 flex items-center justify-between gap-6"
          }
        >
          <Link to="/" aria-label="SoloSaaS home">
            <Logo markClassName="w-7 h-7" />
          </Link>

          {authLoading ? (
            <div className="hidden md:flex items-center gap-3" aria-hidden="true">
              <Sk className="h-8 w-20" rounded="rounded-lg" />
              <Sk className="h-8 w-24" rounded="rounded-lg" />
              <Sk className="h-9 w-9" rounded="rounded-full" />
            </div>
          ) : user ? (
            <div className="hidden md:flex items-center gap-3 text-sm">
              {user.role === "admin" && (
                <Link to="/admin" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition hover:bg-neutral-100 ${at("/admin") ? "bg-neutral-100" : ""}`}>
                  <Shield className="w-4 h-4" /> Admin
                </Link>
              )}
              <Link to="/explore" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition hover:bg-neutral-100 ${at("/explore") ? "bg-neutral-100" : ""}`}>
                <LayoutGrid className="w-4 h-4" /> Explore
              </Link>
              <Link to="/seats" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition hover:bg-neutral-100 ${at("/seats") ? "bg-neutral-100" : ""}`}>
                <Layers className="w-4 h-4" /> Your seats
              </Link>
              <Link to="/claims" className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition hover:bg-neutral-100 ${at("/claims") ? "bg-neutral-100" : ""}`}>
                <Ticket className="w-4 h-4" /> Claims
              </Link>
              <Link
                to="/wallet"
                title="Your credits"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 transition hover:bg-neutral-50 ${at("/wallet") ? "bg-neutral-50" : ""}`}
              >
                <Coins className="w-4 h-4" />
                {pool ? <span className="font-mono-geist">{creditText(pool.balanceCents)}</span> : <Sk className="h-4 w-8" />}
                <span className="text-neutral-500">credits</span>
              </Link>
              <div className="flex items-center gap-2 pl-2 border-l border-neutral-200">
                <ProfileMenu user={user} startup={startup} onLogout={onLogout} />
              </div>
            </div>
          ) : (
            <>
            {pill && (
              <div className="hidden lg:flex items-center gap-7 text-sm text-neutral-600">
                {[["#how", "How it works"], ["#action", "See it"], ["#credits", "Credits"], ["#trust", "Trust"], ["#faq", "FAQ"]].map(([href, label]) => (
                  <a key={href} href={href} className="hover:text-neutral-950 transition">{label}</a>
                ))}
              </div>
            )}
            <div className="hidden md:flex items-center gap-2 text-sm">
              {!waitlistOn && (
                <button onClick={() => setSignInOpen(true)} className={`px-3 py-2 rounded-lg transition ${quiet}`}>
                  Sign in
                </button>
              )}
              <a href="/#start" onClick={goStart} className="px-4 py-2 rounded-lg font-medium transition bg-brand-600 text-white hover:bg-brand-700">
                {ctaLabel}
              </a>
            </div>
            </>
          )}

          {/* Phone */}
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="md:hidden -mr-2 w-11 h-11 rounded-lg flex items-center justify-center hover:bg-neutral-100"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
          >
            <Burger open={menuOpen} />
          </button>
        </div>
      </nav>

      {/* Drawer (phones): slides in from the right, under the navbar. Tap outside, the X, Esc or any link closes it. */}
      <div
        onClick={close}
        className={`md:hidden fixed inset-x-0 ${pill ? "top-[84px]" : "top-16"} bottom-0 z-40 bg-neutral-950/30 transition-opacity duration-300 ${menuOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        aria-hidden="true"
      />
      <aside
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!menuOpen}
        className={`md:hidden fixed right-0 ${pill ? "top-[84px] h-[calc(100dvh-84px)] rounded-tl-2xl" : "top-16 h-[calc(100dvh-4rem)]"} z-40 w-[min(86vw,360px)] bg-white text-neutral-950 border-l border-neutral-200 shadow-[-16px_0_40px_-20px_rgba(0,0,0,0.25)] flex flex-col transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          menuOpen ? "translate-x-0 visible" : "translate-x-full invisible"
        }`}
      >
        {user ? (
          <>
            <div className="p-5 border-b border-neutral-100 flex items-center gap-3">
              <StartupLogo name={startup?.name} src={startup?.logoUrl} size="w-11 h-11" dark />
              <div className="min-w-0">
                <div className="font-semibold truncate">{startup?.name || user.email}</div>
                {startup?.name && <div className="text-xs text-neutral-500 truncate">{user.email}</div>}
                <div className="text-xs truncate">
                  {startup?.verified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <CheckCircle className="w-3 h-3" /> Verified <span className="text-neutral-400">·</span> <span className="text-neutral-500">{startup.domain}</span>
                    </span>
                  ) : (
                    <span className="text-amber-600">Unverified</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              <DrawerItem to="/explore" icon={LayoutGrid} label="Explore" active={at("/explore")} onClick={close} />
              <DrawerItem to="/seats" icon={Layers} label="Your seats" active={at("/seats")} onClick={close} />
              <DrawerItem to="/claims" icon={Ticket} label="Claims" active={at("/claims")} onClick={close} />
              <DrawerItem
                to="/wallet"
                icon={Coins}
                label="Credits"
                active={at("/wallet")}
                onClick={close}
                right={pool ? <span className="font-mono-geist text-sm text-neutral-500">{creditText(pool.balanceCents)}</span> : <Sk className="h-4 w-10" />}
              />
              {user.role === "admin" && <DrawerItem to="/admin" icon={Shield} label="Admin" active={at("/admin")} onClick={close} />}
            </div>
            <div className="p-4 border-t border-neutral-100 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                onClick={() => {
                  close();
                  onLogout?.();
                }}
                className="w-full h-12 rounded-xl border border-neutral-200 text-[15px] font-medium inline-flex items-center justify-center gap-2 hover:bg-neutral-50"
              >
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {[
                ["how", Workflow, "How it works"],
                ["action", PlayCircle, "See it in action"],
                ["credits", Coins, "Credits"],
                ["trust", ShieldCheck, "Trust & safety"],
                ["faq", HelpCircle, "Questions"],
              ].map(([id, icon, label]) => (
                <DrawerItem key={id} href={`/#${id}`} icon={icon} label={label} onClick={goSection(id)} />
              ))}
            </div>
            <div className="p-4 border-t border-neutral-100 space-y-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <a href="/#start" onClick={goStart} className="w-full h-12 rounded-xl bg-brand-600 text-white text-[15px] font-medium inline-flex items-center justify-center gap-2">
                {ctaLabel} <ArrowRight className="w-4 h-4" />
              </a>
              {!waitlistOn && (
                <button
                  onClick={() => {
                    close();
                    setSignInOpen(true);
                  }}
                  className="w-full h-12 rounded-xl border border-neutral-200 text-[15px] font-medium hover:bg-neutral-50"
                >
                  Sign in
                </button>
              )}
              <p className="pt-1 text-center text-xs text-neutral-500">{waitlistOn ? "Work email only · verified founders only" : "Free to list · verified founders only"}</p>
            </div>
          </>
        )}
      </aside>

      <SignInDialog
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        onSuccess={(u, s, b) => {
          setSignInOpen(false);
          onLoginSuccess?.(u, s, b);
          // Back to the page that asked for sign-in (e.g. /admin), else Explore.
          const next = new URLSearchParams(window.location.search).get("next") || "";
          navigate(next.startsWith("/") && !next.startsWith("//") ? next : "/explore");
        }}
      />
    </>
  );
}
