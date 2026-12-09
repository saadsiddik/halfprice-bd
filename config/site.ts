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
    paper: "#FBFAF7",
    ink: "#16151F",
    brand: "#FF5A3C",
  },
  /** Fallback tiers if the DiscountTier table is empty. The DB is the source of truth. */
  tiersFallback: [
    { percent: 50, label: "50% OFF", labelBn: "৫০% ছাড়", name: "Half Price", nameBn: "অর্ধেক দাম", color: "#12A150" },
    { percent: 60, label: "60% OFF", labelBn: "৬০% ছাড়", name: "Super Saver", nameBn: "সুপার সেভার", color: "#2F6BFF" },
    { percent: 70, label: "70% OFF", labelBn: "৭০% ছাড়", name: "Mega Deal", nameBn: "মেগা ডিল", color: "#E0337E" },
    { percent: 80, label: "80% OFF", labelBn: "৮০% ছাড়", name: "Steal Deal", nameBn: "জলের দামে", color: "#F26A00" },
  ],
  minDiscountPercent: 50,
  social: {
    facebook: "https://facebook.com/",
    instagram: "",
    youtube: "",
  },
} as const;

export type SiteConfig = typeof siteConfig;
