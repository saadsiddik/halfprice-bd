import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { ListingStatus } from "@/lib/generated/prisma/client";

export const CONDITIONS = ["new", "used", "refurbished"] as const;
export const DELIVERY_OPTIONS = ["seller", "courier", "pickup"] as const;
export const REJECT_REASONS = ["fake_discount", "wrong_price_proof", "poor_photos", "wrong_category", "prohibited_item", "expired_stock", "duplicate", "other"] as const;
export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 10;

/** Statuses that count toward the badge listing limit (Max 5 / 30 active listings). */
export const ACTIVE_STATUSES: ListingStatus[] = ["LIVE", "PENDING"];

/** Tabs on "My listings", in order. */
export const MY_TABS: { key: string; statuses: ListingStatus[] }[] = [
  { key: "live", statuses: ["LIVE"] },
  { key: "pending", statuses: ["PENDING"] },
  { key: "changes", statuses: ["CHANGES_REQUESTED"] },
  { key: "rejected", statuses: ["REJECTED"] },
  { key: "paused", statuses: ["PAUSED"] },
  { key: "soldOut", statuses: ["SOLD_OUT"] },
  { key: "expired", statuses: ["EXPIRED", "REMOVED"] },
];

export function makeSlug(title: string) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60)
    .replace(/-$/, "");
  return `${base || "deal"}-${randomBytes(3).toString("hex")}`;
}

/** Attributes for a category = its own + its parent's (extra fields are defined on main categories). */
export async function attributesFor(categoryId: string) {
  const cat = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true, parentId: true } });
  if (!cat) return [];
  return prisma.categoryAttribute.findMany({
    where: { categoryId: { in: [cat.id, ...(cat.parentId ? [cat.parentId] : [])] } },
    orderBy: { order: "asc" },
  });
}

let lastSweep = 0;
/**
 * Time-based status changes: LIVE listings past their deal end date → EXPIRED, stock 0 → SOLD_OUT.
 * Runs lazily (at most once a minute per server) from pages that list listings; no cron needed on cPanel.
 */
export async function sweepListings(force = false) {
  const now = Date.now();
  if (!force && now - lastSweep < 60_000) return;
  lastSweep = now;
  await prisma.$transaction([
    // temporary suspensions end by themselves
    prisma.user.updateMany({ where: { status: "SUSPENDED", suspendedUntil: { lt: new Date() } }, data: { status: "ACTIVE", suspendedUntil: null, statusReason: null } }),
    prisma.listing.updateMany({ where: { status: "LIVE", dealEndsAt: { lt: new Date() } }, data: { status: "EXPIRED" } }),
    prisma.listing.updateMany({ where: { status: "LIVE", stock: { lte: 0 } }, data: { status: "SOLD_OUT" } }),
  ]);
  // saved-search alerts piggyback on the same lazy sweep (they throttle themselves)
  void import("@/lib/saved-searches").then((m) => m.runSavedSearchAlerts()).catch((e) => console.error("saved-search alerts", e));
}

