import cron from "node-cron";
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

import Trade from "./models/Trade.js";
import Startup from "./models/Startup.js";
import Ban from "./models/Ban.js";

const MONGO_URI =
  process.env.MONGO_URI ||
  "";

async function checkDeadlines() {
  const now = new Date();

  // 1. Expire invites older than 7 days
  const expiredInvites = await Trade.find({
    state: "invited",
    "deadlines.inviteBy": { $lt: now },
  });
  for (const t of expiredInvites) {
    t.state = "cancelled";
    t.history.push({ state: "cancelled_expired_invite", at: now });
    await t.save();
    console.log(`[worker] Expired invite for trade: ${t._id}`);
  }

  // 2. Cancel trades after 72h code submission clock lapses
  const expiredCodes = await Trade.find({
    state: "codes_in",
    "deadlines.codeBy": { $lt: now },
  });
  for (const t of expiredCodes) {
    t.state = "cancelled";
    // Delete submitted code for privacy
    t.sides.from.codeEnc = "";
    t.sides.to.codeEnc = "";
    t.history.push({ state: "cancelled_code_timeout", at: now });
    await t.save();
    console.log(`[worker] Cancelled trade due to 72h code timeout: ${t._id}`);
  }

  // 3. Auto-complete Revealed trades after 48h report window
  const autoCompletes = await Trade.find({
    state: "revealed",
    "deadlines.reportBy": { $lt: now },
  });
  for (const t of autoCompletes) {
    t.state = "done";
    t.history.push({ state: "done", at: now });
    await t.save();

    await Startup.findByIdAndUpdate(t.fromStartup, {
      $inc: { "stats.completed": 1, "stats.valid": 1 },
      $set: { freeSwapsLeft: 0 },
    });
    await Startup.findByIdAndUpdate(t.toStartup, {
      $inc: { "stats.completed": 1, "stats.valid": 1 },
      $set: { freeSwapsLeft: 0 },
    });
    console.log(`[worker] Auto-completed trade: ${t._id}`);
  }

  // 4. Ban if 24h cure runs out on disputed trades
  const lapsedDisputes = await Trade.find({
    state: "disputed",
    "deadlines.cureBy": { $lt: now },
  });
  for (const t of lapsedDisputes) {
    t.state = "banned";
    t.history.push({ state: "banned_failed_to_cure", at: now });
    await t.save();

    // Ban the offending startup
    const offenderId = t.report.by.toString() === t.fromStartup.toString() ? t.toStartup : t.fromStartup;
    const offender = await Startup.findById(offenderId);
    if (offender) {
      offender.status = "banned";
      await offender.save();
      await Ban.create({
        kind: "domain",
        value: offender.domain,
        reason: "Failed to cure invalid barter code within 24 hours",
        tradeId: t._id,
      });
      console.log(`[worker] Banned domain ${offender.domain} for uncured invalid code`);
    }
  }
}

// Connect and schedule jobs
mongoose.connect(MONGO_URI).then(() => {
  console.log("[worker] Background worker connected to MongoDB");

  // Every 5 minutes: trade deadlines & state transitions
  cron.schedule("*/5 * * * *", () => {
    checkDeadlines().catch(console.error);
  });

  // Run on startup
  checkDeadlines().catch(console.error);
});
