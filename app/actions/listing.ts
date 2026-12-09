"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import { badgeFor } from "@/lib/score";
import { checkDiscount } from "@/lib/discount";
import { deleteStored, isValidKey, saveImage, UploadError } from "@/lib/storage";
import { signUpload, verifyUpload } from "@/lib/upload-token";
import { notifyRoles } from "@/lib/notify";
import { isValidLocation } from "@/config/locations";
import { ACTIVE_STATUSES, CONDITIONS, DELIVERY_OPTIONS, MAX_PHOTOS, MIN_PHOTOS, attributesFor, makeSlug } from "@/lib/listings";

export type UploadResult = { ok?: boolean; key?: string; sig?: string; error?: string };
export type SaveResult = { ok?: boolean; id?: string; status?: string; error?: string; fieldErrors?: Record<string, string>; ts?: number };
export type SimpleResult = { ok?: boolean; error?: string };

async function seller() {
  const user = await getCurrentUser();
  if (!user) throw new Error("unauthorized");
  return user;
}

// ---------------------------------------------------------------- uploads

/** Upload one listing photo or price receipt. Returns the storage key plus a signature bound to this user. */
export async function uploadListingImageAction(fd: FormData): Promise<UploadResult> {
  const user = await seller();
  const file = fd.get("file");
  const kind = fd.get("kind") === "proofs" ? "proofs" : "listings";
  if (!(file instanceof File)) return { error: "upload_empty" };
  try {
    const key = await saveImage(file, kind);
    return { ok: true, key, sig: signUpload(user.id, key) };
  } catch (e) {
    if (e instanceof UploadError) return { error: `upload_${e.code}` };
    throw e;
  }
}

// ---------------------------------------------------------------- save (create or edit)

const int = (min: number, max: number) => z.coerce.number().int("number_invalid").min(min, "number_invalid").max(max, "number_invalid");
const keyRef = z.object({ key: z.string().refine(isValidKey), sig: z.string().optional() });

const listingSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(8, "title_min").max(120, "title_max"),
  categoryId: z.string().min(1, "category_required"),
  condition: z.enum(CONDITIONS, { message: "condition_required" }),
  brand: z.string().trim().max(60).optional().default(""),
  attributes: z.record(z.string(), z.string().trim().max(200)).default({}),
  originalPrice: int(1, 100_000_000),
  offerPrice: int(1, 100_000_000),
  tierPercent: z.coerce.number().int().optional(),
  proofUrl: z.string().trim().max(500).optional().default(""),
  proof: keyRef.nullable().optional(),
  stock: int(1, 9999),
  dealEndsAt: z.string().optional().default(""),
  images: z.array(keyRef).default([]),
  description: z.string().trim().min(30, "description_min").max(5000, "description_max"),
  division: z.string(),
  district: z.string(),
  area: z.string().trim().min(2, "area_invalid").max(80, "area_invalid"),
  deliveryOptions: z.array(z.enum(DELIVERY_OPTIONS)).min(1, "delivery_required"),
  deliveryInsideDhaka: int(0, 5000),
  deliveryOutsideDhaka: int(0, 5000),
  payment: z.enum(["cod", "advance", "both"], { message: "payment_required" }),
});
export type ListingInput = z.input<typeof listingSchema>;

function firstErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
}

const dayStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Create or edit a listing and send it for review.
 * Editing title, prices, tier or photos of an approved listing sends it back to Pending.
 */
