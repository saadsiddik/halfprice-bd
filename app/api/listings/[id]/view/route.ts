import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

/** View counter (feeds "Trending"). Client pings once per browser session; the seller's own views don't count. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/.test(id)) return new NextResponse(null, { status: 204 });
  const user = await getCurrentUser();
  await prisma.listing.updateMany({ where: { id, status: "LIVE", ...(user ? { sellerId: { not: user.id } } : {}) }, data: { views: { increment: 1 } } });
  return new NextResponse(null, { status: 204 });
}
