import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Link } from "@/i18n/navigation";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TierTag } from "@/components/ui/tier-tag";
import { StatusPill } from "@/components/listing/status-pill";
import { LiveActions } from "@/components/moderation/live-actions";
import { formatNumber, formatPrice } from "@/lib/utils";
import type { ListingStatus } from "@/lib/generated/prisma/client";

const STATUSES: ListingStatus[] = ["LIVE", "PENDING", "CHANGES_REQUESTED", "REJECTED", "PAUSED", "SOLD_OUT", "EXPIRED", "REMOVED"];

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("liveSearch") };
}

export default async function LiveSearch({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const me = await requireRole(["MODERATOR", "ADMIN"], "/moderator/listings");
  const locale = await getLocale();
  const t = await getTranslations("moderation");
  const tl = await getTranslations("listing");
  const tp = await getTranslations("panel");
  const { q = "", status = "LIVE" } = await searchParams;
  const st = STATUSES.includes(status as ListingStatus) ? (status as ListingStatus) : undefined;
  const term = q.trim().slice(0, 100);

  const [results, tiers] = await Promise.all([
    prisma.listing.findMany({
      where: {
        ...(st ? { status: st } : {}),
        ...(term
          ? { OR: [{ id: term }, { slug: term }, { title: { contains: term, mode: "insensitive" } }, { seller: { name: { contains: term, mode: "insensitive" } } }] }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { images: { orderBy: { order: "asc" }, take: 1 }, claimedTier: true, approvedTier: true, seller: { select: { id: true, name: true } } },
    }),
    prisma.discountTier.findMany({ where: { active: true }, orderBy: { percent: "asc" }, select: { percent: true, color: true, name: true, nameBn: true } }),
  ]);

  return (
    <>
      <PanelHeading title={tp("liveSearch")} subtitle={t("liveSearchSubtitle")} />
      <form className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} className="pl-10" aria-label={t("searchPlaceholder")} />
        </div>
        <Select name="status" defaultValue={st ?? ""} className="sm:w-52" aria-label={t("status")}>
          <option value="">{t("allStatuses")}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{tl(`status_${s}`)}</option>)}
        </Select>
        <Button type="submit" variant="ink" className="h-12">{t("search")}</Button>
      </form>

      {results.length === 0 ? (
        <p className="card p-8 text-center text-muted">{t("noResults")}</p>
      ) : (
        <ul className="space-y-3">
          {results.map((l) => {
            const tier = l.approvedTier ?? l.claimedTier;
            return (
              <li key={l.id} className="card flex flex-col gap-4 p-4 sm:flex-row" data-testid="search-result">
                <span className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-background">
                  {l.images[0] && <Image src={`/api/files/${l.images[0].url}`} alt="" fill sizes="80px" className="object-cover" unoptimized />}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={l.status} />
                    <TierTag percent={tier.percent} color={tier.color} locale={locale} size="sm" verified={!!l.approvedTier} />
                    <span className="text-xs text-muted">{t("realN", { n: formatNumber(l.realDiscount, locale) })}</span>
                  </div>
                  <Link href={`/moderator/review/${l.id}`} className="block truncate font-display font-bold hover:underline">{l.title}</Link>
                  <p className="text-sm text-muted">{formatPrice(l.offerPrice, locale)} · <span className="line-through">{formatPrice(l.verifiedOriginalPrice ?? l.originalPrice, locale)}</span> · {l.seller.name}</p>
                  {l.sellerId !== me.id && l.status !== "REMOVED" && l.status !== "REJECTED" && (
                    <LiveActions listingId={l.id} status={l.status} originalPrice={l.originalPrice} offerPrice={l.offerPrice} verifiedOriginalPrice={l.verifiedOriginalPrice} claimed={l.claimedTier.percent} tiers={tiers} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
