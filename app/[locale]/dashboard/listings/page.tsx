import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { CheckCircle2, MessageSquareWarning, PackageOpen, Plus } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { MY_TABS, sweepListings } from "@/lib/listings";
import { postingGate } from "@/lib/data/listing-form";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { TierTag } from "@/components/ui/tier-tag";
import { IconTile } from "@/components/ui/icon-tile";
import { StatusPill } from "@/components/listing/status-pill";
import { ListingRowActions } from "@/components/listing/listing-row-actions";
import { cn, formatNumber, formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("myListings") };
}

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string }> }) {
  const user = await requireUser("/dashboard/listings");
  const locale = await getLocale();
  const t = await getTranslations("listing");
  const tp = await getTranslations("panel");
  const { tab: tabParam, saved } = await searchParams;
  await sweepListings();

  const counts = await prisma.listing.groupBy({ by: ["status"], where: { sellerId: user.id }, _count: true });
  const countOf = (statuses: string[]) => counts.filter((c) => statuses.includes(c.status)).reduce((s, c) => s + c._count, 0);
  const firstWithItems = MY_TABS.find((x) => countOf(x.statuses) > 0)?.key ?? "live";
  const tab = MY_TABS.find((x) => x.key === tabParam) ?? MY_TABS.find((x) => x.key === firstWithItems)!;

  const [listings, gate] = await Promise.all([
    prisma.listing.findMany({
      where: { sellerId: user.id, status: { in: tab.statuses } },
      orderBy: { updatedAt: "desc" },
      include: {
        images: { orderBy: { order: "asc" }, take: 1 },
        claimedTier: true,
        approvedTier: true,
        category: { select: { name: true, nameBn: true } },
      },
    }),
    postingGate(user.id),
  ]);

  return (
    <>
      <PanelHeading
        title={tp("myListings")}
        subtitle={t("myListingsSubtitle", { active: formatNumber(gate.active, locale), max: Number.isFinite(gate.max) ? formatNumber(gate.max, locale) : "∞" })}
        action={<Link href="/dashboard/listings/new" className={buttonVariants({ size: "lg" })}><Plus /> {tp("addListing")}</Link>}
      />

      {saved && (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-2xl bg-leaf/10 px-4 py-3 text-sm font-semibold text-leaf">
          <CheckCircle2 className="size-4" /> {saved === "updated" ? t("savedUpdated") : t("savedSubmitted")}
        </p>
      )}

      <nav className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label={tp("myListings")}>
        {MY_TABS.map((x) => {
          const n = countOf(x.statuses);
          const active = x.key === tab.key;
          return (
            <Link
              key={x.key}
              href={`/dashboard/listings?tab=${x.key}`}
              aria-current={active ? "page" : undefined}
              className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition", active ? "border-foreground bg-foreground text-white" : "border-border bg-surface hover:border-border-strong")}
            >
              {t(`tab_${x.key}`)}
              <span className={cn("rounded-full px-1.5 text-xs", active ? "bg-white/20" : "bg-foreground/8")}>{formatNumber(n, locale)}</span>
            </Link>
          );
        })}
      </nav>

      {listings.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <IconTile color="#FF5A3C" className="size-14 rounded-2xl"><PackageOpen className="size-7" /></IconTile>
          <p className="font-semibold">{t("emptyTab")}</p>
          <Link href="/dashboard/listings/new" className={buttonVariants({ variant: "outline" })}><Plus /> {tp("addListing")}</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {listings.map((l) => {
            const tier = l.approvedTier ?? l.claimedTier;
            const lowered = l.approvedTier && l.approvedTier.percent !== l.claimedTier.percent;
            return (
              <li key={l.id} className="card flex flex-col gap-4 p-4 sm:flex-row" data-testid="my-listing" data-status={l.status}>
                <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-2xl bg-background sm:size-28">
                  {l.images[0] && <Image src={`/api/files/${l.images[0].url}`} alt="" fill sizes="112px" className="object-cover" unoptimized />}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={l.status} />
                    <TierTag percent={tier.percent} color={tier.color} locale={locale} size="sm" verified={!!l.approvedTier} />
                    {lowered && <span className="text-xs text-muted">{t("claimedWas", { p: formatNumber(l.claimedTier.percent, locale) })}</span>}
                  </div>
                  <p className="truncate font-display text-lg font-bold">
                    {l.status === "LIVE" ? <Link href={`/listing/${l.slug}`} className="hover:underline">{l.title}</Link> : l.title}
                  </p>
                  <p className="text-sm text-muted">
                    <span className="font-semibold text-foreground">{formatPrice(l.offerPrice, locale)}</span>{" "}
                    <span className="line-through">{formatPrice(l.verifiedOriginalPrice ?? l.originalPrice, locale)}</span> · {locale === "bn" ? l.category.nameBn : l.category.name} · {t("stockN", { n: formatNumber(l.stock, locale) })}
                  </p>
                  {l.moderatorNote && l.status !== "PENDING" && (
                    <p className="flex items-start gap-2 rounded-xl bg-tangerine/10 px-3 py-2 text-sm">
                      <MessageSquareWarning className="mt-0.5 size-4 shrink-0 text-tangerine" />
                      <span><span className="font-semibold">{t("moderatorNote")}:</span> {l.moderatorNote}</span>
                    </p>
                  )}
                  <ListingRowActions id={l.id} status={l.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
