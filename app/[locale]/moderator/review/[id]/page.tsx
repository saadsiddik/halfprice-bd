import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AlertTriangle, ArrowLeft, ExternalLink, FileImage, History, Link2, Search } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { attributesFor } from "@/lib/listings";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { TierTag } from "@/components/ui/tier-tag";
import { Avatar } from "@/components/profile/avatar";
import { SellerBadge } from "@/components/profile/seller-badge";
import { StatusPill } from "@/components/listing/status-pill";
import { ReviewPanel } from "@/components/moderation/review-panel";
import { locationLabel } from "@/config/locations";
import { formatNumber, formatPrice, hoursSince } from "@/lib/utils";

export const metadata = { robots: { index: false } };

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole(["MODERATOR", "ADMIN"], `/moderator/review/${id}`);
  const locale = await getLocale();
  const bn = locale === "bn";
  const t = await getTranslations("moderation");
  const tl = await getTranslations("listing");

  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      images: { orderBy: { order: "asc" } },
      attributes: true,
      claimedTier: true,
      approvedTier: true,
      category: { include: { parent: true } },
      seller: { select: { id: true, name: true, avatarUrl: true, profileScore: true, phoneVerifiedAt: true, createdAt: true } },
      moderationActions: { orderBy: { createdAt: "desc" }, include: { moderator: { select: { name: true } } } },
    },
  });
  if (!listing) notFound();

  const [attrDefs, tiers, sellerStats, nextItem] = await Promise.all([
    attributesFor(listing.categoryId),
    prisma.discountTier.findMany({ where: { active: true }, orderBy: { percent: "asc" }, select: { percent: true, color: true, name: true, nameBn: true } }),
    prisma.moderationAction.groupBy({ by: ["action"], where: { listing: { sellerId: listing.sellerId } }, _count: true }),
    prisma.listing.findFirst({
      where: { status: "PENDING", sellerId: { not: me.id }, id: { not: id } },
      orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    }),
  ]);
  const stat = (actions: string[]) => sellerStats.filter((s) => actions.includes(s.action)).reduce((n, s) => n + s._count, 0);
  const approved = stat(["approve", "approve_new_tier"]);
  const rejected = stat(["reject"]);
  const lowered = stat(["approve_new_tier", "change_tier"]);

  const own = listing.sellerId === me.id;
  const reviewable = listing.status === "PENDING" && !own;
  const q = encodeURIComponent(listing.title);
  const checks = [
    { label: "Google", href: `https://www.google.com/search?q=${q}+price+bd`, color: "#2F6BFF" },
    { label: "Daraz", href: `https://www.daraz.com.bd/catalog/?q=${q}`, color: "#F26A00" },
    { label: "Bikroy", href: `https://bikroy.com/en/ads?query=${q}`, color: "#12A150" },
  ];
  const attrName = (attrId: string) => {
    const a = attrDefs.find((d) => d.id === attrId);
    return a ? (bn ? a.nameBn ?? a.name : a.name) : attrId;
  };
  const expiry = listing.attributes.find((a) => attrDefs.find((d) => d.id === a.attributeId)?.key === "expiry_date");
  const expired = expiry && new Date(expiry.value) < new Date(new Date().toDateString());
  const waited = hoursSince(listing.submittedAt ?? listing.createdAt);
  const shownTier = listing.approvedTier ?? listing.claimedTier;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/moderator" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft /> {t("backToQueue")}</Link>
        <div className="flex items-center gap-2 text-sm text-muted">
          <StatusPill status={listing.status} />
          <span>{t("waitedH", { n: formatNumber(Math.max(0, waited), locale) })}</span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        {/* ---------------------------------------------------------- left: the item */}
        <div className="space-y-5">
          <div className="card overflow-hidden p-0">
            <a href={`/api/files/${listing.images[0]?.url}`} target="_blank" rel="noreferrer" aria-label={`${tl("photos")} 1`} className="relative block aspect-[4/3] bg-background">
              {listing.images[0] && <Image src={`/api/files/${listing.images[0].url}`} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-contain" unoptimized />}
              <span className="absolute left-3 top-3 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-white">{tl("cover")}</span>
            </a>
            {listing.images.length > 1 && (
              <div className="grid grid-cols-5 gap-2 border-t border-border p-3 sm:grid-cols-9">
                {listing.images.slice(1).map((img, i) => (
                  <a key={img.id} href={`/api/files/${img.url}`} target="_blank" rel="noreferrer" aria-label={`${tl("photos")} ${i + 2}`} className="relative aspect-square overflow-hidden rounded-xl border border-border">
                    <Image src={`/api/files/${img.url}`} alt="" fill sizes="96px" className="object-cover" unoptimized />
                  </a>
                ))}
              </div>
            )}
            <div className="space-y-4 p-5 sm:p-6">
              <p className="text-xs font-semibold text-muted">
                {listing.category.parent ? `${bn ? listing.category.parent.nameBn : listing.category.parent.name} › ` : ""}
                {bn ? listing.category.nameBn : listing.category.name}
              </p>
              <h1 className="font-display text-2xl font-extrabold leading-tight" data-testid="review-title">{listing.title}</h1>
              {expired && (
                <p className="flex items-center gap-2 rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
                  <AlertTriangle className="size-4" /> {t("expiredWarning", { date: expiry!.value })}
                </p>
              )}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                <div><dt className="text-muted">{tl("condition")}</dt><dd className="font-medium">{tl(`cond_${listing.condition}` as never)}</dd></div>
                {listing.brand && <div><dt className="text-muted">{tl("brand")}</dt><dd className="font-medium">{listing.brand}</dd></div>}
                {listing.attributes.filter((a) => attrDefs.find((d) => d.id === a.attributeId)?.key !== "brand").map((a) => (
                  <div key={a.attributeId}><dt className="text-muted">{attrName(a.attributeId)}</dt><dd className="font-medium">{a.value}</dd></div>
                ))}
                <div><dt className="text-muted">{tl("stock")}</dt><dd className="font-medium">{formatNumber(listing.stock, locale)}</dd></div>
                <div><dt className="text-muted">{tl("location")}</dt><dd className="font-medium">{locationLabel(listing.division, listing.district, listing.area, locale)}</dd></div>
                <div><dt className="text-muted">{tl("delivery")}</dt><dd className="font-medium">{listing.deliveryOptions.map((d) => tl(`delivery_${d}` as never)).join(", ")}</dd></div>
                {listing.dealEndsAt && <div><dt className="text-muted">{tl("dealEnds")}</dt><dd className="font-medium">{listing.dealEndsAt.toLocaleDateString(bn ? "bn-BD" : "en-GB")}</dd></div>}
              </dl>
              <p className="whitespace-pre-line text-sm leading-relaxed">{listing.description}</p>
            </div>
          </div>

          {listing.moderationActions.length > 0 && (
            <div className="card p-5">
              <p className="mb-3 flex items-center gap-2 font-display font-bold"><History className="size-4 text-grape" /> {t("history")}</p>
              <ol className="space-y-2 text-sm">
                {listing.moderationActions.map((a) => (
                  <li key={a.id} className="flex flex-wrap gap-x-2 border-l-2 border-border pl-3">
                    <span className="font-semibold">{t(`act_${a.action}` as never)}</span>
                    <span className="text-muted">· {a.moderator.name} · {a.createdAt.toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>
                    {a.reason && <span className="w-full text-muted">“{a.reason}”</span>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* ---------------------------------------------------------- right: the decision */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-muted">{listing.approvedTier ? t("currentTier") : t("sellerClaims")}</p>
              <TierTag percent={shownTier.percent} color={shownTier.color} locale={locale} size="md" verified={!!listing.approvedTier} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-background p-3"><dt className="text-muted">{tl("originalPrice")}</dt><dd className="font-display text-lg font-bold">{formatPrice(listing.originalPrice, locale)}</dd></div>
              <div className="rounded-2xl bg-background p-3"><dt className="text-muted">{tl("offerPrice")}</dt><dd className="font-display text-lg font-bold">{formatPrice(listing.offerPrice, locale)}</dd></div>
              <div className="col-span-2 flex items-center justify-between rounded-2xl bg-leaf/10 p-3">
                <dt className="font-semibold">{tl("realDiscount")}</dt>
                <dd className="font-display text-2xl font-extrabold text-leaf" data-testid="review-real">{formatNumber(listing.realDiscount, locale)}%</dd>
              </div>
              {listing.verifiedOriginalPrice && (
                <div className="col-span-2 rounded-2xl bg-sky/10 p-3"><dt className="text-muted">{t("verifiedOriginal")}</dt><dd className="font-bold">{formatPrice(listing.verifiedOriginalPrice, locale)}</dd></div>
              )}
            </dl>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted"><Search className="size-3.5" /> {t("quickCheck")}</p>
              <div className="grid grid-cols-3 gap-2">
                {checks.map((c) => (
                  <a key={c.label} href={c.href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center justify-center gap-1 rounded-full border border-border-strong py-2 text-xs font-bold hover:border-foreground" style={{ color: c.color }}>
                    {c.label} <ExternalLink className="size-3" />
                  </a>
                ))}
              </div>
            </div>
            {(listing.proofUrl || listing.proofKey) && (
              <div className="space-y-2 rounded-2xl border border-dashed border-border-strong p-3 text-sm">
                <p className="font-semibold">{tl("proofTitle")}</p>
                {listing.proofUrl && <a href={listing.proofUrl} target="_blank" rel="noreferrer noopener nofollow" className="flex items-center gap-1.5 break-all text-sky underline"><Link2 className="size-4 shrink-0" /> {listing.proofUrl}</a>}
                {listing.proofKey && <a href={`/api/files/${listing.proofKey}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sky underline"><FileImage className="size-4" /> {t("openReceipt")}</a>}
              </div>
            )}
          </div>

          <div className="card space-y-3 p-5">
            <div className="flex items-center gap-3">
              <Avatar name={listing.seller.name ?? "?"} src={listing.seller.avatarUrl} size={44} />
              <div className="min-w-0 flex-1">
                <Link href={`/seller/${listing.seller.id}`} className="block truncate font-semibold hover:underline">{listing.seller.name}</Link>
                <SellerBadge score={listing.seller.profileScore} size="sm" />
              </div>
              <p className="text-right"><span className="block font-display text-2xl font-extrabold">{formatNumber(listing.seller.profileScore, locale)}%</span><span className="text-xs text-muted">{t("score")}</span></p>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-2xl bg-leaf/10 p-2"><dd className="font-display text-lg font-bold text-leaf">{formatNumber(approved, locale)}</dd><dt className="text-muted">{t("approvedCount")}</dt></div>
              <div className="rounded-2xl bg-danger/8 p-2"><dd className="font-display text-lg font-bold text-danger">{formatNumber(rejected, locale)}</dd><dt className="text-muted">{t("rejectedCount")}</dt></div>
              <div className="rounded-2xl bg-sky/10 p-2"><dd className="font-display text-lg font-bold text-sky">{formatNumber(lowered, locale)}</dd><dt className="text-muted">{t("loweredCount")}</dt></div>
            </dl>
          </div>

          <div className="card p-5">
            {own ? (
              <p className="rounded-2xl bg-danger/8 px-4 py-3 text-sm font-medium text-danger" data-testid="own-listing">{t("ownListing")}</p>
            ) : reviewable ? (
              <ReviewPanel
                listingId={listing.id}
                claimed={listing.claimedTier.percent}
                originalPrice={listing.originalPrice}
                offerPrice={listing.offerPrice}
                verifiedOriginalPrice={listing.verifiedOriginalPrice}
                tiers={tiers}
                nextId={nextItem?.id ?? null}
              />
            ) : listing.status === "LIVE" ? (
              <div className="space-y-3">
                <p className="text-sm text-muted">{t("liveHint")}</p>
                <Link href={`/moderator/listings?q=${encodeURIComponent(listing.id)}`} className={buttonVariants({ variant: "outline", className: "w-full" })}>{t("manageLive")}</Link>
              </div>
            ) : (
              <p className="text-sm text-muted">{t("alreadyDecided")}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
