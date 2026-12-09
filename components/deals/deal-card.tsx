"use client";

import { ViewTransition, useRef } from "react";
import Image from "next/image";
import { BadgeCheck, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { TierTag } from "@/components/ui/tier-tag";
import { PriceDrop } from "./price-drop";
import { WishButton } from "./wish-button";
import type { DealCardData } from "@/lib/deal-types";

/**
 * Public deal card: tilts toward the pointer (max 10°), the photo lifts and the tier
 * sticker peels from its corner. Reduced motion and touch devices get a flat card.
 * `morph` names the photo for the card → listing page view transition; only one card
 * per page may carry a given name, so secondary rails pass morph={false}.
 */
export function DealCard({ deal, locale, wished = false, morph = true, priority = false }: {
  deal: DealCardData; locale: string; wished?: boolean; morph?: boolean; priority?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  function move(e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.dataset.active = "";
      el.style.setProperty("--ry", `${((x - 0.5) * 20).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 20).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    });
  }
  function leave() {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    delete el.dataset.active;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }

  const photo = (
    <span className="tilt-lift relative block aspect-square overflow-hidden rounded-t-[inherit] bg-background">
      {deal.cover && (
        <Image src={`/api/files/${deal.cover}`} alt={deal.title} fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" className="object-cover" preload={priority} fetchPriority={priority ? "high" : "auto"} />
      )}
      <span className="tilt-sheen absolute inset-0" />
    </span>
  );

  return (
    <div ref={ref} onPointerMove={move} onPointerLeave={leave} className="tilt card group relative overflow-visible p-0" data-testid="deal-card">
      <Link href={`/listing/${deal.slug}`} className="block rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
        {morph ? <ViewTransition name={`deal-${deal.slug}`} share="morph" default="none">{photo}</ViewTransition> : photo}
        <span className="block space-y-1.5 p-3.5 sm:p-4">
          <span className="line-clamp-2 min-h-[2.6em] text-sm font-semibold leading-snug sm:text-[15px]">{deal.title}</span>
          <PriceDrop offer={deal.offerPrice} original={deal.originalPrice} locale={locale} />
          <span className="flex items-center gap-1 text-xs text-muted">
            <MapPin className="size-3" /> {deal.district}
            {deal.verifiedSeller && <BadgeCheck className="ml-auto size-4 text-sky" aria-label="Verified seller" />}
          </span>
        </span>
      </Link>
      <span className="peel pointer-events-none absolute left-2.5 top-2.5"><TierTag percent={deal.tier.percent} color={deal.tier.color} locale={locale} size="sm" verified /></span>
      <WishButton listingId={deal.id} initial={wished} className="absolute right-2.5 top-2.5" />
    </div>
  );
}
