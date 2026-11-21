import { useEffect, useState } from "react";

/**
 * Every fact the legal pages state about the company, in one place.
 *
 * SoloSaaS and Clipo are both products of Betafounder Enterprises, run by one founder;
 * these values mirror the Clipo set (D:\Hinglish\src\components\Legal\LegalPage.js) with
 * SoloSaaS's own brand, site and inbox. Change a value here and every page follows.
 */
export const ORG = "Betafounder Enterprises";
export const BRAND = "SoloSaaS";
export const SITE = "solosaas.co";
export const SUPPORT_EMAIL = "hi@solosaas.co";
export const ADDRESS_LINES = [
  "Plot no - 20, 2nd Floor, 302,",
  "Behind Lucid Hospital, Kukatpally,",
  "Hyderabad, Telangana 500072, India.",
];

/** One date for the whole set, so the pages cannot disagree about their age. */
export const LAST_UPDATED = "21 November 2026";

export const FOUNDER = {
  name: "Sreeram Bhaskar",
  role: "Founder",
  photo: "/people/sreeram-bhaskar.jpg",
  linkedin: "https://www.linkedin.com/in/bhaskarsriram/",
  x: "https://x.com/sreeram4422",
};

/** Footer and page-footer links, in one list so a new page shows up everywhere. */
export const LEGAL_LINKS = [
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/terms", label: "Terms of Service" },
  { to: "/refunds", label: "Cancellation & Refunds" },
  { to: "/shipping", label: "Delivery Policy" },
  { to: "/team", label: "Team" },
  { to: "/contact", label: "Contact Us" },
];

/**
 * Credit Pool rules as the server actually enforces them (GET /api/pool/rules, read from
 * backend config). The pages show these, so changing POOL_FLOOR or POOL_CEILING on the
 * server changes the Terms with it. The defaults below are only used until it answers.
 */
const DEFAULT_RULES = { enabled: true, floor: -200, ceiling: 300, reportHours: 48, cureHours: 24, minMonths: 1, maxMonths: 12, feesEnabled: false };

export function usePoolRules() {
  const [rules, setRules] = useState(DEFAULT_RULES);
  useEffect(() => {
    let alive = true;
    fetch("/api/pool/rules")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setRules({ ...DEFAULT_RULES, ...d }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return rules;
}

/** "$200", "−$200" */
export const usd = (n) => `${n < 0 ? "−" : ""}$${Math.abs(n)}`;
