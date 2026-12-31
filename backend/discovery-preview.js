import express from "express";
import { scan } from "./services/discoveryScan.js";
import { isAllowedUrl } from "./services/netGuard.js";
// Local preview only. No onboarding, account creation or product writes.
const app = express();
let busy = false;
app.use(express.json({limit:"2kb"}));
app.post("/preview/scan", async (req, res) => {
  if (req.headers.origin !== "http://127.0.0.1:5186" || !req.is("application/json")) return res.sendStatus(403);
  const raw = String(req.body.url || "").trim();
  const url = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
  if (!isAllowedUrl(url)) return res.status(400).json({error:"Enter a public product website, like linear.app."});
  if (busy) return res.status(429).json({error:"A scan is running. Please try again shortly."});
  busy = true;
  try {
    const domain = new URL(url).hostname.replace(/^www\./,"");
    res.json(await scan(domain));
  } catch {
    res.status(502).json({error:"Scan unavailable. Please try again in a moment."});
  } finally {busy = false;}
});
app.listen(5016,"127.0.0.1");
