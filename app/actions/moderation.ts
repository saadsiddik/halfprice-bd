"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { runSavedSearchAlerts } from "@/lib/saved-searches";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { recalculateProfileScore } from "@/lib/score";
import { realDiscount, MIN_DISCOUNT } from "@/lib/discount";
import { REJECT_REASONS } from "@/lib/listings";
import { formatPrice } from "@/lib/utils";
import type { ListingStatus } from "@/lib/generated/prisma/client";

export type ModResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; nextId?: string | null };

const REJECT_LABEL: Record<(typeof REJECT_REASONS)[number], { en: string; bn: string }> = {
  fake_discount: { en: "The discount isn't real", bn: "ছাড়টি সঠিক নয়" },
  wrong_price_proof: { en: "Original price could not be confirmed", bn: "আসল দাম যাচাই করা যায়নি" },
  poor_photos: { en: "Photos are unclear or not of the real item", bn: "ছবি অস্পষ্ট বা আসল পণ্যের নয়" },
  wrong_category: { en: "Wrong category", bn: "ভুল ক্যাটাগরি" },
  prohibited_item: { en: "This item isn't allowed", bn: "এই পণ্য অনুমোদিত নয়" },
  expired_stock: { en: "The product is expired", bn: "পণ্যের মেয়াদ শেষ" },
  duplicate: { en: "Duplicate listing", bn: "একই বিজ্ঞাপন আগেও দেওয়া হয়েছে" },
  other: { en: "Doesn't follow the rules", bn: "নিয়ম মানা হয়নি" },
};

/** Staff only, and never on their own listing (spec). */
async function staffFor(listingId: string, allowed: ListingStatus[]) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "MODERATOR" && user.role !== "ADMIN")) throw new Error("forbidden");
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { claimedTier: true, approvedTier: true } });
  if (!listing) return { error: "not_found" as const };
  if (listing.sellerId === user.id) return { error: "own_listing" as const };
  if (!allowed.includes(listing.status)) return { error: "already_decided" as const };
  return { user, listing };
}

const tierText = (percent: number, lang: "en" | "bn") =>
  lang === "bn" ? `যাচাইকৃত ${percent.toLocaleString("bn-BD")}% ছাড়` : `Verified ${percent}% OFF`;

function done(listingId: string, sellerId: string) {
  revalidatePath("/[locale]/moderator", "layout");
  revalidatePath("/[locale]/dashboard", "layout");
  revalidatePath(`/[locale]/seller/${sellerId}`, "page");
  revalidatePath("/[locale]/listing/[slug]", "page");
  void listingId;
  // a newly live deal may match people's saved searches: check once the response is sent
  after(() => runSavedSearchAlerts(true).catch((e) => console.error("saved-search alerts", e)));
}

