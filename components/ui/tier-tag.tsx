import { BadgeCheck } from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";

/**
 * Ticket-shaped discount tag: solid tier colour, die-cut notches,
 * big number with stacked "% / OFF". Replaces the old flat "50%" sticker.
 */
export function TierTag({
  percent, color, locale = "en", size = "md", verified = false, className,
}: {
  percent: number; color: string; locale?: string; size?: "sm" | "md" | "lg"; verified?: boolean; className?: string;
}) {
  const s = {
    sm: { pad: "pl-2.5 pr-3 py-1 gap-1", num: "text-base", small: "text-[8px]", notch: "4px", icon: "size-3.5" },
    md: { pad: "pl-3.5 pr-4 py-1.5 gap-1.5", num: "text-2xl", small: "text-[10px]", notch: "5px", icon: "size-4" },
    lg: { pad: "pl-5 pr-6 py-3 gap-2", num: "text-5xl", small: "text-sm", notch: "8px", icon: "size-6" },
  }[size];
  const off = locale === "bn" ? "ছাড়" : "OFF";
  return (
    <span
      className={cn("ticket inline-flex items-center rounded-xl font-display leading-none", s.pad, className)}
      style={{ ["--t" as string]: color, ["--notch" as string]: s.notch }}
      aria-label={`${verified ? "Verified " : ""}${percent}% off`}
    >
      {verified && <BadgeCheck className={cn(s.icon, "mr-0.5 opacity-95")} strokeWidth={2.5} />}
      <span className={cn("font-extrabold tracking-tight", s.num)}>{formatNumber(percent, locale)}</span>
      <span className={cn("flex flex-col font-bold uppercase leading-[1.05]", s.small)}>
        <span>%</span>
        <span>{off}</span>
      </span>
    </span>
  );
}
