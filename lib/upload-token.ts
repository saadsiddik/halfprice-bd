import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Uploads happen before the listing is saved, so there is no DB row yet.
 * The upload action returns the key plus a signature bound to the uploader;
 * the save action only accepts keys signed for the same user. This stops a
 * seller from attaching someone else's photo by guessing or copying its key.
 */
const secret = () => process.env.AUTH_SECRET || "dev-secret";

export function signUpload(userId: string, key: string) {
  return createHmac("sha256", secret()).update(`upload:${userId}:${key}`).digest("hex").slice(0, 32);
}

export function verifyUpload(userId: string, key: string, sig: string | undefined) {
  if (!sig) return false;
  const want = Buffer.from(signUpload(userId, key));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}
