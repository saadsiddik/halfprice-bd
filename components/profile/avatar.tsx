import { cn } from "@/lib/utils";

const COLORS = ["#FF5A3C", "#2F6BFF", "#12A150", "#E0337E", "#F26A00", "#7C4DFF", "#0FA3A3"];

/** Uploaded photo, or a coloured initial. Plain <img>: avatars are already 512px WebP. */
export function Avatar({ src, name, size = 40, className }: { src?: string | null; name?: string | null; size?: number; className?: string }) {
  const initial = (name?.trim() || "U").charAt(0).toUpperCase();
  const color = COLORS[(name?.charCodeAt(0) ?? 0) % COLORS.length];
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? ""} width={size} height={size} className={cn("shrink-0 rounded-full object-cover ring-2 ring-surface", className)} style={{ width: size, height: size }} />
  ) : (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-display font-bold text-white ring-2 ring-surface", className)}
      style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}
      aria-hidden
    >
      {initial}
    </span>
  );
}
