import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { orderWhere, toCsv } from "@/lib/data/admin-tables";

/** CSV of the filtered order table (admins only). Capped at 20,000 rows. */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const rows = await prisma.order.findMany({
    where: orderWhere(sp), orderBy: { createdAt: "desc" }, take: 20000,
    include: { seller: { select: { name: true } }, items: { select: { titleSnapshot: true, qty: true } } },
  });
  const csv = toCsv(
    ["code", "created_at", "status", "payment_method", "payment_status", "buyer_name", "buyer_phone", "district", "seller", "items", "subtotal", "delivery", "total", "commission", "tracking", "cancel_reason"],
    rows.map((o) => [o.code, o.createdAt.toISOString(), o.status, o.paymentMethod, o.paymentStatus, o.name, o.phone, o.district, o.seller.name, o.items.map((i) => `${i.titleSnapshot} x${i.qty}`).join("; "), o.subtotal, o.deliveryCharge, o.total, o.commission, o.trackingNumber, o.cancelReason]),
  );
  await audit(session.user.id, "export.orders", "Export", "orders", null, { rows: rows.length, filters: sp });
  return new NextResponse(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
