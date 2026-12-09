import "server-only";
import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { Prisma, type OrderStatus, type PaymentMethod } from "@/lib/generated/prisma/client";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { recalculateProfileScore } from "@/lib/score";
import { onlineProvider, manualNumbers } from "@/lib/payments";

/** Days after delivery before an order completes by itself (spec: 3 days with no complaint). */
export const AUTO_COMPLETE_DAYS = 3;
/** Unpaid online checkouts release their stock after this long. */
export const ONLINE_PAY_WINDOW_MIN = 30;
/** Manual bKash/Nagad: buyer must submit a TrxID within this many hours. */
export const MANUAL_PAY_WINDOW_H = 24;
export const MAX_QTY = 10;
/** COD is switched off for a phone with this many buyer-cancelled COD orders in 30 days (fraud flag). */
export const COD_CANCEL_LIMIT = 3;

export type OrderLine = { listingId: string; qty: number };
export type ShipTo = { name: string; phone: string; division: string; district: string; area: string; address: string; note?: string };

export class OrderError extends Error {
  constructor(public code: string, public listingId?: string) {
    super(code);
  }
}

/** Unambiguous code like HP-261209-7KQ3M (no 0/O/1/I). */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function makeCode(prefix = "HP") {
  const d = new Date();
  const date = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${prefix}-${date}-${rand}`;
}

/** One parcel per seller: the highest delivery charge among its items, inside or outside Dhaka. */
export function deliveryCharge(district: string, items: { deliveryInsideDhaka: number; deliveryOutsideDhaka: number }[]) {
  const inside = district === "Dhaka";
  return Math.max(0, ...items.map((i) => (inside ? i.deliveryInsideDhaka : i.deliveryOutsideDhaka)));
}

/** Methods every item in the cart allows, intersected with what the site has configured. */
export function allowedMethods(items: { allowCod: boolean; allowAdvance: boolean }[]): PaymentMethod[] {
  const out: PaymentMethod[] = [];
  if (items.every((i) => i.allowCod)) out.push("COD");
  if (items.every((i) => i.allowAdvance)) {
    if (onlineProvider()) out.push("ONLINE");
    if (manualNumbers()) out.push("MANUAL_MFS");
  }
  return out;
}

/** First COD order needs a phone OTP — unless the buyer already had a COD order delivered, or ships to their own verified phone. */
export async function needsCodOtp(buyer: { id: string; phone: string | null; phoneVerifiedAt: Date | null }, phone: string) {
  if (buyer.phone && buyer.phoneVerifiedAt && buyer.phone === phone) return false;
  const done = await prisma.order.count({ where: { buyerId: buyer.id, paymentMethod: "COD", status: { in: ["DELIVERED", "COMPLETED"] } } });
  return done === 0;
}

/** Fraud flag: many buyer-cancelled COD orders from one phone → COD blocked for 30 days. */
export async function codBlocked(phone: string) {
  const since = new Date(Date.now() - 30 * 86400_000);
  const n = await prisma.orderEvent.count({
    where: { status: "CANCELLED", createdAt: { gte: since }, note: { startsWith: "buyer:" }, order: { phone, paymentMethod: "COD" } },
  });
  return n >= COD_CANCEL_LIMIT;
}

/**
 * Place orders from cart lines. Everything is re-checked on the server inside one transaction:
 * listing is LIVE, seller active and not the buyer, payment method allowed, stock available
 * (decremented with a guarded update so two buyers can't take the last item).
 * Prices and tiers are copied into OrderItem. Returns the checkout code and order codes.
 */
export async function placeOrders(buyerId: string, lines: OrderLine[], ship: ShipTo, method: PaymentMethod, opts: { clearCart: boolean }) {
  if (!lines.length) throw new OrderError("empty");
  const merged = new Map<string, number>();
  for (const l of lines) merged.set(l.listingId, Math.min(MAX_QTY, (merged.get(l.listingId) ?? 0) + Math.max(1, Math.floor(l.qty))));

  const result = await prisma.$transaction(async (tx) => {
    const listings = await tx.listing.findMany({
      where: { id: { in: [...merged.keys()] } },
      include: { approvedTier: true, category: { select: { commissionPercent: true } }, seller: { select: { id: true, status: true } } },
    });
    for (const id of merged.keys()) {
      const l = listings.find((x) => x.id === id);
      if (!l || l.status !== "LIVE" || !l.approvedTier || l.seller.status !== "ACTIVE") throw new OrderError("unavailable", id);
      if (l.sellerId === buyerId) throw new OrderError("own_listing", id);
      if (l.stock < merged.get(id)!) throw new OrderError("out_of_stock", id);
    }
    if (!allowedMethods(listings).includes(method)) throw new OrderError("method_not_allowed");

    // guarded stock decrement
    for (const l of listings) {
      const qty = merged.get(l.id)!;
      const r = await tx.listing.updateMany({ where: { id: l.id, status: "LIVE", stock: { gte: qty } }, data: { stock: { decrement: qty } } });
      if (r.count !== 1) throw new OrderError("out_of_stock", l.id);
      await tx.listing.updateMany({ where: { id: l.id, stock: { lte: 0 } }, data: { status: "SOLD_OUT" } });
    }

    const bySeller = new Map<string, typeof listings>();
    for (const l of listings) bySeller.set(l.sellerId, [...(bySeller.get(l.sellerId) ?? []), l]);

    const groups = [...bySeller.entries()].map(([sellerId, items]) => {
      const subtotal = items.reduce((s, l) => s + l.offerPrice * merged.get(l.id)!, 0);
      const commission = items.reduce((s, l) => s + Math.floor((l.offerPrice * merged.get(l.id)! * (l.category.commissionPercent ?? 0)) / 100), 0);
      const delivery = deliveryCharge(ship.district, items);
      return { sellerId, items, subtotal, commission, delivery, total: subtotal + delivery };
    });
    const amount = groups.reduce((s, g) => s + g.total, 0);

    const provider = method === "COD" ? "cod" : method === "MANUAL_MFS" ? "manual" : onlineProvider()!.name;
    const checkout = await tx.checkout.create({
      data: { code: makeCode("PAY"), buyerId, method, amount, provider, status: method === "COD" ? "cod" : "pending" },
    });

    const orders = [];
    for (const g of groups) {
      const order = await tx.order.create({
        data: {
          code: makeCode(), buyerId, sellerId: g.sellerId, checkoutId: checkout.id, paymentMethod: method,
          paymentStatus: method === "COD" ? "cod" : "pending",
          name: ship.name, phone: ship.phone, division: ship.division, district: ship.district, area: ship.area, address: ship.address, note: ship.note || null,
          subtotal: g.subtotal, deliveryCharge: g.delivery, total: g.total, commission: g.commission,
          items: { create: g.items.map((l) => ({ listingId: l.id, titleSnapshot: l.title, priceSnapshot: l.offerPrice, tierSnapshot: l.approvedTier!.percent, qty: merged.get(l.id)! })) },
          events: { create: { status: "PLACED", byUserId: buyerId } },
        },
        select: { id: true, code: true, sellerId: true, total: true },
      });
      orders.push(order);
    }
    if (opts.clearCart) await tx.cartItem.deleteMany({ where: { userId: buyerId, listingId: { in: [...merged.keys()] } } });
    return { checkout, orders };
  });

  // COD orders are real right away; advance orders tell the seller once paid.
  if (method === "COD") for (const o of result.orders) await notifyNewOrder(o);
  return result;
}

async function notifyNewOrder(o: { code: string; sellerId: string; total: number }) {
  await notify(o.sellerId, {
    type: "order_new",
    title: { en: `New order ${o.code}`, bn: `নতুন অর্ডার ${o.code}` },
    body: { en: `৳${o.total}. Confirm it from Orders received.`, bn: `৳${o.total}। "প্রাপ্ত অর্ডার" থেকে কনফার্ম করুন।` },
    link: `/order/${o.code}`, sms: true, email: true,
  });
}

// ---------------------------------------------------------------- status changes

export type Actor = "buyer" | "seller" | "staff" | "system";
type Rule = { from: OrderStatus[]; to: OrderStatus; by: Actor[]; reason?: "required" | "optional" };

/** Every allowed transition. Anything not listed here is refused. */
export const TRANSITIONS = {
  confirm: { from: ["PLACED"], to: "CONFIRMED", by: ["seller"] },
  ship: { from: ["CONFIRMED"], to: "SHIPPED", by: ["seller"] },
  deliver: { from: ["SHIPPED"], to: "DELIVERED", by: ["seller"] },
  complete: { from: ["DELIVERED"], to: "COMPLETED", by: ["buyer", "system"] },
  buyer_cancel: { from: ["PLACED"], to: "CANCELLED", by: ["buyer", "system"], reason: "optional" },
  seller_cancel: { from: ["PLACED", "CONFIRMED"], to: "CANCELLED", by: ["seller", "staff"], reason: "required" },
  request_return: { from: ["DELIVERED"], to: "RETURN_REQUESTED", by: ["buyer"], reason: "required" },
  accept_return: { from: ["RETURN_REQUESTED"], to: "RETURNED", by: ["seller", "staff"] },
  decline_return: { from: ["RETURN_REQUESTED"], to: "DELIVERED", by: ["seller"], reason: "required" },
} satisfies Record<string, Rule>;
export type TransitionKey = keyof typeof TRANSITIONS;

const STATUS_TEXT: Record<OrderStatus, { en: string; bn: string }> = {
  PLACED: { en: "placed", bn: "দেওয়া হয়েছে" },
  CONFIRMED: { en: "confirmed by the seller", bn: "বিক্রেতা কনফার্ম করেছেন" },
  SHIPPED: { en: "shipped", bn: "পাঠানো হয়েছে" },
  DELIVERED: { en: "delivered", bn: "ডেলিভারি হয়েছে" },
  COMPLETED: { en: "completed", bn: "সম্পন্ন" },
  CANCELLED: { en: "cancelled", bn: "বাতিল" },
  RETURN_REQUESTED: { en: "return requested", bn: "ফেরতের অনুরোধ" },
  RETURNED: { en: "returned", bn: "ফেরত হয়েছে" },
  REFUNDED: { en: "refunded", bn: "টাকা ফেরত হয়েছে" },
};

/**
 * Move an order along. Guarded by `updateMany where status = from`, so a double click
 * or two people acting at once can't apply a transition twice.
 */
export async function transition(orderId: string, key: TransitionKey, actor: Actor, userId: string | null, extra: { reason?: string; tracking?: string } = {}) {
  const rule: Rule = TRANSITIONS[key];
  if (!rule.by.includes(actor)) throw new OrderError("not_allowed");
  const reason = extra.reason?.trim().slice(0, 500) || undefined;
  if (rule.reason === "required" && !reason) throw new OrderError("reason_required");

  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) throw new OrderError("not_found");
  if (!rule.from.includes(order.status)) throw new OrderError("wrong_status");
  if (key === "confirm" && !["cod", "paid"].includes(order.paymentStatus)) throw new OrderError("not_paid");
  if (key === "request_return" && order.deliveredAt && Date.now() - order.deliveredAt.getTime() > AUTO_COMPLETE_DAYS * 86400_000) throw new OrderError("return_window_over");

  const now = new Date();
  const data: Prisma.OrderUpdateManyMutationInput = { status: rule.to };
  if (key === "ship" && extra.tracking) data.trackingNumber = extra.tracking.trim().slice(0, 60);
  if (key === "deliver") {
    data.deliveredAt = now;
    if (order.paymentMethod === "COD") { data.paymentStatus = "paid"; data.paidAt = now; }
  }
  if (key === "complete") data.completedAt = now;
  if (rule.to === "CANCELLED") data.cancelReason = reason ?? null;
  const restock = rule.to === "CANCELLED" || rule.to === "RETURNED";
  if (restock && order.paymentStatus === "paid" && order.paymentMethod !== "COD") data.paymentStatus = "refund_due";
  if (rule.to === "CANCELLED" && ["pending", "submitted"].includes(order.paymentStatus)) data.paymentStatus = "void";

  const done = await prisma.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: order.id, status: order.status }, data });
    if (r.count !== 1) return false;
    const note = rule.to === "CANCELLED" ? `${actor}:${reason ?? ""}` : (reason ?? (key === "ship" && extra.tracking ? `tracking: ${extra.tracking}` : null));
    await tx.orderEvent.create({ data: { orderId: order.id, status: rule.to, byUserId: userId, note } });
    if (restock) {
      for (const it of order.items) {
        await tx.listing.update({ where: { id: it.listingId }, data: { stock: { increment: it.qty } } });
        await tx.listing.updateMany({ where: { id: it.listingId, status: "SOLD_OUT", stock: { gt: 0 } }, data: { status: "LIVE" } });
      }
    }
    if (actor === "staff" && userId) await audit(userId, `order.${key}`, "Order", order.id, { status: order.status }, { status: rule.to, reason }, tx);
    return true;
  });
  if (!done) throw new OrderError("wrong_status");

  if (rule.to === "COMPLETED") await recalculateProfileScore(order.sellerId);
  // tell the other side (both, for system/staff actions)
  const t = STATUS_TEXT[rule.to];
  const targets = actor === "buyer" ? [order.sellerId] : actor === "seller" ? [order.buyerId] : [order.buyerId, order.sellerId];
  for (const uid of targets) {
    await notify(uid, {
      type: `order_${rule.to.toLowerCase()}`,
      title: { en: `Order ${order.code} ${t.en}`, bn: `অর্ডার ${order.code} ${t.bn}` },
      body: { en: reason ? `Reason: ${reason}` : `Open the order to see the timeline.`, bn: reason ? `কারণ: ${reason}` : `টাইমলাইন দেখতে অর্ডারটি খুলুন।` },
      link: `/order/${order.code}`,
      sms: ["CONFIRMED", "SHIPPED", "CANCELLED", "RETURN_REQUESTED"].includes(rule.to),
      email: true,
    });
  }
}

// ---------------------------------------------------------------- payments

/**
 * Mark a checkout paid after the gateway itself confirms it. Idempotent: the IPN and the
 * browser return can both arrive; the second one is a no-op. A val_id can be used once.
 */
export async function confirmOnlinePayment(code: string, valId: string): Promise<"paid" | "already" | "invalid"> {
  const provider = onlineProvider();
  if (!provider || typeof valId !== "string" || valId.length > 100 || typeof code !== "string") return "invalid";
  const checkout = await prisma.checkout.findUnique({ where: { code }, include: { orders: { select: { id: true, code: true, sellerId: true, total: true, status: true } } } });
  if (!checkout || checkout.method !== "ONLINE") return "invalid";
  if (checkout.status === "paid") return "already";

  const v = await provider.validate(valId);
  if (!v.ok) {
    console.warn("[payment] rejected", code, v.reason);
    return "invalid";
  }
  if (v.tranId !== checkout.code || v.currency !== "BDT" || v.amount < checkout.amount) {
    console.warn("[payment] mismatch", code, v.tranId, v.amount, v.currency);
    return "invalid";
  }
  const now = new Date();
  const ok = await prisma.$transaction(async (tx) => {
    // also accepts a late payment for an expired checkout, so the money is never lost: its orders are flagged refund_due
    const r = await tx.checkout.updateMany({ where: { id: checkout.id, status: { in: ["pending", "failed", "cancelled"] } }, data: { status: "paid", valId: v.valId, raw: v.raw as Prisma.InputJsonValue } });
    if (r.count !== 1) return false;
    for (const o of checkout.orders) {
      const live = o.status !== "CANCELLED";
      await tx.order.update({ where: { id: o.id }, data: { paymentStatus: live ? "paid" : "refund_due", paidAt: now } });
      await tx.payment.create({ data: { orderId: o.id, provider: provider.name, amount: o.total, status: live ? "paid" : "refund_due" } });
    }
    return true;
  }).catch((e) => {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return false; // val_id reused
    throw e;
  });
  if (!ok) return (await prisma.checkout.findUnique({ where: { code }, select: { status: true } }))?.status === "paid" ? "already" : "invalid";
  for (const o of checkout.orders) if (o.status !== "CANCELLED") await notifyNewOrder(o);
  return "paid";
}

/** Buyer typed a bKash/Nagad TrxID. Same TrxID can't be used twice. */
export async function submitManualTrx(buyerId: string, code: string, trxId: string): Promise<"ok" | "invalid" | "duplicate" | "wrong_state"> {
  const trx = trxId.trim().toUpperCase();
  if (!/^[A-Z0-9]{8,14}$/.test(trx)) return "invalid";
  const c = await prisma.checkout.findUnique({ where: { code }, include: { orders: { select: { id: true, sellerId: true, code: true, status: true } } } });
  if (!c || c.buyerId !== buyerId || c.method !== "MANUAL_MFS") return "invalid";
  if (!["pending", "rejected"].includes(c.status) || c.orders.every((o) => o.status === "CANCELLED")) return "wrong_state";
  try {
    await prisma.$transaction([
      prisma.checkout.update({ where: { id: c.id }, data: { trxId: trx, status: "submitted" } }),
      prisma.order.updateMany({ where: { checkoutId: c.id, status: { not: "CANCELLED" } }, data: { paymentStatus: "submitted" } }),
    ]);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate";
    throw e;
  }
  for (const o of c.orders) {
    await notify(o.sellerId, {
      type: "payment_submitted",
      title: { en: `TrxID submitted for ${o.code}`, bn: `${o.code} এর TrxID জমা হয়েছে` },
      body: { en: `TrxID ${trx}. Check it, then confirm the payment.`, bn: `TrxID ${trx}। যাচাই করে পেমেন্ট কনফার্ম করুন।` },
      link: `/order/${o.code}`,
    });
  }
  return "ok";
}

/** Seller (only when the checkout is just their order) or staff confirms / rejects a manual payment. */
export async function reviewManualPayment(checkoutId: string, approve: boolean, by: { id: string; staff: boolean }) {
  const c = await prisma.checkout.findUnique({ where: { id: checkoutId }, include: { orders: { select: { id: true, code: true, sellerId: true, buyerId: true, total: true } } } });
  if (!c || c.method !== "MANUAL_MFS" || c.status !== "submitted") throw new OrderError("wrong_status");
  const sellerOnly = c.orders.length === 1 && c.orders[0].sellerId === by.id;
  if (!by.staff && !sellerOnly) throw new OrderError("not_allowed");
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const r = await tx.checkout.updateMany({ where: { id: c.id, status: "submitted" }, data: { status: approve ? "paid" : "rejected" } });
    if (r.count !== 1) throw new OrderError("wrong_status");
    for (const o of c.orders) {
      await tx.order.updateMany({ where: { id: o.id, status: { not: "CANCELLED" } }, data: approve ? { paymentStatus: "paid", paidAt: now } : { paymentStatus: "rejected" } });
      if (approve) await tx.payment.create({ data: { orderId: o.id, provider: "manual", amount: o.total, status: "paid", raw: { trxId: c.trxId, confirmedBy: by.id } } });
      await tx.orderEvent.create({ data: { orderId: o.id, status: "PLACED", byUserId: by.id, note: approve ? `payment confirmed (TrxID ${c.trxId})` : `payment rejected (TrxID ${c.trxId})` } });
    }
    if (by.staff) await audit(by.id, approve ? "payment.manual_confirm" : "payment.manual_reject", "Checkout", c.id, { status: "submitted" }, { status: approve ? "paid" : "rejected", trxId: c.trxId }, tx);
  });
  const buyerId = c.buyerId;
  await notify(buyerId, {
    type: approve ? "payment_confirmed" : "payment_rejected",
    title: approve ? { en: "Payment confirmed", bn: "পেমেন্ট কনফার্ম হয়েছে" } : { en: "Payment not found", bn: "পেমেন্ট পাওয়া যায়নি" },
    body: approve
      ? { en: `Your TrxID ${c.trxId} was confirmed. The seller will confirm your order next.`, bn: `আপনার TrxID ${c.trxId} কনফার্ম হয়েছে। এরপর বিক্রেতা অর্ডার কনফার্ম করবেন।` }
      : { en: `We couldn't find TrxID ${c.trxId}. Check it and submit again.`, bn: `TrxID ${c.trxId} পাওয়া যায়নি। যাচাই করে আবার দিন।` },
    link: `/order/${c.orders[0].code}`, sms: true, email: true,
  });
  if (approve && by.staff) for (const o of c.orders) await notifyNewOrder(o);
}

