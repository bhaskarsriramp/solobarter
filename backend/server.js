import config from "./config.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import authRoutes, {requireAuth} from "./routes/auth.js";
import onboardRoutes from "./routes/onboard.js";
import startupRoutes from "./routes/startups.js";
import matchRoutes from "./routes/matches.js";
import tradeRoutes from "./routes/trades.js";
import walletRoutes from "./routes/wallet.js";
import adminRoutes from "./routes/admin.js";
import poolRoutes, { MAX_MONTHS } from "./routes/pool.js";
import billingRoutes from "./routes/billing.js";
import adminPanelRoutes from "./routes/adminPanel.js";
import adminOutreachRoutes from "./routes/adminOutreach.js";
import waitlistRoutes from "./routes/waitlist.js";
import adminWaitlistRoutes from "./routes/adminWaitlist.js";
import adminDmRoutes from "./routes/adminDms.js";
import activityRoutes from "./routes/activity.js";
import { REPORT_HOURS, CURE_HOURS } from "./services/claims.js";

const app = express();
app.disable("x-powered-by");
// nginx sits in front: req.ip is the visitor's address it forwards (used to pick ₹ or $).
app.set("trust proxy", 1);

// Middleware
app.use(
  cors({
    origin: [
      "https://solosaas.co",
      "https://www.solosaas.co",
      "http://localhost:5173",
      "http://localhost:3000",
      "http://127.0.0.1:5173",
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(cookieParser());

/**
 * Plain values only: a request whose body or query has keys starting with "$" (database query
 * syntax such as {"$ne": null}) is refused, so no field can be turned into a query operator.
 */
function hasOperatorKeys(v, depth = 0) {
  if (!v || typeof v !== "object" || depth > 20) return false;
  for (const k of Object.keys(v)) {
    if (k.startsWith("$")) return true;
    if (hasOperatorKeys(v[k], depth + 1)) return true;
  }
  return false;
}
app.use((req, res, next) => {
  if (hasOperatorKeys(req.body) || hasOperatorKeys(req.query)) return res.status(400).json({ error: "Invalid request." });
  next();
});

// Health Check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "solobarter-api",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    dbStatus: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

// Mount Routes
app.use("/api/auth", authRoutes);
app.use("/api/onboard", onboardRoutes);
app.use("/api/startups", startupRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/trades", tradeRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/admin/outreach", requireAuth, adminOutreachRoutes);
app.use("/api/admin/waitlist", adminWaitlistRoutes);
app.use("/api/admin/dms", adminDmRoutes);
app.use("/api/waitlist", waitlistRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin", adminPanelRoutes);
app.use("/api/activity", activityRoutes);
// Public: the Credit Pool rules as configured, so the Terms page always states what the server enforces.
app.get("/api/pool/rules", (req, res) => {
  res.json({
    enabled: config.pool.enabled,
    floor: config.pool.floorCents / 100,
    ceiling: config.pool.ceilingCents / 100,
    reportHours: REPORT_HOURS,
    cureHours: CURE_HOURS,
    minMonths: 1,
    maxMonths: MAX_MONTHS,
    feesEnabled: config.paymentsEnabled,
  });
});
app.use("/api/pool", poolRoutes);
app.use("/api/billing", billingRoutes);

// Database Connection
mongoose
  .connect(config.mongoUri)
  .then(() => {
    console.log(`[mongo] Connected to MongoDB database: ${mongoose.connection.name}`);
    app.listen(config.port, config.host, () => {
      console.log(`[server] SoloSaaS API listening on ${config.host}:${config.port}`);
    });
  })
  .catch((err) => {
    console.error("[mongo] Database connection failed:", err.message);
    process.exit(1);
  });

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("[server] SIGTERM received, draining connections...");
  await mongoose.disconnect();
  process.exit(0);
});
