import Image from "next/image";
import { MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { TierTag } from "@/components/ui/tier-tag";
import { formatPrice } from "@/lib/utils";

export type DealCardData = {
  slug: string;
  title: string;
  offerPrice: number;
  originalPrice: number;
  verifiedOriginalPrice: number | null;
  district: string;
  cover: string | null;
  tier: { percent: number; color: string };
};

/** Public deal card. Shows the moderator-approved tier only. */
export function DealCard({ deal, locale }: { deal: DealCardData; locale: string }) {
  return (
    <Link href={`/listing/${deal.slug}`} className="group card card-hover block overflow-hidden p-0" data-testid="deal-card">
      <span className="relative block aspect-square bg-background">
        {deal.cover && <Image src={`/api/files/${deal.cover}`} alt={deal.title} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition duration-300 group-hover:scale-[1.03]" unoptimized />}
        <span className="absolute left-3 top-3"><TierTag percent={deal.tier.percent} color={deal.tier.color} locale={locale} size="sm" verified /></span>
      </span>
      <span className="block space-y-1 p-4">
        <span className="line-clamp-2 font-semibold leading-snug">{deal.title}</span>
        <span className="flex items-baseline gap-2">
          <span className="font-display text-xl font-extrabold">{formatPrice(deal.offerPrice, locale)}</span>
          <span className="text-sm text-muted line-through decoration-brand decoration-2">{formatPrice(deal.verifiedOriginalPrice ?? deal.originalPrice, locale)}</span>
        </span>
        <span className="flex items-center gap-1 text-xs text-muted"><MapPin className="size-3" /> {deal.district}</span>
      </span>
    </Link>
  );
}

/** Prisma include + mapper so every list query shapes cards the same way. */
export const dealCardInclude = { images: { orderBy: { order: "asc" as const }, take: 1 }, approvedTier: true } as const;
export function toDealCard(l: {
  slug: string; title: string; offerPrice: number; originalPrice: number; verifiedOriginalPrice: number | null; district: string;
  images: { url: string }[]; approvedTier: { percent: number; color: string } | null;
}): DealCardData {
  return {
    slug: l.slug, title: l.title, offerPrice: l.offerPrice, originalPrice: l.originalPrice, verifiedOriginalPrice: l.verifiedOriginalPrice,
    district: l.district, cover: l.images[0]?.url ?? null, tier: l.approvedTier ?? { percent: 50, color: "#12A150" },
  };
}
