import crypto from "crypto";
import config from "../config.js";

const ALGORITHM = "aes-256-gcm";
const VAULT_KEY = Buffer.from(config.codeVaultKey, "hex");

/**
 * Encrypt coupon code at rest using AES-256-GCM with a random IV.
 * Raw coupon code is never stored in plaintext in the database.
 */
export function encryptCode(plainCode) {
  if (!plainCode) return { codeEnc: "", iv: "", tag: "" };
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, VAULT_KEY, iv);
  let enc = cipher.update(String(plainCode).trim(), "utf8", "hex");
  enc += cipher.final("hex");
  const tag = cipher.getAuthTag().toString("hex");
  return {
    codeEnc: enc,
    iv: iv.toString("hex"),
    tag,
  };
}

/**
 * Decrypt coupon code on simultaneous reveal or for authorized admin view.
 */
export function decryptCode({ codeEnc, iv, tag }) {
  if (!codeEnc || !iv || !tag) return "";
  try {
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      VAULT_KEY,
      Buffer.from(iv, "hex")
    );
    decipher.setAuthTag(Buffer.from(tag, "hex"));
    let dec = decipher.update(codeEnc, "hex", "utf8");
    dec += decipher.final("utf8");
    return dec;
  } catch (err) {
    console.error("[crypto] Failed to decrypt coupon code:", err.message);
    return "";
  }
}
