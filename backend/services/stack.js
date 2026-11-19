const FINGERPRINTS = [
  { name: "Stripe", category: "Payments", pattern: /js\.stripe\.com|stripe\.js|stripe/i },
  { name: "Razorpay", category: "Payments", pattern: /checkout\.razorpay\.com|razorpay/i },
  { name: "Lemon Squeezy", category: "Payments", pattern: /lemonsqueezy/i },
  { name: "Paddle", category: "Payments", pattern: /paddle\.js|cdn\.paddle\.com/i },
  { name: "PostHog", category: "Analytics", pattern: /app\.posthog\.com|posthog/i },
  { name: "Google Analytics", category: "Analytics", pattern: /googletagmanager\.com|google-analytics/i },
  { name: "Mixpanel", category: "Analytics", pattern: /mixpanel/i },
  { name: "Intercom", category: "Support", pattern: /widget\.intercom\.io|intercom/i },
  { name: "Crisp", category: "Support", pattern: /client\.crisp\.chat/i },
  { name: "Supabase", category: "Database", pattern: /supabase\.co/i },
  { name: "Firebase", category: "Database", pattern: /firebase/i },
  { name: "MongoDB", category: "Database", pattern: /mongodb/i },
  { name: "Vercel", category: "Hosting", pattern: /vercel/i },
  { name: "Cloudflare", category: "Hosting", pattern: /cloudflare/i },
  { name: "AWS", category: "Hosting", pattern: /aws|amazonaws/i },
  { name: "Tailwind CSS", category: "Frontend", pattern: /tailwindcss/i },
  { name: "React", category: "Frontend", pattern: /react/i },
  { name: "Next.js", category: "Frontend", pattern: /_next\/static/i },
  { name: "OpenAI", category: "AI", pattern: /openai/i },
  { name: "Resend", category: "Email", pattern: /resend/i },
  { name: "Sendgrid", category: "Email", pattern: /sendgrid/i },
  { name: "Clipo", category: "Video", pattern: /clipo/i },
  { name: "Loom", category: "Video", pattern: /loom/i },
];

export function detectTechStack(htmlText) {
  if (!htmlText) return [];
  const detected = [];
  const seen = new Set();

  for (const fp of FINGERPRINTS) {
    if (fp.pattern.test(htmlText)) {
      if (!seen.has(fp.name)) {
        seen.add(fp.name);
        detected.push({
          name: fp.name,
          category: fp.category,
          confidence: 0.95,
          source: "fingerprint",
        });
      }
    }
  }

  return detected;
}
