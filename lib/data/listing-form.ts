import "server-only";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { badgeFor } from "@/lib/score";
import { ACTIVE_STATUSES } from "@/lib/listings";
import type { WizardAttribute, WizardCategory, WizardTier, WizardValues } from "@/components/listing/listing-wizard";

/** Everything the listing wizard needs: categories, extra fields, tiers. */
export async function getWizardData() {
  const [cats, attrs, tiers] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null, active: true },
      orderBy: { order: "asc" },
      select: { id: true, name: true, nameBn: true, children: { where: { active: true }, orderBy: { order: "asc" }, select: { id: true, name: true, nameBn: true } } },
    }),
    prisma.categoryAttribute.findMany({ orderBy: { order: "asc" }, select: { id: true, key: true, name: true, nameBn: true, type: true, options: true, required: true, categoryId: true } }),
    prisma.discountTier.findMany({ where: { active: true }, orderBy: { percent: "asc" }, select: { percent: true, color: true, name: true, nameBn: true } }),
  ]);
  const attributes: Record<string, WizardAttribute[]> = {};
  for (const a of attrs) {
    (attributes[a.categoryId] ??= []).push({ ...a, options: Array.isArray(a.options) ? (a.options as string[]) : null });
  }
  return { categories: cats as WizardCategory[], attributes, tiers: tiers as WizardTier[] };
}

/** Can this user post a new listing right now? */
export async function postingGate(userId: string) {
  const [me, active, needPhone] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { status: true, phoneVerifiedAt: true, profileScore: true, division: true, district: true, area: true } }),
    prisma.listing.count({ where: { sellerId: userId, status: { in: ACTIVE_STATUSES } } }),
    getSetting("require_phone_verified_to_post"),
  ]);
  const badge = badgeFor(me.profileScore);
  const reason =
    me.status !== "ACTIVE" ? "suspended" : needPhone && !me.phoneVerifiedAt ? "phone" : active >= badge.maxListings ? "limit" : null;
  return { reason, me, active, max: badge.maxListings, badge: badge.key };
}

type ListingWithRelations = NonNullable<Awaited<ReturnType<typeof loadListingForForm>>>;

export async function loadListingForForm(id: string, sellerId: string) {
  return prisma.listing.findFirst({
    where: { id, sellerId },
    include: { images: { orderBy: { order: "asc" } }, attributes: true, claimedTier: true, category: { select: { id: true, parentId: true } } },
  });
}

export function emptyValues(me: { division: string | null; district: string | null; area: string | null }): WizardValues {
  return {
    title: "", mainCategoryId: "", categoryId: "", condition: "", brand: "", attributes: {},
    originalPrice: "", offerPrice: "", tierPercent: null, proofUrl: "", proof: null, stock: "1", dealEndsAt: "",
    images: [], description: "", division: me.division ?? "", district: me.district ?? "", area: me.area ?? "",
    deliveryOptions: ["courier"], deliveryInsideDhaka: "60", deliveryOutsideDhaka: "120", payment: "both",
  };
}

/** Listing → wizard values. `duplicate` drops id, photos and proof (photos must be re-added). */
export function toValues(l: ListingWithRelations, duplicate = false): WizardValues {
  const iso = (d: Date | null) => (d ? new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 10) : "");
  return {
    id: duplicate ? undefined : l.id,
    title: l.title,
    mainCategoryId: l.category.parentId ?? l.category.id,
    categoryId: l.category.id,
    condition: l.condition as WizardValues["condition"],
    brand: l.brand ?? "",
    attributes: Object.fromEntries(l.attributes.map((a) => [a.attributeId, a.value])),
    originalPrice: String(l.originalPrice),
    offerPrice: String(l.offerPrice),
    tierPercent: l.claimedTier.percent,
    proofUrl: l.proofUrl ?? "",
    proof: !duplicate && l.proofKey ? { key: l.proofKey, url: `/api/files/${l.proofKey}` } : null,
    stock: String(l.stock),
    dealEndsAt: duplicate ? "" : iso(l.dealEndsAt),
    images: duplicate ? [] : l.images.map((i) => ({ key: i.url, url: `/api/files/${i.url}` })),
    description: l.description,
    division: l.division,
    district: l.district,
    area: l.area,
    deliveryOptions: l.deliveryOptions.length ? l.deliveryOptions : ["courier"],
    deliveryInsideDhaka: String(l.deliveryInsideDhaka),
    deliveryOutsideDhaka: String(l.deliveryOutsideDhaka),
    payment: l.allowCod && l.allowAdvance ? "both" : l.allowCod ? "cod" : "advance",
  };
}
