"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { signOut } from "@/auth";
import { deleteStored } from "@/lib/storage";

export type SettingsState = { ok?: boolean; error?: string; ts?: number };

export async function notificationPrefsAction(_: SettingsState, f: FormData): Promise<SettingsState> {
  const user = await getCurrentUser();
  if (!user) return { error: "login", ts: Date.now() };
  await prisma.user.update({ where: { id: user.id }, data: { notifyEmail: f.get("notifyEmail") === "on", notifySms: f.get("notifySms") === "on" } });
  revalidatePath("/[locale]/dashboard/settings", "page");
  return { ok: true, ts: Date.now() };
}

const OPEN_ORDER = ["PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "RETURN_REQUESTED"] as const;

/**
 * Delete my account: personal data is wiped and the row kept (orders, reviews and the audit log
 * still point at it, shown as "Deleted user"). Blocked while an order or payout is still open.
 */
export async function deleteAccountAction(_: SettingsState, f: FormData): Promise<SettingsState> {
  const user = await getCurrentUser();
  if (!user) return { error: "login", ts: Date.now() };
  if (String(f.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { error: "confirm", ts: Date.now() };
  const u = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (u.role !== "USER") return { error: "staff", ts: Date.now() };
  if (u.passwordHash && !(await bcrypt.compare(String(f.get("password") ?? ""), u.passwordHash))) return { error: "password", ts: Date.now() };
  const [open, payouts] = await Promise.all([
    prisma.order.count({ where: { OR: [{ buyerId: u.id }, { sellerId: u.id }], status: { in: [...OPEN_ORDER] } } }),
    prisma.payout.count({ where: { sellerId: u.id, status: { in: ["requested", "approved"] } } }),
  ]);
  if (open) return { error: "open_orders", ts: Date.now() };
  if (payouts) return { error: "open_payout", ts: Date.now() };

  const files = [u.avatarUrl, u.idDocKey].filter((k): k is string => !!k && !k.startsWith("http"));
  await prisma.$transaction([
    prisma.listing.updateMany({ where: { sellerId: u.id, status: { in: ["LIVE", "PENDING", "PAUSED", "CHANGES_REQUESTED", "DRAFT"] } }, data: { status: "REMOVED", moderatorNote: "Account deleted" } }),
    prisma.cartItem.deleteMany({ where: { OR: [{ userId: u.id }, { listing: { sellerId: u.id } }] } }),
    prisma.wishlist.deleteMany({ where: { userId: u.id } }),
    prisma.savedSearch.deleteMany({ where: { userId: u.id } }),
    prisma.address.deleteMany({ where: { userId: u.id } }),
    prisma.notification.deleteMany({ where: { userId: u.id } }),
    prisma.otpCode.deleteMany({ where: { target: { in: [u.phone, u.email].filter((x): x is string => !!x) } } }),
    prisma.user.update({
      where: { id: u.id },
      data: {
        name: "Deleted user", email: null, emailVerifiedAt: null, phone: null, phoneVerifiedAt: null, passwordHash: null,
        avatarUrl: null, bio: null, facebookUrl: null, facebookStepDone: false, division: null, district: null, area: null,
        idDocKey: null, idSubmittedAt: null, idVerifiedAt: null, notifyEmail: false, notifySms: false, deletedAt: new Date(),
      },
    }),
  ]);
  for (const k of files) await deleteStored(k).catch(() => {});
  await signOut({ redirectTo: "/?deleted=1" });
  return { ok: true };
}
