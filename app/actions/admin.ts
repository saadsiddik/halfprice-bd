"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { recalculateProfileScore } from "@/lib/score";
import { deleteStored } from "@/lib/storage";

export type AdminResult = { ok: true } | { ok: false; error: string };

async function admin() {
  const u = await getCurrentUser();
  return u?.role === "ADMIN" ? u : null;
}
const refresh = () => revalidatePath("/[locale]/admin", "layout");

// ---------------------------------------------------------------- users

const userActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("role"), role: z.enum(["USER", "MODERATOR", "ADMIN"]) }),
  z.object({ type: z.literal("suspend"), days: z.coerce.number().int().min(1).max(365), reason: z.string().trim().min(5).max(500) }),
  z.object({ type: z.literal("ban"), reason: z.string().trim().min(5).max(500) }),
  z.object({ type: z.literal("activate") }),
  z.object({ type: z.literal("verify_id") }),
  z.object({ type: z.literal("reject_id"), reason: z.string().trim().min(5).max(500) }),
  z.object({ type: z.literal("reset_score_steps") }),
]);

/** Every change to a user by an admin. Admins can't change their own role or ban themselves. */
export async function adminUserAction(userId: string, input: unknown): Promise<AdminResult> {
  const me = await admin();
  if (!me) return { ok: false, error: "forbidden" };
  const p = userActionSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.path[0] === "reason" ? "reason_required" : "invalid" };
  const a = p.data;
  const u = await prisma.user.findUnique({ where: { id: String(userId) } });
  if (!u || u.deletedAt) return { ok: false, error: "not_found" };
  if (u.id === me.id && a.type !== "verify_id" && a.type !== "reset_score_steps") return { ok: false, error: "self" };

  const before = { role: u.role, status: u.status, idVerifiedAt: u.idVerifiedAt, suspendedUntil: u.suspendedUntil };
  let after: Record<string, unknown> = {};
  switch (a.type) {
    case "role":
      await prisma.user.update({ where: { id: u.id }, data: { role: a.role } });
      after = { role: a.role };
      break;
    case "suspend": {
      const until = new Date(Date.now() + a.days * 86400_000);
      await prisma.user.update({ where: { id: u.id }, data: { status: "SUSPENDED", suspendedUntil: until, statusReason: a.reason } });
      after = { status: "SUSPENDED", suspendedUntil: until, reason: a.reason };
      await notify(u.id, { type: "account_suspended", title: { en: `Your account is suspended for ${a.days} days`, bn: `আপনার অ্যাকাউন্ট ${a.days} দিনের জন্য সাসপেন্ড` }, body: { en: `Reason: ${a.reason}`, bn: `কারণ: ${a.reason}` }, link: "/dashboard", sms: true, email: true });
      break;
    }
    case "ban":
      // banned: session ends on the next refresh; live listings are hidden
      await prisma.$transaction([
        prisma.user.update({ where: { id: u.id }, data: { status: "BANNED", statusReason: a.reason, suspendedUntil: null } }),
        prisma.listing.updateMany({ where: { sellerId: u.id, status: { in: ["LIVE", "PENDING", "PAUSED"] } }, data: { status: "REMOVED", moderatorNote: "Account banned" } }),
        prisma.cartItem.deleteMany({ where: { listing: { sellerId: u.id } } }),
      ]);
      after = { status: "BANNED", reason: a.reason };
      break;
    case "activate":
      await prisma.user.update({ where: { id: u.id }, data: { status: "ACTIVE", suspendedUntil: null, statusReason: null } });
      after = { status: "ACTIVE" };
      break;
    case "verify_id":
      if (!u.idDocKey) return { ok: false, error: "no_document" };
      await prisma.user.update({ where: { id: u.id }, data: { idVerifiedAt: new Date() } });
      await recalculateProfileScore(u.id);
      after = { idVerifiedAt: true };
      await notify(u.id, { type: "id_verified", title: { en: "Your ID is verified", bn: "আপনার আইডি যাচাই হয়েছে" }, body: { en: "+10% added to your Profile Score.", bn: "প্রোফাইল স্কোরে +১০% যোগ হয়েছে।" }, link: "/dashboard/profile" });
      break;
    case "reject_id":
      await prisma.user.update({ where: { id: u.id }, data: { idDocKey: null, idSubmittedAt: null, idVerifiedAt: null } });
      await deleteStored(u.idDocKey);
      await recalculateProfileScore(u.id);
      after = { idRejected: a.reason };
      await notify(u.id, { type: "id_rejected", title: { en: "Your ID document wasn't accepted", bn: "আপনার আইডি ডকুমেন্ট গৃহীত হয়নি" }, body: { en: `Reason: ${a.reason}. You can upload it again.`, bn: `কারণ: ${a.reason}। আবার আপলোড করতে পারেন।` }, link: "/dashboard/profile", email: true });
      break;
    case "reset_score_steps":
      // clears the steps an admin can grant or the user can self-claim; verified phone/email stay
      await prisma.user.update({ where: { id: u.id }, data: { facebookStepDone: false, facebookUrl: null, idVerifiedAt: null } });
      await recalculateProfileScore(u.id);
      after = { reset: ["facebook", "id"] };
      break;
  }
  await audit(me.id, `user.${a.type}`, "User", u.id, JSON.parse(JSON.stringify(before)), JSON.parse(JSON.stringify(after)));
  refresh();
  return { ok: true };
}

