import React from "react";

// SoloSaaS mark: the handshake. The same file is the favicon and app icon (web/public/logo.svg).
export function LogoMark({ className = "w-7 h-7" }) {
  return <img src="/logo.svg" alt="" aria-hidden="true" className={`${className} object-contain scale-[1.25]`} draggable="false" />;
}

export default function Logo({ className = "", markClassName = "w-7 h-7" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <LogoMark className={markClassName} />
      <span className="font-semibold tracking-tight text-[17px]">SoloSaaS</span>
    </span>
  );
}