export async function saveListingAction(input: ListingInput): Promise<SaveResult> {
  const user = await seller();
  const parsed = listingSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error.issues) };
  const d = parsed.data;
  const fieldErrors: Record<string, string> = {};

  // ---- account gates
  const me = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { status: true, phoneVerifiedAt: true, profileScore: true } });
  if (me.status !== "ACTIVE") return { error: "account_suspended" };
  if (!me.phoneVerifiedAt && (await getSetting("require_phone_verified_to_post"))) return { error: "phone_required_to_post" };

  const existing = d.id
    ? await prisma.listing.findFirst({ where: { id: d.id, sellerId: user.id }, include: { images: true } })
    : null;
  if (d.id && !existing) return { error: "not_found" };
  if (existing?.status === "REMOVED") return { error: "listing_removed" };

  if (!existing) {
    const active = await prisma.listing.count({ where: { sellerId: user.id, status: { in: ACTIVE_STATUSES } } });
    const { maxListings } = badgeFor(me.profileScore);
    // posting rule from System settings caps every badge level
    if (active >= Math.min(maxListings, await getSetting("max_active_listings"))) return { error: "listing_limit" };
  }

  // ---- category + extra fields
  const category = await prisma.category.findFirst({ where: { id: d.categoryId, active: true }, include: { _count: { select: { children: true } } } });
  if (!category) fieldErrors.categoryId = "category_required";
  else if (category._count.children > 0) fieldErrors.categoryId = "subcategory_required";
  const attrDefs = category ? await attributesFor(category.id) : [];
  const attrValues: { attributeId: string; value: string }[] = [];
  let brand = d.brand;
  for (const a of attrDefs) {
    const v = (a.key === "brand" ? d.brand : d.attributes[a.id] ?? "").trim();
    if (!v) {
      if (a.required) fieldErrors[`attr_${a.id}`] = "field_required";
      continue;
    }
    if (a.type === "number" && !/^\d+(\.\d+)?$/.test(v)) fieldErrors[`attr_${a.id}`] = "number_invalid";
    if (a.type === "select" && Array.isArray(a.options) && !(a.options as string[]).includes(v)) fieldErrors[`attr_${a.id}`] = "field_required";
    if (a.type === "date") {
      const dt = new Date(v);
      if (Number.isNaN(dt.getTime())) fieldErrors[`attr_${a.id}`] = "date_invalid";
      // Food, beauty and health: expired stock can't be listed.
      else if (a.key === "expiry_date" && dt < dayStart()) fieldErrors[`attr_${a.id}`] = "expired_stock";
    }
    if (a.key === "brand") brand = v;
    attrValues.push({ attributeId: a.id, value: v });
  }

  // ---- discount (server is the source of truth)
  const tiers = await prisma.discountTier.findMany({ where: { active: true }, orderBy: { percent: "asc" } });
  const check = checkDiscount(d.originalPrice, d.offerPrice, d.tierPercent, tiers);
  if (!check.ok) fieldErrors[check.error === "price_invalid" || check.error === "discount_below_min" ? "offerPrice" : "tierPercent"] = check.error;
  const tier = tiers.find((t) => t.percent === d.tierPercent);

  // ---- proof
  if (d.proofUrl && !/^https?:\/\/[^\s]+\.[^\s]+/.test(d.proofUrl)) fieldErrors.proofUrl = "link_invalid";
  let proofKey: string | null = null;
  if (d.proof) {
    if (d.proof.key === existing?.proofKey || verifyUpload(user.id, d.proof.key, d.proof.sig)) proofKey = d.proof.key;
    else fieldErrors.proof = "upload_invalid";
  }

  // ---- deal end date
  let dealEndsAt: Date | null = null;
  if (d.dealEndsAt) {
    dealEndsAt = new Date(`${d.dealEndsAt}T23:59:59+06:00`); // end of that day, Bangladesh time
    const max = Date.now() + 366 * 86400_000;
    if (Number.isNaN(dealEndsAt.getTime()) || dealEndsAt.getTime() < Date.now() || dealEndsAt.getTime() > max) fieldErrors.dealEndsAt = "date_invalid";
  }

  // ---- photos
  const ownKeys = new Set(existing?.images.map((i) => i.url) ?? []);
  const keys = d.images.map((i) => i.key);
  if (keys.length < MIN_PHOTOS) fieldErrors.images = "photos_min";
  else if (keys.length > MAX_PHOTOS) fieldErrors.images = "photos_max";
  else if (new Set(keys).size !== keys.length || d.images.some((i) => !ownKeys.has(i.key) && !verifyUpload(user.id, i.key, i.sig))) fieldErrors.images = "upload_invalid";

  // ---- location, delivery
  if (!isValidLocation(d.division, d.district)) fieldErrors.district = "location_invalid";

  if (Object.keys(fieldErrors).length || !check.ok || !tier) return { fieldErrors };

  const data = {
    title: d.title,
    categoryId: d.categoryId,
    condition: d.condition,
    brand: brand || null,
    originalPrice: d.originalPrice,
    offerPrice: d.offerPrice,
    realDiscount: check.real,
    claimedTierId: tier.id,
    proofUrl: d.proofUrl || null,
    proofKey,
    stock: d.stock,
    dealEndsAt,
    description: d.description,
    division: d.division,
    district: d.district,
    area: d.area,
    deliveryOptions: d.deliveryOptions,
    deliveryInsideDhaka: d.deliveryInsideDhaka,
    deliveryOutsideDhaka: d.deliveryOutsideDhaka,
    allowCod: d.payment !== "advance",
    allowAdvance: d.payment !== "cod",
  };

  // ---- decide the new status
  let status = existing?.status ?? "PENDING";
  let backToReview = !existing;
  if (existing) {
    const significant =
      existing.title !== d.title ||
      existing.originalPrice !== d.originalPrice ||
      existing.offerPrice !== d.offerPrice ||
      existing.claimedTierId !== tier.id ||
      existing.images.length !== keys.length ||
      [...existing.images].sort((a, b) => a.order - b.order).some((img, i) => img.url !== keys[i]);
    if (["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(existing.status)) backToReview = true;
    else if (["LIVE", "PAUSED", "SOLD_OUT", "EXPIRED"].includes(existing.status) && significant) backToReview = true;
    if (backToReview) status = "PENDING";
    else if (existing.status === "SOLD_OUT" && d.stock > 0) status = "LIVE";
    else if (existing.status === "EXPIRED" && (!dealEndsAt || dealEndsAt.getTime() > Date.now())) status = "LIVE";
  }

  const removedKeys = [...ownKeys].filter((k) => !keys.includes(k));
  const listing = await prisma.$transaction(async (tx) => {
    const saved = existing
      ? await tx.listing.update({
          where: { id: existing.id },
          data: {
            ...data,
            status,
            ...(backToReview && existing.status !== "PENDING"
              ? { submittedAt: new Date(), approvedTierId: null, verifiedOriginalPrice: null }
              : {}),
          },
        })
      : await tx.listing.create({ data: { ...data, sellerId: user.id, slug: makeSlug(d.title), status: "PENDING", submittedAt: new Date() } });
    await tx.listingImage.deleteMany({ where: { listingId: saved.id } });
    await tx.listingImage.createMany({ data: keys.map((url, order) => ({ listingId: saved.id, url, order })) });
    await tx.listingAttributeValue.deleteMany({ where: { listingId: saved.id } });
    if (attrValues.length) await tx.listingAttributeValue.createMany({ data: attrValues.map((a) => ({ ...a, listingId: saved.id })) });
    return saved;
  });

  // clean up files no longer used
  for (const k of removedKeys) await deleteStored(k);
  if (existing?.proofKey && existing.proofKey !== proofKey) await deleteStored(existing.proofKey);

  if (backToReview && existing?.status !== "PENDING") {
    await notifyRoles(["MODERATOR", "ADMIN"], {
      type: "review_queue",
      title: { en: "New listing to review", bn: "রিভিউয়ের জন্য নতুন বিজ্ঞাপন" },
      body: { en: d.title, bn: d.title },
      link: `/moderator/review/${listing.id}`,
    }, user.id);
  }

  revalidatePath("/[locale]/dashboard", "layout");
  revalidatePath("/[locale]/moderator", "layout");
  return { ok: true, id: listing.id, status: listing.status, ts: Date.now() };
}

// ---------------------------------------------------------------- seller actions

async function ownListing(id: string) {
  const user = await seller();
  const listing = await prisma.listing.findFirst({ where: { id, sellerId: user.id } });
  return { user, listing };
}

export async function pauseListingAction(id: string): Promise<SimpleResult> {
  const { listing } = await ownListing(id);
  if (!listing || listing.status !== "LIVE") return { error: "not_allowed" };
  await prisma.listing.update({ where: { id }, data: { status: "PAUSED" } });
  revalidatePath("/[locale]/dashboard", "layout");
  return { ok: true };
}

export async function resumeListingAction(id: string): Promise<SimpleResult> {
  const { user, listing } = await ownListing(id);
  if (!listing || listing.status !== "PAUSED" || !listing.approvedTierId) return { error: "not_allowed" };
  const me = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { status: true } });
  if (me.status !== "ACTIVE") return { error: "account_suspended" };
  const next = listing.dealEndsAt && listing.dealEndsAt < new Date() ? "EXPIRED" : listing.stock <= 0 ? "SOLD_OUT" : "LIVE";
  await prisma.listing.update({ where: { id }, data: { status: next } });
  revalidatePath("/[locale]/dashboard", "layout");
  return { ok: true };
}

/** Withdraw = delete. Only when no order references it (orders arrive in Phase 5). */
export async function deleteListingAction(id: string): Promise<SimpleResult> {
  const { listing } = await ownListing(id);
  if (!listing || listing.status === "REMOVED") return { error: "not_allowed" };
  const orders = await prisma.orderItem.count({ where: { listingId: id } });
  if (orders > 0) return { error: "has_orders" };
  const images = await prisma.listingImage.findMany({ where: { listingId: id } });
  await prisma.listing.delete({ where: { id } });
  for (const img of images) await deleteStored(img.url);
  await deleteStored(listing.proofKey);
  revalidatePath("/[locale]/dashboard", "layout");
  revalidatePath("/[locale]/moderator", "layout");
  return { ok: true };
}
