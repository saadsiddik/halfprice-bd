"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { isValidLocation } from "@/config/locations";
import { normalizeBdPhone } from "@/lib/validators";
import { MIN_PAYOUT, sellerEarnings } from "@/lib/earnings";
import { notifyRoles } from "@/lib/notify";

const addressSchema = z.object({
  id: z.string().max(40).optional(),
  label: z.string().trim().min(1).max(30),
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(20),
  division: z.string().max(40),
  district: z.string().max(40),
  area: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(300),
});

export type FormResult = { ok: true } | { ok: false; error: string; field?: string };

export async function saveAddressAction(input: unknown): Promise<FormResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const p = addressSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid", field: String(p.error.issues[0].path[0]) };
  const phone = normalizeBdPhone(p.data.phone);
  if (!phone) return { ok: false, error: "phone_invalid", field: "phone" };
  if (!isValidLocation(p.data.division, p.data.district)) return { ok: false, error: "location_invalid", field: "district" };
  const { id, ...data } = { ...p.data, phone };
  if (id) await prisma.address.updateMany({ where: { id, userId: user.id }, data });
  else {
    if ((await prisma.address.count({ where: { userId: user.id } })) >= 10) return { ok: false, error: "too_many" };
    await prisma.address.create({ data: { ...data, userId: user.id } });
  }
  revalidatePath("/[locale]/dashboard/addresses", "page");
  return { ok: true };
}

export async function deleteAddressAction(id: string) {
  const user = await getCurrentUser();
  if (!user || typeof id !== "string") return;
  await prisma.address.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/[locale]/dashboard/addresses", "page");
}

const payoutSchema = z.object({
  amount: z.coerce.number().int().min(MIN_PAYOUT),
  method: z.enum(["bkash", "nagad", "bank"]),
  account: z.string().trim().min(6).max(120),
});

/** Seller asks for their held online earnings. Admin approves in the admin panel (Phase 6). */
export async function requestPayoutAction(input: unknown): Promise<FormResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const p = payoutSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].path[0] === "amount" ? "payout_min" : "invalid", field: String(p.error.issues[0].path[0]) };
  if (await prisma.payout.count({ where: { sellerId: user.id, status: { in: ["requested", "approved"] } } })) return { ok: false, error: "payout_open" };
  const e = await sellerEarnings(user.id);
  if (p.data.amount > e.available) return { ok: false, error: "payout_too_much", field: "amount" };
  await prisma.payout.create({ data: { sellerId: user.id, ...p.data } });
  await notifyRoles(["ADMIN"], {
    type: "payout_requested",
    title: { en: "Payout requested", bn: "পেআউট অনুরোধ" },
    body: { en: `৳${p.data.amount} via ${p.data.method}.`, bn: `৳${p.data.amount}, ${p.data.method}।` },
    link: "/admin/payments",
  });
  revalidatePath("/[locale]/dashboard/earnings", "page");
  return { ok: true };
}
