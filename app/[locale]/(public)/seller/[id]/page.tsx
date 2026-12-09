import { notFound } from "next/navigation";
import { alternatesFor } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, MapPin, PackageOpen, Phone, Mail, IdCard, Star } from "lucide-react";
import { FacebookIcon } from "@/components/ui/brand-icons";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { ReportButton } from "@/components/reports/report-button";
import { Avatar } from "@/components/profile/avatar";
import { SellerBadge } from "@/components/profile/seller-badge";
import { ScoreRingSvg } from "@/components/profile/score-ring-svg";
import { badgeFor } from "@/lib/score";
import { locationLabel } from "@/config/locations";
import { formatNumber } from "@/lib/utils";
import { sweepListings } from "@/lib/listings";
import { DealCard } from "@/components/deals/deal-card";
import { cardsFor } from "@/lib/data/deals";
import { ReviewList, Stars } from "@/components/orders/review-list";

const RING_COLOR = { new: "#FF5A3C", trusted: "#2F6BFF", verified: "#E3A008" } as const;

async function getSeller(id: string) {
  return prisma.user.findFirst({
    where: { id, status: { not: "BANNED" }, deletedAt: null },
    select: {
      id: true, name: true, avatarUrl: true, bio: true, profileScore: true, ratingAvg: true, ratingCount: true,
      division: true, district: true, area: true, createdAt: true, status: true,
      phoneVerifiedAt: true, emailVerifiedAt: true, idVerifiedAt: true, facebookUrl: true,
      _count: { select: { listings: { where: { status: "LIVE" } }, ordersAsSeller: { where: { status: "COMPLETED" } } } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { id, locale } = await params;
  const s = await getSeller(id);
  return s ? { title: s.name ?? "Seller", description: s.bio?.slice(0, 150), alternates: alternatesFor(locale, `/seller/${id}`) } : {};
}

export default async function SellerPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const seller = await getSeller(id);
  if (!seller) notFound();
  const t = await getTranslations("seller");
  const viewer = await getCurrentUser();
  const badge = badgeFor(seller.profileScore);
  const since = new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric" }).format(seller.createdAt);
  const location = locationLabel(seller.division, seller.district, seller.area, locale);
  const checks = [
    { done: !!seller.phoneVerifiedAt, icon: Phone, label: t("phoneVerified"), color: "#12A150" },
    { done: !!seller.emailVerifiedAt, icon: Mail, label: t("emailVerified"), color: "#E0337E" },
    { done: !!seller.idVerifiedAt, icon: IdCard, label: t("idVerified"), color: "#7C4DFF" },
  ].filter((c) => c.done);
  const listingsHidden = seller.status === "SUSPENDED";
  await sweepListings();
  const deals = listingsHidden
    ? []
    : await cardsFor((await prisma.listing.findMany({ where: { sellerId: seller.id, status: "LIVE", approvedTierId: { not: null } }, orderBy: { approvedAt: "desc" }, take: 24, select: { id: true } })).map((l) => l.id));

  const reviews = await prisma.review.findMany({
    where: { sellerId: seller.id }, orderBy: { createdAt: "desc" }, take: 10,
    include: { buyer: { select: { name: true } }, order: { select: { items: { select: { titleSnapshot: true }, take: 1 } } } },
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="bg-dots absolute inset-x-0 top-0 h-28 opacity-60" aria-hidden />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar src={seller.avatarUrl} name={seller.name} size={112} className="ring-4" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-extrabold tracking-tight">{seller.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <SellerBadge score={seller.profileScore} />
              {seller.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sun/20 px-3 py-1.5 text-sm font-semibold">
                  <Star className="size-4 fill-sun text-sun" /> {formatNumber(Number(seller.ratingAvg.toFixed(1)), locale)} · {t("reviews", { count: formatNumber(seller.ratingCount, locale) })}
                </span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              {location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-tangerine" /> {location}</span>}
              <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4 text-sky" /> {t("memberSince", { date: since })}</span>
              {seller.facebookUrl && (
                <a href={seller.facebookUrl} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1.5 hover:text-foreground"><FacebookIcon className="size-4 text-[#1877F2]" /> Facebook</a>
              )}
              {viewer?.id !== seller.id && <ReportButton userId={seller.id} loginHref={viewer ? undefined : `${locale === "bn" ? "/bn" : ""}/login?callbackUrl=${encodeURIComponent(`/seller/${seller.id}`)}`} />}
            </div>
          </div>
          <div className="relative grid shrink-0 place-items-center self-center">
            <ScoreRingSvg score={seller.profileScore} color={RING_COLOR[badge.key]} size={120} />
            <div className="absolute text-center">
              <p className="font-display text-2xl font-extrabold leading-none">{formatNumber(seller.profileScore, locale)}%</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t("score")}</p>
            </div>
          </div>
        </div>
        {seller.bio && <p className="relative mt-6 max-w-2xl whitespace-pre-line leading-relaxed">{seller.bio}</p>}
        {checks.length > 0 && (
          <div className="relative mt-6 flex flex-wrap gap-2">
            {checks.map((c) => (
              <span key={c.label} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium">
                <c.icon className="size-4" style={{ color: c.color }} /> {c.label}
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Stat value={formatNumber(seller._count.listings, locale)} label={t("liveDeals")} color="#FF5A3C" />
        <Stat value={formatNumber(seller._count.ordersAsSeller, locale)} label={t("completedSales")} color="#12A150" />
        <Stat value={formatNumber(seller.ratingCount, locale)} label={t("ratings")} color="#D99A00" className="col-span-2 sm:col-span-1" />
      </div>

      <section className="mt-8">
        <h2 className="font-display text-xl font-bold">{t("liveDeals")}</h2>
        {deals.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {deals.map((d) => <DealCard key={d.id} deal={d} locale={locale} />)}
          </div>
        ) : (
          <div className="card mt-4 flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="icon-tile size-16 rounded-3xl" style={{ ["--c" as string]: "#FF5A3C" }}><PackageOpen className="size-8" /></span>
            <p className="font-semibold">{listingsHidden ? t("listingsHidden") : t("noDeals")}</p>
          </div>
        )}
      </section>

      <section className="mt-10" data-testid="seller-reviews">
        <h2 className="flex flex-wrap items-center gap-3 font-display text-xl font-bold">
          {t("reviewsTitle")}
          {seller.ratingCount > 0 && <span className="flex items-center gap-2 text-base font-semibold"><Stars value={seller.ratingAvg} /> {formatNumber(Number(seller.ratingAvg.toFixed(1)), locale)}</span>}
        </h2>
        <div className="mt-4">
          <ReviewList locale={locale} empty={t("noReviews")} rows={reviews.map((r) => ({ ...r, who: r.buyer.name ? r.buyer.name.split(" ")[0] : null, title: r.order.items[0]?.titleSnapshot ?? "" }))} />
        </div>
      </section>
    </div>
  );
}

function Stat({ value, label, color, className }: { value: string; label: string; color: string; className?: string }) {
  return (
    <div className={`card p-5 ${className ?? ""}`}>
      <p className="font-display text-3xl font-extrabold" style={{ color }}>{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}
