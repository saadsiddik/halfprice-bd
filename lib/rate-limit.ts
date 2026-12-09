import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

/**
 * Fixed-window counters in Postgres (cPanel has no Redis, and Passenger may run several
 * Node processes, so in-memory counters wouldn't be shared).
 */
export async function hit(key: string, windowSec: number) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowSec * 1000);
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN ${resetAt} ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  if (Math.random() < 0.01) void prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }).catch(() => {});
  return rows[0]?.count ?? 1;
}

/** Current count in the window, without counting this call. */
export async function peek(key: string) {
  const r = await prisma.rateLimit.findUnique({ where: { key } });
  return r && r.resetAt > new Date() ? r.count : 0;
}

export async function reset(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } });
}

/** Count this call; true if it's over the limit. Keys ending in ":local" (IP unknown) are never limited,
 *  so a proxy that hides visitor IPs can't lock everyone out together. */
export async function limited(key: string, limit: number, windowSec: number) {
  if (key.endsWith(":local")) return false;
  return (await hit(key, windowSec)) > limit;
}

export function ipFrom(h: Headers) {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
}
export async function clientIp() {
  return ipFrom(await headers());
}

export const LOGIN_FAILS_PER_ID = 5;   // per account, per 15 minutes
export const LOGIN_FAILS_PER_IP = 30;  // per IP, per 15 minutes
export const LOGIN_WINDOW = 15 * 60;
