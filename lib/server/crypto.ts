import "server-only";
import crypto from "node:crypto";

/**
 * AES-256-GCM encryption for connection secrets.
 * The key is derived (SHA-256) from the LABEL_ENC_KEY env var so any
 * passphrase length works. Provide a strong LABEL_ENC_KEY in production.
 */

const ALGO = "aes-256-gcm";
const ENV_KEY = "LABEL_ENC_KEY";

function getKey(): Buffer {
  const seed = process.env[ENV_KEY] || "label-print-dev-key-please-change";
  return crypto.createHash("sha256").update(seed).digest();
}

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const enc = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString(
    "base64"
  )}`;
}

export function decrypt(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid ciphertext");
  }
  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const data = Buffer.from(parts[3], "base64");
  const decipher = crypto.createDecipheriv(ALGO, getKey(), iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(data), decipher.final()]);
  return dec.toString("utf8");
}

export function isEncrypted(value: string | undefined): boolean {
  return !!value && value.startsWith("v1:");
}