/** Next pending listing in queue order, for the "N" shortcut and auto-advance. */
async function nextInQueue(moderatorId: string, afterId: string) {
  const next = await prisma.listing.findFirst({
    where: { status: "PENDING", sellerId: { not: moderatorId }, id: { not: afterId } },
    orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  return next?.id ?? null;
}

/**
 * Change status only if it is still what we read (two moderators clicking at once: one wins).
 */
async function guardedUpdate(id: string, from: ListingStatus, data: Parameters<typeof prisma.listing.update>[0]["data"], log: { moderatorId: string; action: string; oldTierId?: number | null; newTierId?: number | null; oldOriginalPrice?: number | null; newOriginalPrice?: number | null; reason?: string | null }, before: object, after: object) {
  return prisma.$transaction(async (tx) => {
    const res = await tx.listing.updateMany({ where: { id, status: from }, data: data as never });
    if (res.count === 0) return false;
    await tx.moderationAction.create({ data: { listingId: id, ...log } });
    await audit(log.moderatorId, `listing.${log.action}`, "Listing", id, before as never, after as never, tx);
    return true;
  });
}

// ---------------------------------------------------------------- approve as claimed

export async function approveListingAction(listingId: string): Promise<ModResult> {
  const r = await staffFor(listingId, ["PENDING"]);
  if ("error" in r) return { error: r.error };
  const { user, listing } = r;
  // re-check the maths in case tiers changed since submission
  if (listing.claimedTier.percent > realDiscount(listing.originalPrice, listing.offerPrice)) return { error: "tier_too_high" };
  const now = new Date();
  const ok = await guardedUpdate(
    listingId, "PENDING",
    { status: "LIVE", approvedTierId: listing.claimedTierId, approvedAt: listing.approvedAt ?? now, moderatorNote: null },
    { moderatorId: user.id, action: "approve", oldTierId: listing.claimedTierId, newTierId: listing.claimedTierId },
    { status: listing.status }, { status: "LIVE", tier: listing.claimedTier.percent },
  );
  if (!ok) return { error: "already_decided" };
  const p = listing.claimedTier.percent;
  await notify(listing.sellerId, {
    type: "listing_approved",
    title: { en: `Your listing is live as ${tierText(p, "en")}`, bn: `আপনার বিজ্ঞাপন ${tierText(p, "bn")} হিসেবে লাইভ` },
    body: { en: listing.title, bn: listing.title },
    link: "/dashboard/listings?tab=live",
    sms: true, email: true,
  });
  await recalculateProfileScore(listing.sellerId);
  done(listingId, listing.sellerId);
  return { ok: true, nextId: await nextInQueue(user.id, listingId) };
}

// ---------------------------------------------------------------- approve with a new (lower) tier

const tierSchema = z.object({
  tierPercent: z.coerce.number().int(),
  verifiedOriginalPrice: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
  reason: z.string().trim().min(5, "reason_required").max(500),
});

async function applyTier(listingId: string, input: z.input<typeof tierSchema>, from: ListingStatus): Promise<ModResult> {
  const r = await staffFor(listingId, [from]);
  if ("error" in r) return { error: r.error };
  const { user, listing } = r;
  const parsed = tierSchema.safeParse(input);
  if (!parsed.success) {
    const fe: Record<string, string> = {};
    for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message === "reason_required" ? "reason_required" : "number_invalid";
    return { fieldErrors: fe };
  }
  const { tierPercent, reason } = parsed.data;
  const verified = parsed.data.verifiedOriginalPrice ? Number(parsed.data.verifiedOriginalPrice) : null;
  const base = verified ?? listing.verifiedOriginalPrice ?? listing.originalPrice;
  if (base <= listing.offerPrice) return { fieldErrors: { verifiedOriginalPrice: "price_invalid" } };
  const real = realDiscount(base, listing.offerPrice);
  if (real < MIN_DISCOUNT) return { fieldErrors: { verifiedOriginalPrice: "verified_below_min" } };
  const tier = await prisma.discountTier.findFirst({ where: { percent: tierPercent, active: true } });
  if (!tier) return { fieldErrors: { tierPercent: "tier_invalid" } };
  if (tier.percent > real) return { fieldErrors: { tierPercent: "tier_too_high" } };

  const oldTier = listing.approvedTier ?? listing.claimedTier;
  const action = from === "PENDING" ? "approve_new_tier" : "change_tier";
  const ok = await guardedUpdate(
    listingId, from,
    {
      status: "LIVE", approvedTierId: tier.id, approvedAt: listing.approvedAt ?? new Date(), moderatorNote: reason,
      ...(verified ? { verifiedOriginalPrice: verified, realDiscount: real } : {}),
    },
    { moderatorId: user.id, action, oldTierId: oldTier.id, newTierId: tier.id, oldOriginalPrice: listing.verifiedOriginalPrice ?? listing.originalPrice, newOriginalPrice: verified, reason },
    { status: listing.status, tier: oldTier.percent, verifiedOriginalPrice: listing.verifiedOriginalPrice },
    { status: "LIVE", tier: tier.percent, verifiedOriginalPrice: verified, reason },
  );
  if (!ok) return { error: "already_decided" };

  const priceNote = (lang: "en" | "bn") =>
    verified ? (lang === "bn" ? ` যাচাইকৃত আসল দাম: ${formatPrice(verified, "bn")}।` : ` Verified original price: ${formatPrice(verified, "en")}.`) : "";
  await notify(listing.sellerId, {
    type: "listing_tier_changed",
    title: { en: `Your listing is live as ${tierText(tier.percent, "en")}`, bn: `আপনার বিজ্ঞাপন ${tierText(tier.percent, "bn")} হিসেবে লাইভ` },
    body: {
      en: `${listing.title} — reason: ${reason}.${priceNote("en")} You can pause or withdraw it from My listings.`,
      bn: `${listing.title} — কারণ: ${reason}।${priceNote("bn")} চাইলে "আমার বিজ্ঞাপন" থেকে বন্ধ বা মুছে ফেলতে পারেন।`,
    },
    link: "/dashboard/listings?tab=live",
    sms: true, email: true,
  });
  await recalculateProfileScore(listing.sellerId);
  done(listingId, listing.sellerId);
  return { ok: true, nextId: from === "PENDING" ? await nextInQueue(user.id, listingId) : null };
}

export async function approveWithTierAction(listingId: string, input: z.input<typeof tierSchema>) {
  return applyTier(listingId, input, "PENDING");
}

/** Live listing search: change the tier of a listing that is already live. */
export async function changeLiveTierAction(listingId: string, input: z.input<typeof tierSchema>) {
  return applyTier(listingId, input, "LIVE");
}

// ---------------------------------------------------------------- request changes

export async function requestChangesAction(listingId: string, message: string): Promise<ModResult> {
  const r = await staffFor(listingId, ["PENDING"]);
  if ("error" in r) return { error: r.error };
  const { user, listing } = r;
  const msg = message.trim();
  if (msg.length < 5 || msg.length > 1000) return { fieldErrors: { message: "reason_required" } };
  const ok = await guardedUpdate(
    listingId, "PENDING", { status: "CHANGES_REQUESTED", moderatorNote: msg },
    { moderatorId: user.id, action: "request_changes", oldTierId: listing.claimedTierId, reason: msg },
    { status: listing.status }, { status: "CHANGES_REQUESTED", message: msg },
  );
  if (!ok) return { error: "already_decided" };
  await notify(listing.sellerId, {
    type: "listing_changes_requested",
    title: { en: "A moderator asked for changes", bn: "মডারেটর কিছু পরিবর্তন চেয়েছেন" },
    body: { en: `${listing.title}: ${msg}`, bn: `${listing.title}: ${msg}` },
    link: `/dashboard/listings/${listingId}/edit`,
    sms: true, email: true,
  });
  done(listingId, listing.sellerId);
  return { ok: true, nextId: await nextInQueue(user.id, listingId) };
}

// ---------------------------------------------------------------- reject

export async function rejectListingAction(listingId: string, reasonKey: string, note: string): Promise<ModResult> {
  const r = await staffFor(listingId, ["PENDING"]);
  if ("error" in r) return { error: r.error };
  const { user, listing } = r;
  if (!(REJECT_REASONS as readonly string[]).includes(reasonKey)) return { fieldErrors: { reason: "reason_required" } };
  const label = REJECT_LABEL[reasonKey as keyof typeof REJECT_LABEL];
  const n = note.trim().slice(0, 1000);
  if (reasonKey === "other" && n.length < 5) return { fieldErrors: { note: "reason_required" } };
  const reason = n ? `${label.en} — ${n}` : label.en;
  const ok = await guardedUpdate(
    listingId, "PENDING", { status: "REJECTED", moderatorNote: reason },
    { moderatorId: user.id, action: "reject", oldTierId: listing.claimedTierId, reason },
    { status: listing.status }, { status: "REJECTED", reason: reasonKey, note: n },
  );
  if (!ok) return { error: "already_decided" };
  await notify(listing.sellerId, {
    type: "listing_rejected",
    title: { en: "Your listing was not approved", bn: "আপনার বিজ্ঞাপন অনুমোদিত হয়নি" },
    body: { en: `${listing.title} — ${reason}`, bn: `${listing.title} — ${label.bn}${n ? ` — ${n}` : ""}` },
    link: "/dashboard/listings?tab=rejected",
    sms: true, email: true,
  });
  done(listingId, listing.sellerId);
  return { ok: true, nextId: await nextInQueue(user.id, listingId) };
}

// ---------------------------------------------------------------- remove a live listing

export async function removeListingAction(listingId: string, reason: string): Promise<ModResult> {
  const r = await staffFor(listingId, ["LIVE", "PAUSED", "SOLD_OUT", "EXPIRED", "PENDING", "CHANGES_REQUESTED"]);
  if ("error" in r) return { error: r.error };
  const { user, listing } = r;
  const msg = reason.trim();
  if (msg.length < 5 || msg.length > 500) return { fieldErrors: { reason: "reason_required" } };
  const ok = await guardedUpdate(
    listingId, listing.status, { status: "REMOVED", moderatorNote: msg },
    { moderatorId: user.id, action: "remove", oldTierId: listing.approvedTierId, reason: msg },
    { status: listing.status }, { status: "REMOVED", reason: msg },
  );
  if (!ok) return { error: "already_decided" };
  await notify(listing.sellerId, {
    type: "listing_removed",
    title: { en: "Your listing was removed", bn: "আপনার বিজ্ঞাপন সরিয়ে দেওয়া হয়েছে" },
    body: { en: `${listing.title} — reason: ${msg}`, bn: `${listing.title} — কারণ: ${msg}` },
    link: "/dashboard/listings?tab=expired",
    sms: true, email: true,
  });
  done(listingId, listing.sellerId);
  return { ok: true };
}
