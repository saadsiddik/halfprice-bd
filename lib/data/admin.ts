import "server-only";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type Range = "day" | "week" | "month";
export const RANGES: Record<Range, { unit: string; n: number }> = {
  day: { unit: "day", n: 30 }, week: { unit: "week", n: 12 }, month: { unit: "month", n: 12 },
};
export type Point = { t: string; v: number };

/** Buckets in Asia/Dhaka time, oldest first, zero-filled. */
function buckets(range: Range) {
  const { unit, n } = RANGES[range];
  return prisma.$queryRaw<{ b: Date }[]>`
    SELECT generate_series(
      date_trunc(${unit}, (now() AT TIME ZONE 'Asia/Dhaka')) - (${n - 1}::int * ('1 ' || ${unit})::interval),
      date_trunc(${unit}, (now() AT TIME ZONE 'Asia/Dhaka')),
      ('1 ' || ${unit})::interval) AS b`;
}
const key = (d: Date) => d.toISOString().slice(0, 10);

async function series(range: Range, sql: (unit: string, since: Date) => Promise<{ b: Date; v: bigint | number | null }[]>) {
  const bs = await buckets(range);
  const rows = await sql(RANGES[range].unit, bs[0].b);
  const m = new Map(rows.map((r) => [key(r.b), Number(r.v ?? 0)]));
  return bs.map(({ b }) => ({ t: key(b), v: m.get(key(b)) ?? 0 }));
}

const local = Prisma.sql`AT TIME ZONE 'Asia/Dhaka'`;

export async function dashboardSeries(range: Range) {
  const [users, orders, gmv, revenue] = await Promise.all([
    series(range, (u, since) => prisma.$queryRaw`SELECT date_trunc(${u}, "createdAt" ${local}) b, count(*) v FROM "User" WHERE ("createdAt" ${local}) >= ${since} GROUP BY 1`),
    series(range, (u, since) => prisma.$queryRaw`SELECT date_trunc(${u}, "createdAt" ${local}) b, count(*) v FROM "Order" WHERE ("createdAt" ${local}) >= ${since} GROUP BY 1`),
    series(range, (u, since) => prisma.$queryRaw`SELECT date_trunc(${u}, "createdAt" ${local}) b, sum(total) v FROM "Order" WHERE ("createdAt" ${local}) >= ${since} AND status NOT IN ('CANCELLED','RETURNED','REFUNDED') GROUP BY 1`),
    // platform revenue = commission on completed orders, by completion date
    series(range, (u, since) => prisma.$queryRaw`SELECT date_trunc(${u}, "completedAt" ${local}) b, sum(commission) v FROM "Order" WHERE status = 'COMPLETED' AND ("completedAt" ${local}) >= ${since} GROUP BY 1`),
  ]);
  return { users, orders, gmv, revenue };
}

export async function topCategories(since: Date) {
  const rows = await prisma.$queryRaw<{ id: string; name: string; nameBn: string; gmv: bigint; orders: bigint }[]>`
    SELECT c.id, c.name, c."nameBn", sum(i."priceSnapshot" * i.qty) gmv, count(DISTINCT o.id) orders
    FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId" JOIN "Listing" l ON l.id = i."listingId"
    JOIN "Category" sub ON sub.id = l."categoryId" JOIN "Category" c ON c.id = coalesce(sub."parentId", sub.id)
    WHERE o."createdAt" >= ${since} AND o.status NOT IN ('CANCELLED','RETURNED','REFUNDED')
    GROUP BY c.id ORDER BY gmv DESC LIMIT 8`;
  return rows.map((r) => ({ ...r, gmv: Number(r.gmv), orders: Number(r.orders) }));
}

/** Decisions per moderator and average minutes from submission to decision. */
export async function moderatorWorkload(since: Date) {
  const rows = await prisma.$queryRaw<{ id: string; name: string | null; role: string; decisions: bigint; avg_min: number | null }[]>`
    SELECT u.id, u.name, u.role, count(a.id) decisions,
      avg(EXTRACT(EPOCH FROM (a."createdAt" - l."submittedAt")) / 60) FILTER (WHERE a.action IN ('approve','approve_new_tier','reject','request_changes') AND l."submittedAt" IS NOT NULL AND a."createdAt" > l."submittedAt") avg_min
    FROM "User" u LEFT JOIN "ModerationAction" a ON a."moderatorId" = u.id AND a."createdAt" >= ${since}
    LEFT JOIN "Listing" l ON l.id = a."listingId"
    WHERE u.role IN ('MODERATOR','ADMIN')
    GROUP BY u.id ORDER BY decisions DESC`;
  return rows.map((r) => ({ ...r, decisions: Number(r.decisions), avgMin: r.avg_min == null ? null : Math.round(Number(r.avg_min)) }));
}
