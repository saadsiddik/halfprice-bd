import { notFound } from "next/navigation";
import { alternatesFor } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BadgeCheck, Bike, MapPin, ShieldCheck, Star, Store, Truck, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sweepListings, attributesFor } from "@/lib/listings";
import { Link } from "@/i18n/navigation";
import { TierTag } from "@/components/ui/tier-tag";
import { IconTile } from "@/components/ui/icon-tile";
import { Avatar } from "@/components/profile/avatar";
import { SellerBadge } from "@/components/profile/seller-badge";
import { locationLabel } from "@/config/locations";
import { formatNumber, formatPrice } from "@/lib/utils";
import { getCurrentUser } from "@/lib/session";
import { ReportButton } from "@/components/reports/report-button";
import { similarDeals, wishlistedIds } from "@/lib/data/deals";
import { siteConfig } from "@/config/site";
import { Gallery } from "@/components/deals/gallery";
import { PriceDrop } from "@/components/deals/price-drop";
import { WishButton } from "@/components/deals/wish-button";
import { BuyNow } from "@/components/deals/buy-now";
import { ViewPing } from "@/components/deals/view-ping";
import { DealCard } from "@/components/deals/deal-card";

/**
 * Public listing page. Live deals can be bought; deals that were approved but are now sold out,
 * expired or paused stay viewable (so order links keep working) with a notice and no Buy button.
 * Never-approved or back-in-review deals have no approvedTier and stay 404 (spec rule 4).
 * Gallery (swipe, thumbnails, zoom) · price drop · Buy Now · wishlist · similar deals · JSON-LD.
 */
