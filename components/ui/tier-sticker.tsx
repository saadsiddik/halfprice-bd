import { cn } from "@/lib/utils";

/** Thick 3D-extruded sticker in the tier colour. */
export function TierSticker({
  color, children, className, size = "md",
}: { color: string; children: React.ReactNode; className?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cn("tier-sticker", size === "sm" && "text-xs", size === "md" && "text-sm", size === "lg" && "text-2xl px-4 py-2", className)}
      style={{ ["--tier" as string]: color }}
    >
      {children}
    </span>
  );
}
