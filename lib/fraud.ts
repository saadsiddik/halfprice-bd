import "server-only";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export type FraudFlag = "new_high_value" | "fake_discount_history" | "many_rejections";

/** Text the reject action stores for the "fake discount" reason (see REJECT_LABEL in app/actions/moderation.ts). */
const FAKE_PREFIX = "The discount isn't real";

/**
 * Basic fraud flags for listings waiting in the review queue (spec: new account posting
 * high-value items, many listings rejected for fake discount). Flagged items go first.
 */
export async function flagsFor(listings: { id: string; offerPrice: number; seller: { id: string; createdAt: Date } }[]) {
  const out = new Map<string, FraudFlag[]>();
  if (!listings.length) return out;
  const s = await getSettings(["high_value_new_account_taka", "new_account_days"]);
  const sellerIds = [...new Set(listings.map((l) => l.seller.id))];
  const since = new Date(Date.now() - 90 * 86400_000);
  const rejections = await prisma.moderationAction.findMany({
    where: { action: "reject", createdAt: { gt: since }, listing: { sellerId: { in: sellerIds } } },
    select: { reason: true, listing: { select: { sellerId: true } } },
  });
  const fake = new Map<string, number>(), all = new Map<string, number>();
  for (const r of rejections) {
    const id = r.listing.sellerId;
    all.set(id, (all.get(id) ?? 0) + 1);
    if (r.reason?.startsWith(FAKE_PREFIX)) fake.set(id, (fake.get(id) ?? 0) + 1);
  }
  const newCutoff = Date.now() - s.new_account_days * 86400_000;
  for (const l of listings) {
    const f: FraudFlag[] = [];
    if (l.seller.createdAt.getTime() > newCutoff && l.offerPrice >= s.high_value_new_account_taka) f.push("new_high_value");
    if ((fake.get(l.seller.id) ?? 0) >= 2) f.push("fake_discount_history");
    else if ((all.get(l.seller.id) ?? 0) >= 4) f.push("many_rejections");
    if (f.length) out.set(l.id, f);
  }
  return out;
}

/** Buyer-side flag: cash-on-delivery orders cancelled by buyers using this phone in 30 days. */
export async function codCancelsForPhone(phone: string) {
  return prisma.orderEvent.count({
    where: { status: "CANCELLED", note: { startsWith: "buyer:" }, createdAt: { gt: new Date(Date.now() - 30 * 86400_000) }, order: { phone, paymentMethod: "COD" } },
  });
}
