import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BadgeCheck, Bike, MapPin, ShieldCheck, Store, Truck, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sweepListings, attributesFor } from "@/lib/listings";
import { Link } from "@/i18n/navigation";
import { TierTag } from "@/components/ui/tier-tag";
import { IconTile } from "@/components/ui/icon-tile";
import { Avatar } from "@/components/profile/avatar";
import { SellerBadge } from "@/components/profile/seller-badge";
import { locationLabel } from "@/config/locations";
import { formatNumber, formatPrice } from "@/lib/utils";

/**
 * Basic public listing page. Only LIVE listings exist for the public (spec rule 4).
 * Phase 4 adds the full gallery, 3D tilt, related deals and Buy Now.
 */
async function getListing(slug: string) {
  await sweepListings();
  return prisma.listing.findFirst({
    where: { slug, status: "LIVE", seller: { status: "ACTIVE" } },
    include: {
      images: { orderBy: { order: "asc" } },
      approvedTier: true,
      attributes: true,
      category: { include: { parent: true } },
      seller: { select: { id: true, name: true, avatarUrl: true, profileScore: true } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await getListing(slug);
  return l ? { title: l.title, description: l.description.slice(0, 155) } : {};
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <p className="mb-4 text-sm text-muted">
        <Link href="/categories" className="hover:underline">{bn ? l.category.parent?.nameBn ?? l.category.nameBn : l.category.parent?.name ?? l.category.name}</Link>
        {l.category.parent && <> › {bn ? l.category.nameBn : l.category.name}</>}
      </p>
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-3">
          <div className="card relative aspect-square overflow-hidden p-0">
            <Image src={`/api/files/${l.images[0].url}`} alt={l.title} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" unoptimized />
            <span className="absolute left-4 top-4"><TierTag percent={l.approvedTier.percent} color={l.approvedTier.color} locale={locale} size="lg" verified /></span>
          </div>
          {l.images.length > 1 && (
            <div className="grid grid-cols-5 gap-2">
              {l.images.slice(1).map((img) => (
                <a key={img.id} href={`/api/files/${img.url}`} target="_blank" rel="noreferrer" className="card relative aspect-square overflow-hidden p-0">
                  <Image src={`/api/files/${img.url}`} alt="" fill sizes="120px" className="object-cover" unoptimized />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-leaf/12 px-3 py-1 text-xs font-bold text-leaf" data-testid="verified-badge">
            <BadgeCheck className="size-4" /> {t("verifiedBadge", { p: formatNumber(l.approvedTier.percent, locale) })}
          </p>
          <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{l.title}</h1>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-display text-5xl font-extrabold tracking-tight">{formatPrice(l.offerPrice, locale)}</span>
            <span className="text-xl text-muted line-through decoration-brand decoration-2">{formatPrice(original, locale)}</span>
          </div>
          <p className="text-sm font-semibold text-leaf">{t("youSave", { amount: formatPrice(original - l.offerPrice, locale) })}</p>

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

          <div className="rounded-3xl border border-dashed border-border-strong p-5 text-sm text-muted">{t("orderingSoon")}</div>

          <Link href={`/seller/${l.seller.id}`} className="card card-hover flex items-center gap-3 p-4">
            <Avatar src={l.seller.avatarUrl} name={l.seller.name} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{l.seller.name}</span>
              <SellerBadge score={l.seller.profileScore} size="sm" />
            </span>
            <IconTile color="#12A150" className="size-10 rounded-xl"><ShieldCheck className="size-5" /></IconTile>
          </Link>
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
    </div>
  );
}
