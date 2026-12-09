/**
 * Discount maths (spec: "Tier logic"). Pure functions, used on both client and server.
 * The server always recalculates; the client only previews.
 */
export const MIN_DISCOUNT = 50;

/** Real discount, rounded DOWN so 59.9% never counts as 60%. */
export function realDiscount(original: number, offer: number): number {
  if (!Number.isFinite(original) || !Number.isFinite(offer) || original <= 0 || offer <= 0 || offer >= original) return 0;
  // multiply first so floating point can't turn 60% into 59.999…%
  return Math.floor(((original - offer) * 100) / original);
}

/** Tiers a seller (or moderator) may pick: every active tier at or below the real discount. */
export function allowedTiers<T extends { percent: number }>(tiers: T[], real: number): T[] {
  if (real < MIN_DISCOUNT) return [];
  return tiers.filter((t) => t.percent <= real);
}

export type DiscountCheck =
  | { ok: true; real: number }
  | { ok: false; real: number; error: "price_invalid" | "discount_below_min" | "tier_too_high" | "tier_invalid" };

/** Full check for a claimed tier. */
export function checkDiscount(original: number, offer: number, tierPercent: number | undefined, tiers: { percent: number }[]): DiscountCheck {
  if (!Number.isInteger(original) || !Number.isInteger(offer) || original <= 0 || offer <= 0 || offer >= original) {
    return { ok: false, real: 0, error: "price_invalid" };
  }
  const real = realDiscount(original, offer);
  if (real < MIN_DISCOUNT) return { ok: false, real, error: "discount_below_min" };
  if (tierPercent === undefined || !tiers.some((t) => t.percent === tierPercent)) return { ok: false, real, error: "tier_invalid" };
  if (tierPercent > real) return { ok: false, real, error: "tier_too_high" };
  return { ok: true, real };
}
