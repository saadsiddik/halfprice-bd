/**
 * Single source for brand + fallback values. "HalfPrice BD" is a placeholder:
 * change it here and it changes everywhere.
 */
export const siteConfig = {
  name: "HalfPrice BD",
  nameBn: "হাফপ্রাইস বিডি",
  tagline: "Every deal is 50% off or more — verified.",
  taglineBn: "প্রতিটি ডিল ৫০% বা তার বেশি ছাড় — যাচাই করা।",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  currency: "৳",
  colors: {
    midnight: "#0B0B14",
    warmWhite: "#F7F5F0",
  },
  /** Fallback tiers if the DiscountTier table is empty. The DB is the source of truth. */
  tiersFallback: [
    { percent: 50, label: "50% OFF", labelBn: "৫০% ছাড়", color: "#C6FF3D" },
    { percent: 60, label: "60% OFF", labelBn: "৬০% ছাড়", color: "#2EF2FF" },
    { percent: 70, label: "70% OFF", labelBn: "৭০% ছাড়", color: "#FF2E93" },
    { percent: 80, label: "80% OFF", labelBn: "৮০% ছাড়", color: "#FF7A1A" },
  ],
  minDiscountPercent: 50,
  social: {
    facebook: "https://facebook.com/",
    instagram: "",
    youtube: "",
  },
} as const;

export type SiteConfig = typeof siteConfig;
