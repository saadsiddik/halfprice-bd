import { BadgeCheck, ShieldCheck, Sprout } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { badgeFor } from "@/lib/score";
import { cn } from "@/lib/utils";

export const BADGE_STYLE = {
  new: { icon: Sprout, color: "#12A150", bg: "#E6F6EC" },
  trusted: { icon: ShieldCheck, color: "#2F6BFF", bg: "#E8EFFF" },
  verified: { icon: BadgeCheck, color: "#B7791F", bg: "#FFF4D6" },
} as const;

/** New Seller (0–49) · Trusted Seller (50–79) · Verified Seller, gold (80–100) */
export async function SellerBadge({ score, size = "md", className }: { score: number; size?: "sm" | "md"; className?: string }) {
  const t = await getTranslations("badges");
  const { key } = badgeFor(score);
  const s = BADGE_STYLE[key];
  const Icon = s.icon;
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full font-semibold", size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm", className)}
      style={{ color: s.color, background: s.bg }}
    >
      <Icon className={size === "sm" ? "size-3.5" : "size-4"} strokeWidth={2.5} />
      {t(key)}
    </span>
  );
}
