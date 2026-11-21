import config from "./config.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import onboardRoutes from "./routes/onboard.js";
import startupRoutes from "./routes/startups.js";
import matchRoutes from "./routes/matches.js";
import tradeRoutes from "./routes/trades.js";
import walletRoutes from "./routes/wallet.js";
import adminRoutes from "./routes/admin.js";
import poolRoutes from "./routes/pool.js";

const app = express();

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
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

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
app.use("/api/admin", adminRoutes);
app.use("/api/pool", poolRoutes);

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