/** Moderators page: make an existing account a moderator (by email or phone). */
export async function addModeratorAction(identifier: string): Promise<AdminResult> {
  const me = await admin();
  if (!me) return { ok: false, error: "forbidden" };
  const id = String(identifier ?? "").trim().toLowerCase();
  const phone = id.replace(/[^0-9]/g, "").slice(-11);
  const u = await prisma.user.findFirst({ where: { deletedAt: null, OR: [{ email: id }, ...(phone.length === 11 ? [{ phone }] : [])] } });
  if (!u) return { ok: false, error: "not_found" };
  if (u.role !== "USER") return { ok: false, error: "already_staff" };
  if (u.status !== "ACTIVE") return { ok: false, error: "not_active" };
  await prisma.user.update({ where: { id: u.id }, data: { role: "MODERATOR" } });
  await audit(me.id, "user.role", "User", u.id, { role: "USER" }, { role: "MODERATOR" });
  await notify(u.id, { type: "role_moderator", title: { en: "You're now a moderator", bn: "আপনি এখন মডারেটর" }, body: { en: "Open the review queue to start.", bn: "শুরু করতে রিভিউ কিউ খুলুন।" }, link: "/moderator" });
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------- payouts & refunds

const payoutSchema = z.object({ status: z.enum(["approved", "paid", "rejected"]), note: z.string().trim().max(300).optional(), reference: z.string().trim().max(80).optional() });

/** requested → approved → paid (with a transaction reference), or rejected (money goes back to available). */
export async function payoutAction(payoutId: string, input: unknown): Promise<AdminResult> {
  const me = await admin();
  if (!me) return { ok: false, error: "forbidden" };
  const p = payoutSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const { status, note, reference } = p.data;
  const from = status === "paid" ? ["requested", "approved"] : ["requested"];
  if (status === "paid" && !reference) return { ok: false, error: "reference_required" };
  if (status === "rejected" && (note?.length ?? 0) < 5) return { ok: false, error: "reason_required" };
  const po = await prisma.payout.findUnique({ where: { id: String(payoutId) } });
  if (!po) return { ok: false, error: "not_found" };
  const r = await prisma.payout.updateMany({ where: { id: po.id, status: { in: from } }, data: { status, note: note || null, reference: reference || null, handledById: me.id } });
  if (r.count !== 1) return { ok: false, error: "wrong_state" };
  await audit(me.id, `payout.${status}`, "Payout", po.id, { status: po.status }, { status, note, reference });
  const msg = {
    approved: { en: `Payout of ৳${po.amount} approved`, bn: `৳${po.amount} পেআউট অনুমোদিত` },
    paid: { en: `৳${po.amount} sent to your ${po.method}`, bn: `৳${po.amount} আপনার ${po.method}-এ পাঠানো হয়েছে` },
    rejected: { en: `Payout of ৳${po.amount} was not approved`, bn: `৳${po.amount} পেআউট অনুমোদিত হয়নি` },
  }[status];
  await notify(po.sellerId, { type: `payout_${status}`, title: msg, body: { en: note || reference || "See Earnings.", bn: note || reference || "আয় দেখুন।" }, link: "/dashboard/earnings", sms: status === "paid", email: true });
  refresh();
  return { ok: true };
}

/** Money for a cancelled/returned paid order was sent back to the buyer. */
export async function markRefundedAction(orderId: string, reference: string): Promise<AdminResult> {
  const me = await admin();
  if (!me) return { ok: false, error: "forbidden" };
  const ref = String(reference ?? "").trim().slice(0, 80);
  if (ref.length < 4) return { ok: false, error: "reference_required" };
  const o = await prisma.order.findUnique({ where: { id: String(orderId) } });
  if (!o) return { ok: false, error: "not_found" };
  const r = await prisma.order.updateMany({ where: { id: o.id, paymentStatus: "refund_due" }, data: { paymentStatus: "refunded", ...(o.status === "RETURNED" || o.status === "CANCELLED" ? { status: o.status === "RETURNED" ? "REFUNDED" : o.status } : {}) } });
  if (r.count !== 1) return { ok: false, error: "wrong_state" };
  await prisma.orderEvent.create({ data: { orderId: o.id, status: o.status === "RETURNED" ? "REFUNDED" : o.status, byUserId: me.id, note: `refunded: ${ref}` } });
  await prisma.payment.create({ data: { orderId: o.id, provider: "refund", amount: -o.total, status: "refunded", raw: { reference: ref } } });
  await audit(me.id, "order.refund", "Order", o.id, { paymentStatus: "refund_due" }, { paymentStatus: "refunded", reference: ref });
  await notify(o.buyerId, { type: "order_refunded", title: { en: `Refund sent for ${o.code}`, bn: `${o.code} এর টাকা ফেরত পাঠানো হয়েছে` }, body: { en: `৳${o.total} · ref ${ref}`, bn: `৳${o.total} · রেফ ${ref}` }, link: `/order/${o.code}`, sms: true, email: true });
  refresh();
  return { ok: true };
}