// ---------------------------------------------------------------- time-based sweep

let lastSweep = 0;
/**
 * Lazy "cron" (no cron on cPanel): at most once a minute, from order pages.
 * - DELIVERED for 3 days with no return request → COMPLETED
 * - online checkout unpaid after 30 min / manual without TrxID after 24 h → orders cancelled, stock back
 */
export async function sweepOrders(force = false) {
  const now = Date.now();
  if (!force && now - lastSweep < 60_000) return;
  lastSweep = now;
  const due = await prisma.order.findMany({ where: { status: "DELIVERED", deliveredAt: { lt: new Date(now - AUTO_COMPLETE_DAYS * 86400_000) } }, select: { id: true }, take: 200 });
  for (const o of due) await transition(o.id, "complete", "system", null).catch(() => {});

  const stale = await prisma.checkout.findMany({
    where: {
      OR: [
        { method: "ONLINE", status: { in: ["pending", "failed"] }, createdAt: { lt: new Date(now - ONLINE_PAY_WINDOW_MIN * 60_000) } },
        { method: "MANUAL_MFS", status: { in: ["pending", "rejected"] }, createdAt: { lt: new Date(now - MANUAL_PAY_WINDOW_H * 3600_000) } },
      ],
    },
    select: { id: true, orders: { where: { status: "PLACED" }, select: { id: true } } },
    take: 200,
  });
  for (const c of stale) {
    await prisma.checkout.updateMany({ where: { id: c.id, status: { in: ["pending", "failed", "rejected"] } }, data: { status: "cancelled" } });
    for (const o of c.orders) await transition(o.id, "buyer_cancel", "system", null, { reason: "Not paid in time" }).catch(() => {});
  }
}
