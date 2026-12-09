import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { sweepListings } from "@/lib/listings";
import type { DealQuery } from "@/lib/deal-query";
import type { DealCardData, DealPage } from "@/lib/deal-types";

export type { DealCardData, DealPage };

const PAGE_SIZE = 24;
const VERIFIED_SCORE = 80;

// ---------------------------------------------------------------- cursor (keyset paging)

function encodeCursor(values: (string | number)[]) {
  return Buffer.from(JSON.stringify(values)).toString("base64url");
}
function decodeCursor(c: string | null | undefined): (string | number)[] | null {
  if (!c || c.length > 300) return null;
  try {
    const v = JSON.parse(Buffer.from(c, "base64url").toString());
    return Array.isArray(v) && v.every((x) => typeof x === "string" || typeof x === "number") ? v : null;
  } catch {
    return null;
  }
}

/** "iphone 13 pro" → "iphone:* & 13:* & pro:*" (prefix match, AND). Strips tsquery syntax. */
export function toTsQuery(q: string) {
  const terms = q
    .toLowerCase()
    .replace(/[&|!():*<>'"\\]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
  return terms.length ? terms.map((t) => `${t}:*`).join(" & ") : null;
}

const SEARCH_DOC = Prisma.sql`to_tsvector('simple', coalesce(l."title",'') || ' ' || coalesce(l."brand",'') || ' ' || coalesce(l."description",''))`;

/** Category slug → ids of it and its children. */
async function categoryIds(slug: string) {
  const cat = await prisma.category.findFirst({ where: { slug, active: true }, select: { id: true, children: { where: { active: true }, select: { id: true } } } });
  return cat ? [cat.id, ...cat.children.map((c) => c.id)] : [];
}

/** WHERE clause for live, public deals matching the query. */
async function whereFor(q: DealQuery) {
  const parts: Prisma.Sql[] = [Prisma.sql`l."status" = 'LIVE'`, Prisma.sql`u."status" = 'ACTIVE'`, Prisma.sql`l."approvedTierId" IS NOT NULL`];
  const ts = q.q ? toTsQuery(q.q) : null;
  if (ts) parts.push(Prisma.sql`(${SEARCH_DOC} @@ to_tsquery('simple', ${ts}) OR l."title" ILIKE ${"%" + q.q!.replace(/[%_\\]/g, "") + "%"})`);
  if (q.tier) parts.push(Prisma.sql`t."percent" = ${q.tier}`);
  if (q.category) {
    const ids = await categoryIds(q.category);
    parts.push(ids.length ? Prisma.sql`l."categoryId" IN (${Prisma.join(ids)})` : Prisma.sql`FALSE`);
  }
  if (q.division) parts.push(Prisma.sql`l."division" = ${q.division}`);
  if (q.district) parts.push(Prisma.sql`l."district" = ${q.district}`);
  if (q.condition) parts.push(Prisma.sql`l."condition" = ${q.condition}`);
  if (q.min !== undefined) parts.push(Prisma.sql`l."offerPrice" >= ${q.min}`);
  if (q.max !== undefined) parts.push(Prisma.sql`l."offerPrice" <= ${q.max}`);
  for (const [key, value] of Object.entries(q.attrs)) {
    const m = key.match(/^(a|n)_([a-z0-9]+?)(?:_(min|max))?$/);
    if (!m) continue;
    const [, kind, attrId, bound] = m;
    if (kind === "a") {
      parts.push(Prisma.sql`EXISTS (SELECT 1 FROM "ListingAttributeValue" v WHERE v."listingId" = l."id" AND v."attributeId" = ${attrId} AND lower(v."value") = lower(${value}))`);
    } else {
      const n = Number(value);
      if (!Number.isFinite(n)) continue;
      const cmp = bound === "min" ? Prisma.sql`>=` : Prisma.sql`<=`;
      parts.push(Prisma.sql`EXISTS (SELECT 1 FROM "ListingAttributeValue" v WHERE v."listingId" = l."id" AND v."attributeId" = ${attrId} AND v."value" ~ '^[0-9]+(\\.[0-9]+)?$' AND v."value"::numeric ${cmp} ${n})`);
    }
  }
  return { where: Prisma.join(parts, " AND "), ts };
}

const FROM = Prisma.sql`FROM "Listing" l JOIN "DiscountTier" t ON t."id" = l."approvedTierId" JOIN "User" u ON u."id" = l."sellerId"`;

/**
 * One page of deals. Keyset paging per sort (stable under inserts, no OFFSET scans):
 * - recommended: Verified Sellers first (spec: ranking boost), then text relevance, then newest
 * - newest · discount (tier, then real %) · price_asc
 */
export async function findDeals(q: DealQuery, cursor?: string | null, limit = PAGE_SIZE): Promise<DealPage> {
  await sweepListings();
  const { where, ts } = await whereFor(q);
  const c = decodeCursor(cursor);
  const boost = Prisma.sql`(CASE WHEN u."profileScore" >= ${VERIFIED_SCORE} THEN 1 ELSE 0 END)`;
  const rank = ts ? Prisma.sql`(ts_rank(${SEARCH_DOC}, to_tsquery('simple', ${ts})) * 1000)::int` : Prisma.sql`(0::int)`;
  const approved = Prisma.sql`coalesce(l."approvedAt", l."createdAt")`;

  let select: Prisma.Sql, order: Prisma.Sql, after: Prisma.Sql = Prisma.sql`TRUE`;
  switch (q.sort) {
    case "newest":
      select = Prisma.sql`l."id", extract(epoch from ${approved})::float8 AS k1`;
      order = Prisma.sql`${approved} DESC, l."id" DESC`;
      if (c?.length === 2) after = Prisma.sql`(extract(epoch from ${approved})::float8, l."id") < (${Number(c[0])}::float8, ${String(c[1])})`;
      break;
    case "discount":
      select = Prisma.sql`l."id", t."percent" AS k1, l."realDiscount" AS k2`;
      order = Prisma.sql`t."percent" DESC, l."realDiscount" DESC, l."id" DESC`;
      if (c?.length === 3) after = Prisma.sql`(t."percent", l."realDiscount", l."id") < (${Number(c[0])}, ${Number(c[1])}, ${String(c[2])})`;
      break;
    case "price_asc":
      select = Prisma.sql`l."id", l."offerPrice" AS k1`;
      order = Prisma.sql`l."offerPrice" ASC, l."id" ASC`;
      if (c?.length === 2) after = Prisma.sql`(l."offerPrice", l."id") > (${Number(c[0])}, ${String(c[1])})`;
      break;
    default:
      select = Prisma.sql`l."id", ${boost} AS k1, ${rank} AS k2, extract(epoch from ${approved})::float8 AS k3`;
      order = Prisma.sql`${boost} DESC, ${rank} DESC, ${approved} DESC, l."id" DESC`;
      if (c?.length === 4) after = Prisma.sql`(${boost}, ${rank}, extract(epoch from ${approved})::float8, l."id") < (${Number(c[0])}, ${Number(c[1])}, ${Number(c[2])}::float8, ${String(c[3])})`;
  }

  const rows = await prisma.$queryRaw<{ id: string; k1: number; k2?: number; k3?: number }[]>(
    Prisma.sql`SELECT ${select} ${FROM} WHERE ${where} AND ${after} ORDER BY ${order} LIMIT ${limit + 1}`,
  );
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > limit && last
      ? encodeCursor([last.k1, ...(last.k2 !== undefined ? [Number(last.k2)] : []), ...(last.k3 !== undefined ? [Number(last.k3)] : []), last.id].map((v) => (typeof v === "bigint" ? Number(v) : v)))
      : null;
  return { items: await cardsFor(page.map((r) => r.id)), nextCursor };
}

export async function countDeals(q: DealQuery) {
  const { where } = await whereFor(q);
  const [row] = await prisma.$queryRaw<{ n: bigint }[]>(Prisma.sql`SELECT count(*) AS n ${FROM} WHERE ${where}`);
  return Number(row?.n ?? 0);
}

/** Load card data for ids, keeping their order. */
export async function cardsFor(ids: string[]): Promise<DealCardData[]> {
  if (!ids.length) return [];
  const rows = await prisma.listing.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, slug: true, title: true, offerPrice: true, originalPrice: true, verifiedOriginalPrice: true, district: true,
      images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
      approvedTier: { select: { percent: true, color: true } },
      seller: { select: { profileScore: true } },
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    if (!r || !r.approvedTier) return [];
    return [{
      id: r.id, slug: r.slug, title: r.title, offerPrice: r.offerPrice, originalPrice: r.verifiedOriginalPrice ?? r.originalPrice,
      district: r.district, cover: r.images[0]?.url ?? null, tier: r.approvedTier, verifiedSeller: r.seller.profileScore >= VERIFIED_SCORE,
    }];
  });
}

