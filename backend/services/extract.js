import { GoogleGenAI } from "@google/genai";
import { GoogleAuth } from "google-auth-library";
import config from "../config.js";

let genaiClient = null;

async function getGenAI() {
  if (genaiClient) return genaiClient;
  try {
    const project = config.vertex.project;
    if (!project) throw new Error("VERTEX_PROJECT is not set");
    // Using default credentials on GCP VM or application default
    genaiClient = new GoogleGenAI({
      vertexAI: {
        project,
        location: config.vertex.location,
      },
    });
    return genaiClient;
  } catch (err) {
    console.warn("[extract] Vertex AI init fallback:", err.message);
    return null;
  }
}

/**
 * Extract structured startup profile using Gemini
 */
export async function extractStartupProfile({ domain, homeMarkdown, pricingMarkdown, rawHtml }) {
  const defaultProfile = {
    name: domain.split(".")[0].toUpperCase(),
    tagline: `Modern SaaS for founders and developers`,
    description: `Automated platform built for scaling businesses.`,
    logoUrl: `https://logo.clearbit.com/${domain}`,
    favicon: `https://${domain}/favicon.ico`,
    screenshots: [],
    audience: "Early-stage SaaS founders, indie hackers, and engineering teams",
    icp: ["SaaS Founders", "Indie Developers", "Product Marketers"],
    category: "Developer Tools",
    offers: ["Developer Tools", "Automation"],
    needs: ["Analytics", "SEO", "Customer Support"],
    chosenNeeds: ["Analytics", "Customer Support"],
    plans: [
      { name: "Starter", monthlyPrice: 0, yearlyPrice: 0, currency: "USD", features: ["Basic features"] },
      { name: "Pro", monthlyPrice: 29, yearlyPrice: 290, currency: "USD", features: ["Full access", "API", "Priority support"] }
    ],
    proPrice: { monthly: 29, currency: "USD" },
    socials: { website: `https://${domain}` },
  };

  try {
    const ai = await getGenAI();
    if (!ai) return defaultProfile;

    const prompt = `Analyze this startup's website content for domain "${domain}".
HOMEPAGE CONTENT:
${(homeMarkdown || "").slice(0, 5000)}

PRICING CONTENT:
${(pricingMarkdown || "").slice(0, 4000)}

Return a STRICT JSON object with these exact keys:
{
  "name": "Exact brand name of the startup",
  "tagline": "Punchy tagline (12 words or fewer)",
  "description": "Clear explanation of what it does (35 words or fewer)",
  "audience": "Target audience (e.g. B2B SaaS founders, e-commerce stores)",
  "icp": ["3 specific target roles"],
  "category": "Primary SaaS category (e.g. Video, Analytics, Developer Tools, Marketing, AI, Security)",
  "offers": ["2 to 4 categories of value this product provides to buyers"],
  "needs": ["2 to 4 categories of tools this startup likely needs to run or grow, e.g. Analytics, Email Marketing, Customer Support, Demo Video, SEO"],
  "plans": [
    {
      "name": "Plan name (e.g. Pro, Growth)",
      "monthlyPrice": 29,
      "yearlyPrice": 290,
      "currency": "USD",
      "features": ["feature 1", "feature 2"]
    }
  ],
  "proPrice": {
    "monthly": 29,
    "currency": "USD"
  }
}
Note: "proPrice" must be the lowest paid tier suitable for a solo founder (no seat minimums).`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text?.trim() || "";
    if (text) {
      const parsed = JSON.parse(text);
      return {
        ...defaultProfile,
        ...parsed,
        name: parsed.name || defaultProfile.name,
        proPrice: parsed.proPrice || { monthly: 29, currency: "USD" },
      };
    }
  } catch (err) {
    console.error("[extract] Gemini extraction error, returning smart default:", err.message);
  }

  return defaultProfile;
}
