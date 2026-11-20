import mongoose from "mongoose";
const { Schema } = mongoose;

const TradeSchema = new Schema(
  {
    fromStartup: { type: Schema.Types.ObjectId, ref: "Startup", required: true },
    toStartup: { type: Schema.Types.ObjectId, ref: "Startup", required: true },
    state: {
      type: String,
      enum: [
        "invited",
        "accepted",
        "fee_cleared",
        "codes_in",
        "revealed",
        "done",
        "cancelled",
        "disputed",
        "banned",
      ],
      default: "invited",
    },
    terms: {
      daysEach: { type: Number, default: 90 },
      monthsFrom: { type: Number, default: 3 }, // how long the proposer gives their plan
      monthsTo: { type: Number, default: 3 }, // how long the partner gives theirs
      valueFrom: { type: Number, default: 0 },
      valueTo: { type: Number, default: 0 },
      feeFrom: { type: Number, default: 0 },
      feeTo: { type: Number, default: 0 },
      freeFrom: { type: Boolean, default: false },
      freeTo: { type: Boolean, default: false },
      // The real plans picked when proposing (planFrom = what the proposer gives, planTo = what the partner gives).
      planFrom: {
        name: { type: String, default: "" },
        monthlyPrice: { type: Number, default: null },
        currency: { type: String, default: "USD" },
      },
      planTo: {
        name: { type: String, default: "" },
        monthlyPrice: { type: Number, default: null },
        currency: { type: String, default: "USD" },
      },
    },
    pitch: { type: String, default: "" },
    sides: {
      from: {
        codeEnc: { type: String, default: "" },
        iv: { type: String, default: "" },
        tag: { type: String, default: "" },
        redeemUrl: { type: String, default: "" },
        confirmed: { type: Boolean, default: false },
        submittedAt: { type: Date, default: null },
      },
      to: {
        codeEnc: { type: String, default: "" },
        iv: { type: String, default: "" },
        tag: { type: String, default: "" },
        redeemUrl: { type: String, default: "" },
        confirmed: { type: Boolean, default: false },
        submittedAt: { type: Date, default: null },
      },
    },
    deadlines: {
      inviteBy: { type: Date }, // 7 days from invite
      codeBy: { type: Date },   // 72 hours from first code submission
      reportBy: { type: Date }, // 48 hours from dual reveal
      cureBy: { type: Date },   // 24 hours from report
    },
    revealedAt: { type: Date, default: null },
    report: {
      by: { type: Schema.Types.ObjectId, ref: "Startup", default: null },
      reason: { type: String, default: "" },
      note: { type: String, default: "" },
      at: { type: Date, default: null },
      curedAt: { type: Date, default: null },
      replacedAt: { type: Date, default: null },
    },
    history: [
      {
        state: { type: String, required: true },
        at: { type: Date, default: Date.now },
        by: { type: String, default: "system" },
      },
    ],
  },
  { timestamps: true }
);

TradeSchema.index({ state: 1 });
TradeSchema.index({ fromStartup: 1, toStartup: 1 });
TradeSchema.index({ "deadlines.codeBy": 1 });
TradeSchema.index({ "deadlines.reportBy": 1 });

export default mongoose.models.Trade || mongoose.model("Trade", TradeSchema);
