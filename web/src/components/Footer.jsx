import React from "react";
import { Link } from "react-router-dom";
import Logo from "./Logo";
import { LEGAL_LINKS, ORG } from "../pages/legal/company";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#trust", label: "Trust" },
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
            Offer seats of your SaaS, earn credits, and claim the tools your business needs.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-16 gap-y-3">
          <div className="flex flex-col gap-3">
            <span className={`text-xs font-semibold uppercase tracking-wider ${strong}`}>Product</span>
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={`transition ${link}`}>
                {l.label}
              </a>
            ))}
          </div>
          <div className="flex flex-col gap-3">
            <span className={`text-xs font-semibold uppercase tracking-wider ${strong}`}>Company</span>
            {LEGAL_LINKS.map((l) => (
              <Link key={l.to} to={l.to} className={`transition ${link}`}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className={`mt-12 pt-6 border-t ${rule} flex flex-col sm:flex-row justify-between gap-2 text-xs`}>
        <span>&copy; {new Date().getFullYear()} {ORG}. SoloSaaS is a product of {ORG}.</span>
        <span>Made for early-stage SaaS founders</span>
      </div>
    </footer>
  );
}
