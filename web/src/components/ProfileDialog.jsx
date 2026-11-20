import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Check, ExternalLink, Github, Globe, Instagram, Linkedin, Mail, Twitter, X, Youtube,
} from "lucide-react";
import { LogoMark } from "./Logo";

// Must match backend/services/siteReader.js CATEGORIES.
const CATEGORIES = [
  "Demo video", "Video editing", "AI visibility", "SEO", "Analytics", "Email marketing",
  "Cold outreach", "Lead generation", "Social media", "Ads", "Copywriting", "Design",
  "Website builder", "Forms", "Scheduling", "Customer support", "CRM", "Feedback",
  "Testimonials", "Onboarding", "Community", "Docs", "Payments", "Finance", "Legal",
  "Recruiting", "Project management", "Productivity", "Automation", "AI agents",
  "Developer tools", "Monitoring", "Security", "Auth", "Database", "Hosting", "Data",
  "Localization", "Education", "E-commerce",
];

function Img({ src, alt = "", className }) {
  const [ok, setOk] = useState(!!src);
  if (!ok) return null;
  return <img src={src} alt={alt} className={className} referrerPolicy="no-referrer" onError={() => setOk(false)} />;
}

function Section({ title, children, hint }) {
  return (
    <section className="py-8 border-t border-neutral-200 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
        {hint && <span className="text-xs text-neutral-400">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function ChipPicker({ value, onChange, max, exclude = [], tone }) {
  const [open, setOpen] = useState(false);
  const toggle = (c) => {
    if (value.includes(c)) onChange(value.filter((x) => x !== c));
    else if (value.length < max) onChange([...value, c]);
  };
  const shown = open ? CATEGORIES.filter((c) => !exclude.includes(c)) : value;
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((c) => {
          const on = value.includes(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition ${
                on
                  ? tone === "ink"
                    ? "bg-neutral-950 border-neutral-950 text-white"
                    : "bg-white border-neutral-950 text-neutral-950"
                  : "bg-white border-neutral-200 text-neutral-500 hover:border-neutral-400"
              }`}
            >
              {on && <Check className="w-3 h-3" strokeWidth={3} />}
              {c}
            </button>
          );
        })}
        {!value.length && !open && <span className="text-sm text-neutral-400">None yet</span>}
      </div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 underline underline-offset-2">
        {open ? "Done" : "Change"}
      </button>
      {open && <span className="ml-2 text-xs text-neutral-400">Pick up to {max}</span>}
    </div>
  );
}

const SOCIAL_ICONS = { twitter: Twitter, linkedin: Linkedin, github: Github, youtube: Youtube, instagram: Instagram };

export default function ProfileDialog({ open, profile, onClose, onSubmit, submitting }) {
  const [offers, setOffers] = useState([]);
  const [needs, setNeeds] = useState([]);
  const [shot, setShot] = useState(0);

  useEffect(() => {
    if (!profile) return;
    setOffers(profile.offers || []);
    setNeeds(profile.needs || []);
    setShot(0);
  }, [profile]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const socials = useMemo(
    () => Object.entries(profile?.socials || {}).filter(([k, v]) => v && SOCIAL_ICONS[k]),
    [profile]
  );

  if (!open || !profile) return null;
  const p = profile;
  const shots = p.screenshots || [];
  const pro = p.proPrice;

  return (
    <div className="fixed inset-0 z-[70] bg-white text-neutral-950 flex flex-col" role="dialog" aria-modal="true" aria-label="Your startup profile">
      {/* Top bar */}
      <header className="h-16 shrink-0 border-b border-neutral-200 gutter flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <LogoMark className="w-6 h-6 shrink-0" />
          <span className="text-sm text-neutral-400 hidden sm:inline">/</span>
          <span className="text-sm font-medium truncate">Your profile</span>
        </div>
        <button onClick={onClose} className="p-2 -mr-2 rounded-lg text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="gutter py-10 sm:py-14 grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-10 lg:gap-16">
          {/* Left column */}
          <div className="min-w-0">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl border border-neutral-200 bg-white p-2 shrink-0 flex items-center justify-center overflow-hidden">
                <Img src={p.logoUrl} className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight">{p.name}</h2>
                <a href={p.website || `https://${p.domain}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-950">
                  {p.domain} <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {p.tagline && <p className="mt-6 text-xl sm:text-2xl leading-snug tracking-tight">{p.tagline}</p>}
            {p.description && <p className="mt-3 text-[16px] leading-relaxed text-neutral-600 max-w-[65ch]">{p.description}</p>}

            {shots.length > 0 && (
              <div className="mt-8">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 overflow-hidden aspect-[16/10] flex items-center justify-center">
                  <Img key={shots[shot]} src={shots[shot]} alt={`${p.name} screenshot`} className="w-full h-full object-contain" />
                </div>
                {shots.length > 1 && (
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {shots.map((s, i) => (
                      <button
                        key={s}
                        onClick={() => setShot(i)}
                        className={`rounded-lg overflow-hidden border aspect-[16/10] bg-neutral-50 ${i === shot ? "border-neutral-950" : "border-neutral-200 opacity-70 hover:opacity-100"}`}
                        aria-label={`Screenshot ${i + 1}`}
                      >
                        <Img src={s} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-10">
              {p.problem && (
                <Section title="The problem it solves">
                  <p className="text-[15px] leading-relaxed text-neutral-600">{p.problem}</p>
                </Section>
              )}

              {p.features?.length > 0 && (
                <Section title="Features">
                  <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2.5 text-[15px] text-neutral-700">
                        <Check className="w-4 h-4 mt-1 shrink-0" strokeWidth={2.5} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {p.howItWorks?.length > 0 && (
                <Section title="How it works">
                  <ol className="grid sm:grid-cols-2 gap-4">
                    {p.howItWorks.map((s, i) => (
                      <li key={s.title} className="rounded-xl border border-neutral-200 p-4">
                        <div className="font-mono-geist text-xs text-neutral-400">0{i + 1}</div>
                        <div className="mt-1.5 font-medium">{s.title}</div>
                        {s.description && <p className="mt-1 text-sm text-neutral-500 leading-relaxed">{s.description}</p>}
                      </li>
                    ))}
                  </ol>
                </Section>
              )}

              {p.plans?.length > 0 && (
                <Section title="Pricing" hint={p.freeTrialDays ? `${p.freeTrialDays}-day free trial` : null}>
                  <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {p.plans.map((pl) => {
                      const swapped = pro && pl.name === pro.planName;
                      return (
                        <div key={pl.name + pl.price} className={`rounded-xl border p-4 ${swapped ? "border-neutral-950" : "border-neutral-200"}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{pl.name}</span>
                            {swapped && <span className="text-[11px] px-2 py-0.5 rounded-full bg-neutral-950 text-white">Swapped</span>}
                          </div>
                          <div className="mt-2 font-mono-geist text-xl">
                            {pl.price}
                            {pl.period && !["forever"].includes(pl.period) && pl.price && !/custom|contact/i.test(pl.price) && (
                              <span className="text-sm text-neutral-400">/{pl.period.replace("month", "mo").replace("year", "yr")}</span>
                            )}
                          </div>
                          {pl.features?.length > 0 && (
                            <ul className="mt-3 space-y-1.5">
                              {pl.features.slice(0, 4).map((f) => (
                                <li key={f} className="text-xs text-neutral-500 leading-snug">{f}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Section>
              )}

              {p.integrations?.length > 0 && (
                <Section title="Integrations">
                  <div className="flex flex-wrap gap-1.5">
                    {p.integrations.map((x) => (
                      <span key={x} className="px-2.5 py-1 rounded-md bg-neutral-100 text-xs font-medium text-neutral-700">{x}</span>
                    ))}
                  </div>
                </Section>
              )}
            </div>
          </div>

          {/* Right column */}
          <aside className="min-w-0 lg:sticky lg:top-0 lg:self-start space-y-4">
            <div className="rounded-2xl border border-neutral-200 p-6">
              <div className="text-xs text-neutral-500">Plan you'd swap</div>
              {pro ? (
                <>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tracking-tight font-mono-geist">
                      {pro.currency === "USD" ? "$" : pro.currency === "INR" ? "₹" : pro.currency === "EUR" ? "€" : pro.currency === "GBP" ? "£" : ""}
                      {pro.monthly}
                    </span>
                    <span className="text-neutral-400 text-sm">/month · {pro.planName}</span>
                  </div>
                  <p className="mt-2 text-sm text-neutral-500">90 days of this plan is what you'd give in a swap.</p>
                </>
              ) : (
                <p className="mt-1.5 text-sm text-neutral-500">We couldn't find a paid monthly plan on your site. You can set it after signing up.</p>
              )}
            </div>

            <div className="rounded-2xl border border-neutral-200 p-6 space-y-6">
              <div>
                <div className="text-sm font-medium">You offer</div>
                <p className="text-xs text-neutral-500 mt-0.5 mb-3">What other startups get from you.</p>
                <ChipPicker value={offers} onChange={setOffers} max={3} tone="ink" />
              </div>
              <div>
                <div className="text-sm font-medium">You need</div>
                <p className="text-xs text-neutral-500 mt-0.5 mb-3">We match you with startups that make these.</p>
                <ChipPicker value={needs} onChange={setNeeds} max={4} exclude={offers} />
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 p-6 space-y-4 text-sm">
              {p.audience && (
                <div>
                  <div className="text-xs text-neutral-500">For</div>
                  <div className="mt-1">{p.audience}</div>
                </div>
              )}
              {p.icp?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {p.icp.map((x) => (
                    <span key={x} className="px-2.5 py-1 rounded-md border border-neutral-200 text-xs">{x}</span>
                  ))}
                </div>
              )}
              {p.stack?.length > 0 && (
                <div>
                  <div className="text-xs text-neutral-500 mb-1.5">Built with</div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.stack.map((s) => (
                      <span key={s.name} className="px-2.5 py-1 rounded-md bg-neutral-100 text-xs">{s.name}</span>
                    ))}
                  </div>
                </div>
              )}
              {(socials.length > 0 || p.contactEmail) && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a href={p.website || `https://${p.domain}`} target="_blank" rel="noreferrer" className="text-neutral-500 hover:text-neutral-950" aria-label="Website">
                    <Globe className="w-4 h-4" />
                  </a>
                  {socials.map(([k, v]) => {
                    const Icon = SOCIAL_ICONS[k];
                    return (
                      <a key={k} href={v} target="_blank" rel="noreferrer" className="text-neutral-500 hover:text-neutral-950" aria-label={k}>
                        <Icon className="w-4 h-4" />
                      </a>
                    );
                  })}
                  {p.contactEmail && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                      <Mail className="w-3.5 h-3.5" /> {p.contactEmail}
                    </span>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Footer action */}
      <footer className="shrink-0 border-t border-neutral-200 bg-white gutter py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">Looks right? Submit to claim {p.domain}.</p>
        <button
          onClick={() => onSubmit({ offers, needs })}
          disabled={submitting}
          className="h-11 px-6 rounded-lg bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
        >
          Submit <ArrowRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
}
