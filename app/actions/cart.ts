"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { MAX_QTY } from "@/lib/orders";

export type CartResult = { ok: true; count: number } | { ok: false; error: "login" | "unavailable" | "own_listing" | "out_of_stock" | "suspended" };

// Not exported: everything exported from a "use server" file is callable by anyone.
async function cartCount(userId: string) {
  const r = await prisma.cartItem.aggregate({ where: { userId }, _sum: { qty: true } });
  return r._sum.qty ?? 0;
}

/** Add (or top up) a live deal. Stock and ownership are checked here and again at checkout. */
export async function addToCartAction(listingId: string, qty = 1): Promise<CartResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  if (user.status !== "ACTIVE") return { ok: false, error: "suspended" };
  if (typeof listingId !== "string" || listingId.length > 40) return { ok: false, error: "unavailable" };
  const l = await prisma.listing.findFirst({ where: { id: listingId, status: "LIVE", seller: { status: "ACTIVE" } }, select: { sellerId: true, stock: true } });
  if (!l) return { ok: false, error: "unavailable" };
  if (l.sellerId === user.id) return { ok: false, error: "own_listing" };
  const existing = await prisma.cartItem.findUnique({ where: { userId_listingId: { userId: user.id, listingId } } });
  const want = Math.min(MAX_QTY, (existing?.qty ?? 0) + Math.max(1, Math.floor(Number(qty) || 1)));
  if (want > l.stock) return { ok: false, error: "out_of_stock" };
  await prisma.cartItem.upsert({ where: { userId_listingId: { userId: user.id, listingId } }, create: { userId: user.id, listingId, qty: want }, update: { qty: want } });
  revalidatePath("/[locale]", "layout");
  return { ok: true, count: await cartCount(user.id) };
}

export async function setCartQtyAction(listingId: string, qty: number) {
  const user = await getCurrentUser();
  if (!user || typeof listingId !== "string") return;
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n < 1) await prisma.cartItem.deleteMany({ where: { userId: user.id, listingId } });
  else {
    const l = await prisma.listing.findUnique({ where: { id: listingId }, select: { stock: true } });
    await prisma.cartItem.updateMany({ where: { userId: user.id, listingId }, data: { qty: Math.max(1, Math.min(n, MAX_QTY, l?.stock ?? 1)) } });
  }
  revalidatePath("/[locale]", "layout");
}

export async function removeFromCartAction(listingId: string) {
  return setCartQtyAction(listingId, 0);
}
