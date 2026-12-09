import { cn } from "@/lib/utils";

/** Flat ring: server-rendered poster, and the fallback for reduced motion / weak devices. */
export function ScoreRingSvg({ score, color, size = 180, className }: { score: number; color: string; size?: number; className?: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cn("-rotate-90", className)} aria-hidden>
      <circle cx="50" cy="50" r={r} fill="none" stroke="#EFECE6" strokeWidth="11" />
      <circle
        cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="11" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)}
        style={{ transition: "stroke-dashoffset 1s cubic-bezier(.34,1.56,.64,1)" }}
      />
    </svg>
  );
}
