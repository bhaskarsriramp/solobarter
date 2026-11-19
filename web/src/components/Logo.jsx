import React from "react";

// SoloSaaS mark (three slashes). Outer strokes follow the text colour, so the
// same mark works on light and dark backgrounds; the middle stroke stays grey.
export function LogoMark({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g
        transform="translate(50,50) scale(1.35) translate(-50,-50)"
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      >
        <path d="M37.84 51.98 L62.45 27.37" stroke="currentColor" />
        <path d="M43.18 56.82 L56.82 43.18" stroke="#9CA3AF" />
        <path d="M38.26 71.92 L61.46 48.73" stroke="currentColor" />
      </g>
    </svg>
  );
}

export default function Logo({ className = "", markClassName = "w-7 h-7" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <LogoMark className={markClassName} />
      <span className="font-semibold tracking-tight text-[17px]">Solo Barter</span>
    </span>
  );
}
