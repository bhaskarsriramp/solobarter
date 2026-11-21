/**
 * Sample startups listed while the marketplace fills up. Their names are made up, so their
 * website addresses are never shown to founders (admins still see them).
 * Override with SAMPLE_DOMAINS="a.com,b.io" in the environment; set it to "" to show all.
 * Remove these startups (and this list) once enough real startups have joined.
 */
const RAW = process.env.SAMPLE_DOMAINS ?? "supastack.io,feedping.co,citecheck.co,clipo.app";
const SAMPLE = new Set(RAW.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean));

export const isSampleDomain = (domain) => !!domain && SAMPLE.has(String(domain).toLowerCase());

/** Returns a copy of a startup view with domain and website blanked for sample startups. */
export function hideSampleSite(view) {
  if (!view || !isSampleDomain(view.domain)) return view;
  return { ...view, domain: "", website: "" };
}
