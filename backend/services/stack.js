/**
 * Tech stack detection from a site's raw HTML.
 *
 * Patterns match concrete markers (script/link hosts, globals, generator tags),
 * never bare words like "react" or "aws", which appear in ordinary page copy.
 */
const FINGERPRINTS = [
  // Payments
  { name: "Stripe", category: "Payments", pattern: /js\.stripe\.com|checkout\.stripe\.com|buy\.stripe\.com/i },
  { name: "Razorpay", category: "Payments", pattern: /checkout\.razorpay\.com/i },
  { name: "Lemon Squeezy", category: "Payments", pattern: /lemonsqueezy\.com\/(js|checkout|buy)|app\.lemonsqueezy\.com/i },
  { name: "Paddle", category: "Payments", pattern: /cdn\.paddle\.com|paddle\.js/i },
  { name: "Gumroad", category: "Payments", pattern: /gumroad\.com\/js|gumroad\.com\/l\//i },
  // Analytics
  { name: "Google Analytics", category: "Analytics", pattern: /googletagmanager\.com\/gtag|google-analytics\.com\/(analytics|ga)\.js|gtag\('config'/i },
  { name: "Google Tag Manager", category: "Analytics", pattern: /googletagmanager\.com\/gtm\.js/i },
  { name: "PostHog", category: "Analytics", pattern: /(us|eu|app)\.i\.posthog\.com|posthog\.init\(|app\.posthog\.com/i },
  { name: "Mixpanel", category: "Analytics", pattern: /cdn\.mxpnl\.com|mixpanel\.init\(/i },
  { name: "Plausible", category: "Analytics", pattern: /plausible\.io\/js/i },
  { name: "Hotjar", category: "Analytics", pattern: /static\.hotjar\.com/i },
  { name: "Microsoft Clarity", category: "Analytics", pattern: /clarity\.ms\/tag/i },
  { name: "Amplitude", category: "Analytics", pattern: /cdn\.amplitude\.com|amplitude\.getInstance\(/i },
  { name: "Segment", category: "Analytics", pattern: /cdn\.segment\.com\/analytics/i },
  { name: "Vercel Analytics", category: "Analytics", pattern: /\/_vercel\/insights/i },
  // Support
  { name: "Intercom", category: "Support chat", pattern: /widget\.intercom\.io|js\.intercomcdn\.com/i },
  { name: "Crisp", category: "Support chat", pattern: /client\.crisp\.chat/i },
  { name: "Tawk.to", category: "Support chat", pattern: /embed\.tawk\.to/i },
  { name: "HubSpot", category: "CRM", pattern: /js\.hs-scripts\.com|js\.hsforms\.net/i },
  { name: "Zendesk", category: "Support chat", pattern: /static\.zdassets\.com/i },
  // Auth / backend
  { name: "Supabase", category: "Database", pattern: /[a-z0-9]{20}\.supabase\.co/i },
  { name: "Firebase", category: "Database", pattern: /firebaseapp\.com|firebaseio\.com|gstatic\.com\/firebasejs/i },
  { name: "Clerk", category: "Auth", pattern: /clerk\.accounts\.dev|\.clerk\.com\/npm|clerk\.browser/i },
  { name: "Auth0", category: "Auth", pattern: /\.auth0\.com/i },
  // Hosting / CDN
  { name: "Vercel", category: "Hosting", pattern: /\/_next\/static|\.vercel\.app|\/_vercel\//i },
  { name: "Netlify", category: "Hosting", pattern: /\.netlify\.app|netlify-identity/i },
  { name: "Cloudflare", category: "Hosting", pattern: /cdnjs\.cloudflare\.com|\/cdn-cgi\/|challenges\.cloudflare\.com/i },
  { name: "Webflow", category: "Website builder", pattern: /assets\.website-files\.com|cdn\.prod\.website-files\.com|data-wf-page/i },
  { name: "Framer", category: "Website builder", pattern: /framerusercontent\.com|framer\.com\/m\//i },
  { name: "WordPress", category: "Website builder", pattern: /\/wp-content\/|\/wp-includes\//i },
  { name: "Wix", category: "Website builder", pattern: /static\.wixstatic\.com/i },
  // Frontend
  { name: "Next.js", category: "Frontend", pattern: /\/_next\/static|__NEXT_DATA__/i },
  { name: "Nuxt", category: "Frontend", pattern: /\/_nuxt\/|__NUXT__/i },
  { name: "Gatsby", category: "Frontend", pattern: /___gatsby/i },
  { name: "Tailwind CSS", category: "Frontend", pattern: /cdn\.tailwindcss\.com/i },
  // Email / marketing
  { name: "Mailchimp", category: "Email marketing", pattern: /list-manage\.com|chimpstatic\.com/i },
  { name: "ConvertKit", category: "Email marketing", pattern: /convertkit\.com\/(ck|forms)|f\.convertkit\.com/i },
  { name: "Beehiiv", category: "Email marketing", pattern: /embeds\.beehiiv\.com/i },
  // Video / scheduling / reviews
  { name: "Loom", category: "Video", pattern: /loom\.com\/(embed|share)/i },
  { name: "Wistia", category: "Video", pattern: /fast\.wistia\.(com|net)/i },
  { name: "YouTube embeds", category: "Video", pattern: /youtube(-nocookie)?\.com\/embed/i },
  { name: "Calendly", category: "Scheduling", pattern: /assets\.calendly\.com|calendly\.com\/[a-z0-9_-]+/i },
  { name: "Cal.com", category: "Scheduling", pattern: /app\.cal\.com|cal\.com\/embed/i },
  { name: "Senja", category: "Testimonials", pattern: /widget\.senja\.io/i },
  { name: "Testimonial.to", category: "Testimonials", pattern: /embed-v2\.testimonial\.to/i },
  { name: "Tally", category: "Forms", pattern: /tally\.so\/(widgets|embed|r\/)/i },
  { name: "Typeform", category: "Forms", pattern: /embed\.typeform\.com/i },
];

export function detectTechStack(html) {
  if (!html) return [];
  const found = [];
  const seen = new Set();
  for (const fp of FINGERPRINTS) {
    if (!seen.has(fp.name) && fp.pattern.test(html)) {
      seen.add(fp.name);
      found.push({ name: fp.name, category: fp.category, confidence: 0.95, source: "fingerprint" });
    }
  }
  return found;
}
