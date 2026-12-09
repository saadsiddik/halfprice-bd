import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

/**
 * SMS / email / payment keys. Admin can save them in System settings, stored encrypted
 * (AES-256-GCM, key derived from AUTH_SECRET) in Setting "integrations". A saved value wins;
 * the environment variable of the same name is the fallback. Never sent to the browser.
 */
export const INTEGRATION_KEYS = [
  "SMS_PROVIDER", "BULKSMSBD_API_KEY", "BULKSMSBD_SENDER_ID",
  "EMAIL_PROVIDER", "EMAIL_FROM", "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "RESEND_API_KEY",
  "PAYMENT_PROVIDER", "SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD", "SSLCOMMERZ_SANDBOX", "MANUAL_PAYMENT_NUMBERS",
] as const;
export type IntegrationKey = (typeof INTEGRATION_KEYS)[number];
/** Values never shown back in the admin form (only "saved"). */
export const SECRET_KEYS: IntegrationKey[] = ["BULKSMSBD_API_KEY", "SMTP_PASS", "RESEND_API_KEY", "SSLCOMMERZ_STORE_PASSWORD"];

const ROW = "integrations";
const key = () => createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}:integrations:v1`).digest();

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}
export function decrypt(blob: string): string | null {
  try {
    const [v, iv, tag, data] = blob.split(".");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null; // AUTH_SECRET changed: the value has to be saved again
  }
}

let cache: Partial<Record<IntegrationKey, string>> = {};
let loadedAt = 0;
let loading: Promise<void> | null = null;

/** Refresh the decrypted cache (at most every 30 s). Await it before reading keys in a request. */
export async function loadIntegrations(force = false) {
  if (!force && Date.now() - loadedAt < 30_000) return;
  loading ??= (async () => {
    try {
      const row = await prisma.setting.findUnique({ where: { key: ROW } });
      const stored = (row?.value ?? {}) as Record<string, string>;
      const next: typeof cache = {};
      for (const k of INTEGRATION_KEYS) if (stored[k]) { const v = decrypt(stored[k]); if (v) next[k] = v; }
      cache = next;
      loadedAt = Date.now();
    } catch {
      /* DB down: keep the last values */
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** Saved value, else environment variable, else "". Call loadIntegrations() first in the request. */
export function conf(name: IntegrationKey): string {
  if (Date.now() - loadedAt > 30_000) void loadIntegrations();
  return (cache[name] ?? process.env[name] ?? "").trim();
}

/** What the admin form shows: plain values for non-secrets, only "saved"/"from .env" for secrets. */
export async function integrationStatus() {
  const row = await prisma.setting.findUnique({ where: { key: ROW } });
  const stored = (row?.value ?? {}) as Record<string, string>;
  return INTEGRATION_KEYS.map((k) => {
    const saved = stored[k] ? decrypt(stored[k]) : null;
    const secret = SECRET_KEYS.includes(k);
    return { key: k, secret, saved: saved != null, value: secret ? "" : (saved ?? ""), fromEnv: !!process.env[k] && saved == null };
  });
}

/** Save changed values. Empty string clears a saved value (falls back to .env). Secrets left blank keep their old value. */
export async function saveIntegrations(values: Partial<Record<IntegrationKey, string>>, clear: IntegrationKey[] = []) {
  const row = await prisma.setting.findUnique({ where: { key: ROW } });
  const stored = { ...((row?.value ?? {}) as Record<string, string>) };
  for (const k of INTEGRATION_KEYS) {
    if (clear.includes(k)) { delete stored[k]; continue; }
    const v = values[k];
    if (v === undefined) continue;
    if (SECRET_KEYS.includes(k) && v === "") continue;
    if (v === "") delete stored[k]; else stored[k] = encrypt(v.slice(0, 500));
  }
  await prisma.setting.upsert({ where: { key: ROW }, create: { key: ROW, value: stored }, update: { value: stored } });
  await loadIntegrations(true);
  return Object.keys(stored);
}
