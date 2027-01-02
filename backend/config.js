/**
 * Single place where SoloSaaS reads its settings.
 *
 * Production: systemd sources the VM user's private ~/.bashrc before Node starts.
 * Keep exports above the non-interactive shell return.
 *
 * Local development: copy backend/.env.example to backend/.env (gitignored).
 * Local values never override variables already in the environment.
 */
import dotenv from "dotenv";
if (process.env.NODE_ENV?.trim() !== "production") dotenv.config();

function required(name) {
  const v = process.env[name];
  if (!v || !String(v).trim()) {
    console.error(`[config] Missing required setting ${name}. Add it to ~/.bashrc on the VM (or backend/.env locally).`);
    process.exit(1);
  }
  return String(v).trim();
}

function optional(name, fallback = "") {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : String(v).trim();
}

const isProd = optional("NODE_ENV", "development") === "production";

const codeVaultKey = required("CODE_VAULT_KEY");
if (!/^[0-9a-f]{64}$/i.test(codeVaultKey)) {
  console.error("[config] CODE_VAULT_KEY must be 64 hex characters (32 bytes). Generate one with: openssl rand -hex 32");
  process.exit(1);
}

const jwtSecret = required("JWT_SECRET");
if (jwtSecret.length < 32) {
  console.error("[config] JWT_SECRET must be at least 32 characters. Generate one with: openssl rand -hex 32");
  process.exit(1);
}

const config = {
  isProd,
  port: Number(optional("PORT", "5000")),
  // nginx proxies to the API, so it only needs to listen on localhost.
  host: optional("HOST", "127.0.0.1"),
  appUrl: optional("APP_URL", "https://solosaas.co"),

  mongoUri: required("MONGO_URI"),
  // Speeds up profiles and logos and buffers visitor events. The site works without it.
  redisUrl: optional("REDIS_URL", isProd ? "redis://127.0.0.1:6379" : ""),

  // Wallet top-ups / Founding Pass stay closed until a payment provider is connected.
  paymentsEnabled: optional("PAYMENTS_ENABLED") === "on",
  ads:{
    live:optional("ADS_MODE")==="live",
    enabled:optional("ADS_ENABLED")==="on",
    payments:optional("ADS_PAYMENTS_ENABLED")==="on",
    key:optional("RZP_KEY_ID"),
    secret:optional("RZP_KEY_SECRET"),
    webhook:optional("RZP_WEBHOOK_SECRET")
  },
  // SoloSaaS Pro: one monthly Razorpay plan for India and one for everywhere else. It uses the same keys and mode as ads, and needs ads to be on.
  pro:{
    enabled:optional("PRO_ENABLED")==="on",
    plans:{USD:optional("RZP_PRO_PLAN_USD"),INR:optional("RZP_PRO_PLAN_INR")}
  },

  jwtSecret,
  codeVaultKey,

  // Credit Pool: founders earn credits when their seats are claimed and spend them on any tool.
  // Balances may dip to the floor (so a new founder can claim first) and seats pause at the ceiling.
  pool: {
    enabled: optional("POOL_ENABLED", "on") === "on",
    floorCents: Number(optional("POOL_FLOOR", "-200")) * 100,
    ceilingCents: Number(optional("POOL_CEILING", "300")) * 100,
  },

  vertex: {
    project: optional("VERTEX_PROJECT", optional("GOOGLE_CLOUD_PROJECT")),
    // Current Gemini models are served from the "global" location.
    location: optional("VERTEX_LOCATION", "global"),
    model: optional("GEMINI_MODEL", "gemini-3.8-flash"),
    // Local development only: a token from `gcloud auth print-access-token`.
    // On the VM the attached service account is used (needs the cloud-platform scope).
    accessToken: optional("VERTEX_ACCESS_TOKEN"),
  },

  // Outgoing mail (Zoho Mail on solosaas.co). Without SMTP_PASS, mails are printed to the log instead of sent.
  mail: {
    host: optional("SMTP_HOST", "smtp.zoho.in"),
    port: Number(optional("SMTP_PORT", "465")),
    user: optional("SMTP_USER"),
    pass: optional("SMTP_PASS"),
    from: optional("MAIL_FROM"),
  },

  // Swap-proposal emails go out from their own mailbox (same Zoho server).
  // Seat confirmations to founders ("we got your seats", "your seats were reviewed") come from
  // their own mailbox. Without CONFIRMATION_MAIL_PASS they fall back to the default sender.
  confirmationMail: {
    user: optional("CONFIRMATION_MAIL_USER", "confirmation@solosaas.co"),
    pass: optional("CONFIRMATION_MAIL_PASS"),
    from: optional("CONFIRMATION_MAIL_FROM", "SoloSaaS <confirmation@solosaas.co>"),
  },

  // Tells makers about new comments and reviews. Off until both are set (deploy/set-community-mail.sh).
  // Private Google Cloud Storage bucket for pictures in conversations. Empty turns them off.
  imageBucket: optional("MESSAGE_IMAGE_BUCKET", isProd ? "solosaas-message-images" : ""),

  communityMail: {
    user: optional("COMMUNITY_MAIL_USER"),
    pass: optional("COMMUNITY_MAIL_PASS"),
    from: optional("COMMUNITY_MAIL_FROM", `SoloSaaS <${optional("COMMUNITY_MAIL_USER")}>`),
  },

  // Where "new seats to review" alerts go.
  adminAlertEmail: optional("ADMIN_ALERT_EMAIL", "hi@solosaas.co"),

  proposalsMail: {
    user: optional("PROPOSALS_MAIL_USER"),
    pass: optional("PROPOSALS_MAIL_PASS"),
    from: optional("PROPOSALS_MAIL_FROM"),
  },
};

export default config;
