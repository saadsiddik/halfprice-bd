"use client";

import { useEffect, useRef } from "react";
import { cn, formatPrice } from "@/lib/utils";

const EN = "0123456789";
const BN = "০১২৩৪৫৬৭৮৯";

/**
 * "Was ৳52,000 → now ৳24,990": the old price is struck through, then the offer price
 * rolls down digit by digit. Runs once, when it scrolls into view. Server HTML already
 * shows the final numbers, so no-JS and reduced-motion users see a plain price.
 */
export function PriceDrop({ offer, original, locale, size = "md", className }: {
  offer: number; original: number; locale: string; size?: "md" | "lg"; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.setAttribute("data-run", ""); io.disconnect(); }
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const digits = locale === "bn" ? BN : EN;
  let n = 0;
  return (
    <span ref={ref} className={cn("pd flex flex-wrap items-baseline gap-x-2", className)}>
      <span className={cn("font-display font-extrabold tabular-nums", size === "lg" ? "text-4xl" : "text-xl")} aria-label={formatPrice(offer, locale)}>
        {[...formatPrice(offer, locale)].map((ch, i) => {
          const d = digits.indexOf(ch);
          if (d < 0) return <span key={i} aria-hidden>{ch}</span>;
          const idx = n++;
          return (
            <span key={i} className="pd-digit" aria-hidden style={{ ["--d" as string]: d, ["--i" as string]: idx }}>
              <span>{[...digits].map((x) => <span key={x}>{x}</span>)}</span>
            </span>
          );
        })}
      </span>
      <span className={cn("pd-strike text-muted", size === "lg" ? "text-lg" : "text-sm")}>
        <span className="sr-only">was </span>{formatPrice(original, locale)}
      </span>
    </span>
  );
}
