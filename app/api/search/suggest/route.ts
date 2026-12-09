import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { toTsQuery } from "@/lib/data/deals";

/** Typeahead: up to 6 live deal titles + 3 categories. Public, read-only, short cache. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  const ts = toTsQuery(q);
  if (!ts || q.length < 2) return NextResponse.json({ deals: [], categories: [] });
  const like = `%${q.replace(/[%_\\]/g, "")}%`;
  const [deals, categories] = await Promise.all([
    prisma.$queryRaw<{ slug: string; title: string; percent: number; color: string }[]>(Prisma.sql`
      SELECT l."slug", l."title", t."percent", t."color"
      FROM "Listing" l JOIN "DiscountTier" t ON t."id" = l."approvedTierId" JOIN "User" u ON u."id" = l."sellerId"
      WHERE l."status" = 'LIVE' AND u."status" = 'ACTIVE'
        AND (to_tsvector('simple', coalesce(l."title",'') || ' ' || coalesce(l."brand",'') || ' ' || coalesce(l."description",'')) @@ to_tsquery('simple', ${ts}) OR l."title" ILIKE ${like})
      ORDER BY (l."title" ILIKE ${q.replace(/[%_\\]/g, "") + "%"}) DESC, l."views" DESC
      LIMIT 6`),
    prisma.category.findMany({
      where: { active: true, OR: [{ name: { contains: q, mode: "insensitive" } }, { nameBn: { contains: q } }] },
      select: { slug: true, name: true, nameBn: true, icon: true },
      take: 3,
    }),
  ]);
  return NextResponse.json({ deals, categories }, { headers: { "Cache-Control": "public, max-age=30" } });
}
