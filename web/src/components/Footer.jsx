import React from "react";
import { ShieldCheck, Heart, ExternalLink } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <div className="font-semibold text-slate-300 text-sm flex items-center gap-2">
            Solo Barter
            <span className="text-[11px] font-normal text-slate-500">part of SoloSaaS ecosystem</span>
          </div>
          <p className="mt-1 max-w-md">
            Swaps are agreements between founders. Solo Barter verifies domain emails and reveals encrypted codes simultaneously.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-slate-400">
          <a href="#how-it-works" className="hover:text-slate-200 transition">How it works</a>
          <a href="#calculator" className="hover:text-slate-200 transition">Fee Calculator</a>
          <a href="https://solosaas.co" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-slate-200 transition">
            SoloSaaS <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>&copy; {new Date().getFullYear()} Solo Barter. All rights reserved.</div>
        <div className="flex items-center gap-1 text-slate-500">
          Built for early-stage SaaS founders
        </div>
      </div>
    </footer>
  );
}
