/**
 * Single place where Solo Barter reads its settings.
 *
 * Production (solosaas-vm): every value comes from `export NAME=...` lines in
 * ~/.bashrc. deploy/vm-deploy.sh loads them and starts pm2 with --update-env,
 * the same way the Clipo VM works. No secret ever lives in the repo.
 *
 * Local development: copy backend/.env.example to backend/.env (gitignored).
 * `dotenv/config` is imported first so .env is loaded before any other module
 * reads process.env. It never overrides variables that are already set.
 */
import "dotenv/config";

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

  jwtSecret,
  codeVaultKey,

  vertex: {
    project: optional("VERTEX_PROJECT", optional("GOOGLE_CLOUD_PROJECT")),
    location: optional("VERTEX_LOCATION", "us-central1"),
  },

  // Outgoing mail (Google Workspace on solosaas.co). Without SMTP_PASS, mails are printed to the log instead of sent.
  mail: {
    host: optional("SMTP_HOST", "smtp.gmail.com"),
    port: Number(optional("SMTP_PORT", "465")),
    user: optional("SMTP_USER"),
    pass: optional("SMTP_PASS"),
    from: optional("MAIL_FROM"),
  },
};

export default config;