/** Trending = most viewed live deals approved in the last 30 days. */
export async function trendingDeals(limit = 8) {
  await sweepListings();
  const since = new Date(Date.now() - 30 * 86400_000);
  const rows = await prisma.listing.findMany({
    where: { status: "LIVE", approvedTierId: { not: null }, seller: { status: "ACTIVE" }, approvedAt: { gte: since } },
    orderBy: [{ views: "desc" }, { approvedAt: "desc" }],
    take: limit,
    select: { id: true },
  });
  return cardsFor(rows.map((r) => r.id));
}

/** Similar = same category (then same parent category), closest tier first. */
export async function similarDeals(listing: { id: string; categoryId: string; tierPercent: number }, limit = 8) {
  const cat = await prisma.category.findUnique({ where: { id: listing.categoryId }, select: { parentId: true } });
  const ids = cat?.parentId ? (await prisma.category.findMany({ where: { parentId: cat.parentId }, select: { id: true } })).map((c) => c.id) : [listing.categoryId];
  const rows = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT l."id" ${FROM}
    WHERE l."status" = 'LIVE' AND u."status" = 'ACTIVE' AND l."id" <> ${listing.id} AND l."categoryId" IN (${Prisma.join(ids)})
    ORDER BY (l."categoryId" = ${listing.categoryId}) DESC, abs(t."percent" - ${listing.tierPercent}) ASC, l."approvedAt" DESC
    LIMIT ${limit}`);
  return cardsFor(rows.map((r) => r.id));
}

/** Top Verified Sellers for the home page. */
export async function topSellers(limit = 6) {
  return prisma.user.findMany({
    where: { status: "ACTIVE", profileScore: { gte: VERIFIED_SCORE }, listings: { some: { status: "LIVE" } } },
    orderBy: [{ profileScore: "desc" }, { ratingAvg: "desc" }],
    take: limit,
    select: { id: true, name: true, avatarUrl: true, profileScore: true, district: true, _count: { select: { listings: { where: { status: "LIVE" } } } } },
  });
}

/** Live deal counts per tier (for the tier bar). */
export async function tierCounts() {
  const rows = await prisma.$queryRaw<{ percent: number; n: bigint }[]>(
    Prisma.sql`SELECT t."percent", count(*) AS n ${FROM} WHERE l."status" = 'LIVE' AND u."status" = 'ACTIVE' GROUP BY t."percent"`,
  );
  return Object.fromEntries(rows.map((r) => [r.percent, Number(r.n)])) as Record<number, number>;
}

/** Ids of these listings the user has wishlisted. */
export async function wishlistedIds(userId: string | undefined, ids: string[]) {
  if (!userId || !ids.length) return [];
  const rows = await prisma.wishlist.findMany({ where: { userId, listingId: { in: ids } }, select: { listingId: true } });
  return rows.map((r) => r.listingId);
}

/** Deals matching a saved search that went live after `since` (newest first). */
export async function newMatches(q: DealQuery, since: Date, limit = 5) {
  const { where } = await whereFor(q);
  const rows = await prisma.$queryRaw<{ id: string; title: string; n: bigint }[]>(
    Prisma.sql`SELECT l."id", l."title", count(*) OVER () AS n ${FROM} WHERE ${where} AND l."approvedAt" > ${since} ORDER BY l."approvedAt" DESC LIMIT ${limit}`,
  );
  return { count: Number(rows[0]?.n ?? 0), titles: rows.map((r) => r.title) };
}
