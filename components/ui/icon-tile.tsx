import { cn } from "@/lib/utils";

/** Pastel rounded tile with a coloured icon inside. */
export function IconTile({ color, className, children }: { color: string; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("icon-tile size-12", className)} style={{ ["--c" as string]: color }}>
      {children}
    </span>
  );
}

/** Rotating accent palette for category / feature icons. */
export const ACCENTS = ["#FF5A3C", "#2F6BFF", "#12A150", "#E0337E", "#F26A00", "#7C4DFF", "#0FA3A3", "#D99A00"];
