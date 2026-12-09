import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

/** Convert ASCII digits to Bangla digits. */
export function toBnDigits(input: string | number) {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/** Format whole-taka amounts: ৳12,500 (en) or ৳১২,৫০০ (bn). */
export function formatPrice(amount: number, locale: string = "en") {
  const s = new Intl.NumberFormat("en-IN").format(amount);
  return `৳${locale === "bn" ? toBnDigits(s) : s}`;
}

/** Locale-aware number (e.g. "70" → "৭০" in Bangla). */
export function formatNumber(n: number, locale: string = "en") {
  return locale === "bn" ? toBnDigits(n) : String(n);
}

/** Date `hours` hours before now. */
export function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3600 * 1000);
}

/** Whole hours since a date (for "12h waiting"). */
export function hoursSince(date: Date) {
  return Math.max(0, Math.round((Date.now() - date.getTime()) / 3600_000));
}

/** Minutes from now to a date (negative = past), for relative time labels. */
export function minutesFromNow(date: Date) {
  return Math.round((date.getTime() - Date.now()) / 60000);
}

/** ASCII slug (Bangla letters are dropped), for category slugs and attribute keys. */
export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-").slice(0, 60).replace(/-$/, "");
}
