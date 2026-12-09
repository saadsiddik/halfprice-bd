"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { OrderError, TRANSITIONS, transition, reviewManualPayment, type Actor, type TransitionKey } from "@/lib/orders";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Buyer / seller / admin moves an order. The actor is decided from the session, never from input. */
export async function orderAction(orderId: string, key: TransitionKey, extra: { reason?: string; tracking?: string } = {}): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  if (typeof orderId !== "string" || !(key in TRANSITIONS)) return { ok: false, error: "invalid" };
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { buyerId: true, sellerId: true } });
  if (!order) return { ok: false, error: "not_found" };
  const rule = TRANSITIONS[key];
  const actor: Actor | null =
    order.sellerId === user.id && (rule.by as Actor[]).includes("seller") ? "seller"
    : order.buyerId === user.id && (rule.by as Actor[]).includes("buyer") ? "buyer"
    : user.role === "ADMIN" && (rule.by as Actor[]).includes("staff") ? "staff"
    : null;
  if (!actor) return { ok: false, error: "not_allowed" };
  try {
    await transition(orderId, key, actor, user.id, { reason: typeof extra.reason === "string" ? extra.reason : undefined, tracking: typeof extra.tracking === "string" ? extra.tracking : undefined });
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.code };
    throw e;
  }
  revalidatePath("/[locale]", "layout");
  return { ok: true };
}

export async function manualPaymentAction(checkoutId: string, approve: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  try {
    await reviewManualPayment(String(checkoutId), !!approve, { id: user.id, staff: user.role === "ADMIN" });
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.code };
    throw e;
  }
  revalidatePath("/[locale]", "layout");
  return { ok: true };
}
