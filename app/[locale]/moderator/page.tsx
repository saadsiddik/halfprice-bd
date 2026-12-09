import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Clock, Hourglass, Inbox, MessageSquareWarning, ShieldCheck, ShieldAlert } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { flagsFor } from "@/lib/fraud";
import { sweepListings } from "@/lib/listings";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { TierTag } from "@/components/ui/tier-tag";
import { IconTile } from "@/components/ui/icon-tile";
import { SellerBadge } from "@/components/profile/seller-badge";
import { cn, formatNumber, formatPrice, hoursAgo, hoursSince } from "@/lib/utils";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("reviewQueue") };
}

export default async function ModeratorQueue({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const me = await requireRole(["MODERATOR", "ADMIN"], "/moderator");
  const locale = await getLocale();
  const t = await getTranslations("moderation");
  const tp = await getTranslations("panel");
  const { view } = await searchParams;
  const showChanges = view === "changes";
  await sweepListings();

  const dayAgo = hoursAgo(24);
  const [pending, changes, old, items] = await Promise.all([
    prisma.listing.count({ where: { status: "PENDING", sellerId: { not: me.id } } }),
    prisma.listing.count({ where: { status: "CHANGES_REQUESTED" } }),
    prisma.listing.count({ where: { status: "PENDING", sellerId: { not: me.id }, submittedAt: { lt: dayAgo } } }),
    prisma.listing.findMany({
      where: { status: showChanges ? "CHANGES_REQUESTED" : "PENDING", sellerId: { not: me.id } },
      orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
      take: 200,
      include: {
        images: { orderBy: { order: "asc" }, take: 1 },
        claimedTier: true,
        seller: { select: { id: true, name: true, profileScore: true, createdAt: true } },
        category: { select: { name: true, nameBn: true } },
      },
    }),
  ]);
  // Fraud-flagged first, then Verified Sellers (score 80+), then oldest first.
  const flags = await flagsFor(items);
  const queue = [...items].sort((a, b) => Number(flags.has(b.id)) - Number(flags.has(a.id)) || Number(b.seller.profileScore >= 80) - Number(a.seller.profileScore >= 80));

  const counters = [
    { label: t("pending"), value: pending, color: "#2F6BFF", icon: <Inbox className="size-6" />, href: "/moderator" },
    { label: t("changesRequested"), value: changes, color: "#F26A00", icon: <MessageSquareWarning className="size-6" />, href: "/moderator?view=changes" },
    { label: t("over24h"), value: old, color: "#E0337E", icon: <Hourglass className="size-6" />, href: "/moderator" },
  ];

  return (
    <>
      <PanelHeading
        title={tp("reviewQueue")}
        subtitle={t("queueSubtitle")}
        action={queue[0] && !showChanges ? <Link href={`/moderator/review/${queue[0].id}`} className={buttonVariants({ size: "lg" })}>{t("startReviewing")}</Link> : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {counters.map((c) => (
          <Link key={c.label} href={c.href} className="card card-hover flex items-center gap-4 p-5">
            <IconTile color={c.color} className="size-12 rounded-2xl">{c.icon}</IconTile>
            <div>
              <p className="text-sm text-muted">{c.label}</p>
              <p className="font-display text-3xl font-extrabold" data-testid={`count-${c.label}`}>{formatNumber(c.value, locale)}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-8 flex items-center gap-2">
        <Link href="/moderator" className={cn("rounded-full px-4 py-2 text-sm font-semibold", !showChanges ? "bg-foreground text-white" : "hover:bg-foreground/5")}>{t("pending")}</Link>
        <Link href="/moderator?view=changes" className={cn("rounded-full px-4 py-2 text-sm font-semibold", showChanges ? "bg-foreground text-white" : "hover:bg-foreground/5")}>{t("changesRequested")}</Link>
      </div>

      {queue.length === 0 ? (
        <div className="card mt-4 flex flex-col items-center gap-3 p-10 text-center">
          <IconTile color="#12A150" className="size-14 rounded-2xl"><ShieldCheck className="size-7" /></IconTile>
          <p className="font-semibold">{t("queueEmpty")}</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {queue.map((l) => {
            const waited = hoursSince(l.submittedAt ?? l.createdAt);
            return (
              <li key={l.id}>
                <Link href={`/moderator/review/${l.id}`} className="card card-hover flex items-center gap-4 p-3 sm:p-4" data-testid="queue-item">
                  <span className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-background">
                    {l.images[0] && <Image src={`/api/files/${l.images[0].url}`} alt="" fill sizes="80px" className="object-cover" unoptimized />}
                  </span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block truncate font-display font-bold">{l.title}</span>
                    {flags.get(l.id)?.map((f) => (
                      <span key={f} className="mr-1 inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger" data-testid="fraud-flag" data-flag={f}>
                        <ShieldAlert className="size-3" /> {t(`flag_${f}`)}
                      </span>
                    ))}
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span>{l.seller.name}</span>
                      <SellerBadge score={l.seller.profileScore} size="sm" />
                      <span>· {locale === "bn" ? l.category.nameBn : l.category.name}</span>
                    </span>
                    <span className="block text-sm">
                      <span className="font-semibold">{formatPrice(l.offerPrice, locale)}</span>{" "}
                      <span className="text-muted line-through">{formatPrice(l.originalPrice, locale)}</span>{" "}
                      <span className="text-muted">· {t("realN", { n: formatNumber(l.realDiscount, locale) })}</span>
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-2">
                    <TierTag percent={l.claimedTier.percent} color={l.claimedTier.color} locale={locale} size="sm" />
                    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", waited >= 24 ? "text-berry" : "text-muted")}>
                      <Clock className="size-3.5" /> {t("waitedH", { n: formatNumber(waited, locale) })}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
