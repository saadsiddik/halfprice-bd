import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { listingWhere, toCsv } from "@/lib/data/admin-tables";

/** CSV of the filtered listing table (admins only; proxy also gates /api/admin). Capped at 20,000 rows. */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const rows = await prisma.listing.findMany({
    where: listingWhere(sp), orderBy: { createdAt: "desc" }, take: 20000,
    include: { seller: { select: { name: true, phone: true } }, category: { select: { name: true } }, approvedTier: { select: { percent: true } }, claimedTier: { select: { percent: true } } },
  });
  const csv = toCsv(
    ["id", "slug", "title", "seller", "seller_phone", "category", "status", "original_price", "offer_price", "real_discount", "claimed_tier", "approved_tier", "stock", "district", "views", "created_at", "approved_at"],
    rows.map((l) => [l.id, l.slug, l.title, l.seller.name, l.seller.phone, l.category.name, l.status, l.originalPrice, l.offerPrice, l.realDiscount, l.claimedTier.percent, l.approvedTier?.percent, l.stock, l.district, l.views, l.createdAt.toISOString(), l.approvedAt?.toISOString()]),
  );
  await audit(session.user.id, "export.listings", "Export", "listings", null, { rows: rows.length, filters: sp });
  return new NextResponse(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="listings-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
