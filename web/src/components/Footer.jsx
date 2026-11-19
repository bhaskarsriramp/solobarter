import React from "react";
import Logo from "./Logo";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#trust", label: "Trust" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export default function Footer({ light = false }) {
  const wrap = light
    ? "border-neutral-200 bg-white text-neutral-500"
    : "border-slate-800/80 bg-slate-950 text-slate-500";
  const strong = light ? "text-neutral-950" : "text-slate-200";
  const link = light ? "hover:text-neutral-950" : "hover:text-slate-200";
  const rule = light ? "border-neutral-200" : "border-slate-900";

  return (
    <footer className={`border-t ${wrap} gutter pt-14 pb-10 text-sm`}>
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-10">
        <div className="max-w-sm">
          <Logo className={strong} markClassName="w-6 h-6" />
          <p className="mt-3 leading-relaxed">
            Swaps are agreements between founders. Solo Barter checks who you are and reveals both codes together.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-16 gap-y-3">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={`transition ${link}`}>
              {l.label}
            </a>
          ))}
          <a href="https://solosaas.co" target="_blank" rel="noreferrer" className={`transition ${link}`}>
            SoloSaaS
          </a>
        </div>
      </div>

      <div className={`mt-12 pt-6 border-t ${rule} flex flex-col sm:flex-row justify-between gap-2 text-xs`}>
        <span>&copy; {new Date().getFullYear()} Solo Barter, a SoloSaaS product</span>
        <span>Made for early-stage SaaS founders</span>
      </div>
    </footer>
  );
}
