import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import Startup from "./models/Startup.js";
import Match from "./models/Match.js";
import { computeBilateralMatch } from "./services/match.js";

const MONGO_URI =
  process.env.MONGO_URI ||
  "";

const SEED_STARTUPS = [
  {
    domain: "clipo.app",
    name: "Clipo",
    slug: "clipo",
    verified: true,
    tagline: "High-converting product demo videos for launching on X and Product Hunt",
    description: "Transforms your product features into studio-quality motion demo videos in minutes.",
    logoUrl: "https://heyclipo.online/favicon.ico",
    category: "Video & Media",
    offers: ["Demo Video", "Launch Content", "Marketing"],
    needs: ["AI Visibility", "Analytics", "Customer Support"],
    chosenNeeds: ["AI Visibility", "Analytics"],
    proPrice: { monthly: 29, currency: "USD" },
    stats: { completed: 14, valid: 14, reported: 0 },
    plans: [
      { name: "Starter", monthlyPrice: 0, yearlyPrice: 0, currency: "USD", features: ["1 video/month"] },
      { name: "Pro", monthlyPrice: 29, yearlyPrice: 290, currency: "USD", features: ["Unlimited videos", "4K export", "Custom branding"] }
    ]
  },
  {
    domain: "citecheck.co",
    name: "CiteCheck",
    slug: "citecheck",
    verified: true,
    tagline: "Track and optimize your SaaS visibility across Perplexity, ChatGPT and Claude",
    description: "Automated generative engine optimization that alerts you whenever LLMs recommend your competitors.",
    logoUrl: "https://citecheck.co/favicon.ico",
    category: "AI & SEO",
    offers: ["AI Visibility", "SEO", "Analytics"],
    needs: ["Demo Video", "Launch Content", "Customer Support"],
    chosenNeeds: ["Demo Video", "Launch Content"],
    proPrice: { monthly: 49, currency: "USD" },
    stats: { completed: 9, valid: 9, reported: 0 },
    plans: [
      { name: "Pro", monthlyPrice: 49, yearlyPrice: 490, currency: "USD", features: ["Daily LLM scanning", "Competitor alerts", "Prompt ranking"] }
    ]
  },
  {
    domain: "feedping.co",
    name: "FeedPing",
    slug: "feedping",
    verified: true,
    tagline: "In-app feature request boards and changelog widgets for indie SaaS",
    description: "Turn user feedback into public roadmaps and announce product updates directly inside your app.",
    logoUrl: "https://feedping.co/favicon.ico",
    category: "Customer Support",
    offers: ["Customer Support", "Feedback", "Changelog"],
    needs: ["Demo Video", "Marketing", "AI Visibility"],
    chosenNeeds: ["Demo Video", "AI Visibility"],
    proPrice: { monthly: 19, currency: "USD" },
    stats: { completed: 6, valid: 6, reported: 0 },
    plans: [
      { name: "Pro", monthlyPrice: 19, yearlyPrice: 190, currency: "USD", features: ["Unlimited feedback boards", "Custom domain", "Discord/Slack alerts"] }
    ]
  },
  {
    domain: "supastack.io",
    name: "SupaStack",
    slug: "supastack",
    verified: true,
    tagline: "Instant serverless PostgreSQL with automated backups and Edge caching",
    description: "High-performance database layer tailored for solo founders building fast fullstack apps.",
    logoUrl: "https://supastack.io/favicon.ico",
    category: "Developer Tools",
    offers: ["Database", "Hosting", "Backend"],
    needs: ["Demo Video", "Launch Content", "SEO"],
    chosenNeeds: ["Demo Video", "SEO"],
    proPrice: { monthly: 25, currency: "USD" },
    stats: { completed: 11, valid: 11, reported: 0 },
    plans: [
      { name: "Pro", monthlyPrice: 25, yearlyPrice: 250, currency: "USD", features: ["10GB storage", "Dedicated compute", "Daily snapshots"] }
    ]
  }
];

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to Solosaas MongoDB");

  for (const s of SEED_STARTUPS) {
    const doc = await Startup.findOneAndUpdate(
      { domain: s.domain },
      { ...s, status: "active", scannedAt: new Date() },
      { upsert: true, new: true }
    );
    console.log(`Seeded startup: ${doc.name} (${doc.domain})`);
  }

  // Generate pairwise matches
  const all = await Startup.find({ status: "active" });
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const { score, fitAB, fitBA, why, chips } = computeBilateralMatch(a, b);
      await Match.findOneAndUpdate(
        { a: a._id, b: b._id },
        { score, fitAB, fitBA, why, chips },
        { upsert: true }
      );
      console.log(`Match computed: ${a.name} <-> ${b.name} (Score: ${score})`);
    }
  }

  console.log("Seeding complete!");
  await mongoose.disconnect();
}

seed().catch(console.error);