async function getListing(slug: string) {
  await sweepListings();
  return prisma.listing.findFirst({
    where: { slug, status: { in: ["LIVE", "SOLD_OUT", "EXPIRED", "PAUSED"] }, approvedTierId: { not: null }, seller: { status: "ACTIVE" } },
    include: {
      images: { orderBy: { order: "asc" } },
      approvedTier: true,
      attributes: true,
      category: { include: { parent: true } },
      seller: { select: { id: true, name: true, avatarUrl: true, profileScore: true, ratingAvg: true, ratingCount: true } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { slug, locale } = await params;
  const l = await getListing(slug);
  if (!l) return {};
  const og = `/api/og/listing/${l.slug}`;
  const description = l.description.slice(0, 155);
  return {
    title: l.title,
    description,
    alternates: alternatesFor(locale, `/listing/${l.slug}`),
    openGraph: { type: "website", title: l.title, description, url: alternatesFor(locale, `/listing/${l.slug}`).canonical, images: [{ url: og, width: 1200, height: 630, alt: l.title }] },
    twitter: { card: "summary_large_image", title: l.title, description, images: [og] },
    ...(l.approvedTier && l.status === "LIVE" ? {} : { robots: { index: false } }),
  };
}

export default async function ListingPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const l = await getListing(slug);
  if (!l || !l.approvedTier) notFound();
  const bn = locale === "bn";
  const t = await getTranslations("listing");
  const attrDefs = await attributesFor(l.categoryId);
  const original = l.verifiedOriginalPrice ?? l.originalPrice;
  const icons = { seller: Bike, courier: Truck, pickup: Store } as const;
  const tier = l.approvedTier;
  const user = await getCurrentUser();
  const [wished, similar] = await Promise.all([
    wishlistedIds(user?.id, [l.id]),
    similarDeals({ id: l.id, categoryId: l.categoryId, tierPercent: tier.percent }),
  ]);
  const similarWished = await wishlistedIds(user?.id, similar.map((d) => d.id));
  const here = `${bn ? "/bn" : ""}/listing/${l.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: l.title,
    description: l.description.slice(0, 500),
    image: l.images.map((i) => `${siteConfig.url}/api/files/${i.url}`),
    ...(l.brand ? { brand: { "@type": "Brand", name: l.brand } } : {}),
    itemCondition: `https://schema.org/${l.condition === "new" ? "NewCondition" : l.condition === "refurbished" ? "RefurbishedCondition" : "UsedCondition"}`,
    offers: {
      "@type": "Offer",
      price: l.offerPrice,
      priceCurrency: "BDT",
      availability: l.status === "LIVE" && l.stock > 0 ? "https://schema.org/InStock" : l.status === "SOLD_OUT" ? "https://schema.org/SoldOut" : "https://schema.org/Discontinued",
      url: `${siteConfig.url}${here}`,
      ...(l.dealEndsAt ? { priceValidUntil: l.dealEndsAt.toISOString().slice(0, 10) } : {}),
      seller: { "@type": "Person", name: l.seller.name ?? "Seller" },
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ViewPing id={l.id} />
      <p className="mb-4 text-sm text-muted">
        <Link href={`/category/${l.category.parent?.slug ?? l.category.slug}`} className="hover:underline">{bn ? l.category.parent?.nameBn ?? l.category.nameBn : l.category.parent?.name ?? l.category.name}</Link>
        {l.category.parent && <> › <Link href={`/category/${l.category.slug}`} className="hover:underline">{bn ? l.category.nameBn : l.category.name}</Link></>}
      </p>
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Gallery images={l.images.map((i) => i.url)} title={l.title} slug={l.slug} badge={<TierTag percent={tier.percent} color={tier.color} locale={locale} size="lg" verified />} />

        <div className="space-y-5">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-leaf/12 px-3 py-1 text-xs font-bold text-leaf" data-testid="verified-badge">
            <BadgeCheck className="size-4" /> {t("verifiedBadge", { p: formatNumber(tier.percent, locale) })}
          </p>
          <div className="flex items-start gap-3">
            <h1 className="flex-1 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{l.title}</h1>
            <WishButton listingId={l.id} initial={wished.length > 0} size="lg" className="shrink-0" />
          </div>
          <div className="rounded-3xl border border-border bg-surface p-5" style={{ ["--t" as string]: tier.color }}>
            <PriceDrop offer={l.offerPrice} original={original} locale={locale} size="lg" />
            <p className="mt-2 text-sm font-semibold text-leaf">{t("youSave", { amount: formatPrice(original - l.offerPrice, locale) })}</p>
            {l.status !== "LIVE" ? (
              <p className="mt-4 rounded-2xl bg-foreground/5 p-4 text-sm font-semibold" data-testid="deal-unavailable">{t(`unavailable_${l.status}`)}</p>
            ) : <div className="mt-4"><BuyNow listingId={l.id} loggedIn={!!user} own={user?.id === l.sellerId} stock={l.stock} cover={l.images[0]?.url ?? null} loginHref={`${bn ? "/bn" : ""}/login?callbackUrl=${encodeURIComponent(here)}`} /></div>}
          </div>

          <div className="card space-y-3 p-5 text-sm">
            <p className="flex items-center gap-2"><MapPin className="size-4 text-tangerine" /> {locationLabel(l.division, l.district, l.area, locale)}</p>
            <div className="flex flex-wrap gap-2">
              {l.deliveryOptions.map((d) => {
                const Icon = icons[d as keyof typeof icons] ?? Truck;
                return <span key={d} className="inline-flex items-center gap-1.5 rounded-full bg-foreground/5 px-3 py-1.5 font-medium"><Icon className="size-4" /> {t(`delivery_${d}` as never)}</span>;
              })}
            </div>
            <p className="text-muted">{t("chargesLine", { inside: formatPrice(l.deliveryInsideDhaka, locale), outside: formatPrice(l.deliveryOutsideDhaka, locale) })}</p>
            <p className="flex items-center gap-2"><Wallet className="size-4 text-leaf" /> {t(`pay_${l.allowCod && l.allowAdvance ? "both" : l.allowCod ? "cod" : "advance"}`)}</p>
          </div>

          <Link href={`/seller/${l.seller.id}`} className="card card-hover flex items-center gap-3 p-4">
            <Avatar src={l.seller.avatarUrl} name={l.seller.name} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{l.seller.name}</span>
              <span className="flex flex-wrap items-center gap-2">
                <SellerBadge score={l.seller.profileScore} size="sm" />
                {l.seller.ratingCount > 0 && <span className="flex items-center gap-1 text-xs font-semibold" data-testid="seller-rating"><Star className="size-3.5 fill-sun text-sun" /> {formatNumber(Number(l.seller.ratingAvg.toFixed(1)), locale)} ({formatNumber(l.seller.ratingCount, locale)})</span>}
              </span>
            </span>
            <IconTile color="#12A150" className="size-10 rounded-xl"><ShieldCheck className="size-5" /></IconTile>
          </Link>
          {user?.id !== l.sellerId && <ReportButton listingId={l.id} loginHref={user ? undefined : `${bn ? "/bn" : ""}/login?callbackUrl=${encodeURIComponent(here)}`} className="self-start" />}
        </div>
      </div>

      <section className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="card p-6">
          <h2 className="font-display text-xl font-bold">{t("description")}</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed">{l.description}</p>
        </div>
        <div className="card p-6">
          <h2 className="font-display text-xl font-bold">{t("details")}</h2>
          <dl className="mt-3 divide-y divide-border text-sm">
            <div className="flex justify-between py-2"><dt className="text-muted">{t("condition")}</dt><dd className="font-medium">{t(`cond_${l.condition}` as never)}</dd></div>
            {l.brand && <div className="flex justify-between py-2"><dt className="text-muted">{t("brand")}</dt><dd className="font-medium">{l.brand}</dd></div>}
            {l.attributes.map((a) => {
              const d = attrDefs.find((x) => x.id === a.attributeId);
              if (!d || d.key === "brand") return null;
              return <div key={a.attributeId} className="flex justify-between py-2"><dt className="text-muted">{bn ? d.nameBn ?? d.name : d.name}</dt><dd className="font-medium">{a.value}</dd></div>;
            })}
            <div className="flex justify-between py-2"><dt className="text-muted">{t("stock")}</dt><dd className="font-medium">{formatNumber(l.stock, locale)}</dd></div>
          </dl>
        </div>
      </section>

      {similar.length > 0 && (
        <section className="mt-12" data-testid="similar">
          <h2 className="font-display text-2xl font-extrabold">{t("similar")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {similar.slice(0, 8).map((d) => <DealCard key={d.id} deal={d} locale={locale} wished={similarWished.includes(d.id)} />)}
          </div>
        </section>
      )}
    </div>
  );
}
