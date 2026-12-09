"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { parseDealQuery } from "@/lib/deal-query";
import { findDeals, wishlistedIds, type DealPage } from "@/lib/data/deals";

/** Next page for infinite scroll. The query string is re-parsed and re-validated here, never trusted. */
export async function loadMoreDeals(queryString: string, cursor: string): Promise<DealPage & { wished: string[] }> {
  if (typeof queryString !== "string" || typeof cursor !== "string" || queryString.length > 2000) return { items: [], nextCursor: null, wished: [] };
  const query = parseDealQuery(Object.fromEntries(new URLSearchParams(queryString)));
  const [page, user] = await Promise.all([findDeals(query, cursor), getCurrentUser()]);
  return { ...page, wished: await wishlistedIds(user?.id, page.items.map((d) => d.id)) };
}

export type WishResult = { ok: true; wished: boolean } | { ok: false; reason: "login" | "not_found" };

/** Add/remove a live deal from the user's wishlist. */
export async function toggleWishlistAction(listingId: string): Promise<WishResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "login" };
  if (typeof listingId !== "string" || listingId.length > 40) return { ok: false, reason: "not_found" };
  const key = { userId_listingId: { userId: user.id, listingId } };
  const existing = await prisma.wishlist.findUnique({ where: key });
  if (existing) {
    await prisma.wishlist.delete({ where: key });
    return { ok: true, wished: false };
  }
  const live = await prisma.listing.count({ where: { id: listingId, status: "LIVE" } });
  if (!live) return { ok: false, reason: "not_found" };
  await prisma.wishlist.upsert({ where: key, create: { userId: user.id, listingId }, update: {} });
  return { ok: true, wished: true };
}
