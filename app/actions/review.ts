"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { notify } from "@/lib/notify";

const schema = z.object({ orderId: z.string().max(40), rating: z.coerce.number().int().min(1).max(5), text: z.string().trim().max(1000).optional() });

/** After an order is completed, its buyer can rate the seller once (1–5 stars + text). */
export async function submitReviewAction(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "rating_required" };
  const order = await prisma.order.findUnique({ where: { id: p.data.orderId }, select: { id: true, code: true, buyerId: true, sellerId: true, status: true, review: { select: { id: true } } } });
  if (!order || order.buyerId !== user.id) return { ok: false, error: "not_found" };
  if (order.status !== "COMPLETED") return { ok: false, error: "not_completed" };
  if (order.review) return { ok: false, error: "already_reviewed" };
  await prisma.$transaction(async (tx) => {
    await tx.review.create({ data: { orderId: order.id, sellerId: order.sellerId, buyerId: user.id, rating: p.data.rating, text: p.data.text || null } });
    const agg = await tx.review.aggregate({ where: { sellerId: order.sellerId }, _avg: { rating: true }, _count: true });
    await tx.user.update({ where: { id: order.sellerId }, data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count } });
  });
  await notify(order.sellerId, {
    type: "review_new",
    title: { en: `New ${p.data.rating}★ review`, bn: `নতুন ${p.data.rating}★ রিভিউ` },
    body: { en: `For order ${order.code}.`, bn: `অর্ডার ${order.code} এর জন্য।` },
    link: "/dashboard/reviews-received",
  });
  revalidatePath("/[locale]", "layout");
  return { ok: true };
}
