import { alternatesFor } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, BadgeCheck, Calculator, Clock, Flame, HandCoins, PackageOpen, ShieldCheck, Tag, Truck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { IconTile, ACCENTS } from "@/components/ui/icon-tile";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { Avatar } from "@/components/profile/avatar";
import { SellerBadge } from "@/components/profile/seller-badge";
import { DealCard } from "@/components/deals/deal-card";
import { TierOrbs } from "@/components/home/tier-orbs";
import { getCategoryTree, getTiers } from "@/lib/data/catalog";
import { findDeals, tierCounts, topSellers, trendingDeals, wishlistedIds } from "@/lib/data/deals";
import { parseDealQuery } from "@/lib/deal-query";
import { getCurrentUser } from "@/lib/session";
import { formatNumber } from "@/lib/utils";
import { homeExtras } from "@/lib/data/home";
import { CountdownCube } from "@/components/home/countdown-cube";
import { publicUrl } from "@/lib/storage";
import Image from "next/image";
import { Sparkles, Zap } from "lucide-react";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { alternates: alternatesFor(locale, "/") };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tb = await getTranslations("browse");
  const tx = await getTranslations("homeX");
  const [tiers, categories, counts, trending, newest, sellers, user, extra] = await Promise.all([
    getTiers(), getCategoryTree(), tierCounts(), trendingDeals(8), findDeals(parseDealQuery({ sort: "newest" }), null, 8), topSellers(6), getCurrentUser(), homeExtras(locale),
  ]);
  const wished = await wishlistedIds(user?.id, [...trending, ...newest.items, ...extra.featured, ...(extra.flash?.items ?? []), ...(extra.dealOfDay ? [extra.dealOfDay] : [])].map((d) => d.id));
  const hasDeals = newest.items.length > 0;

  return (
    <div>
      {/* ---------------------------------------------------------------- HERO */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="bg-dots absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 md:grid-cols-[1.05fr_1fr] md:py-20">
          <div className="animate-drop-in">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1.5 pl-1.5 pr-4 text-sm font-semibold shadow-[var(--shadow-soft)]">
              <span className="grid size-6 place-items-center rounded-full bg-leaf text-white"><BadgeCheck className="size-4" /></span>
              {t("badge")}
            </span>
            <h1 className="mt-6 font-display text-[3.4rem] font-extrabold leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
              {extra.heroTitle ? <span data-testid="hero-custom">{extra.heroTitle}</span> : (
                <>
                  {t("title")}
                  <br />
                  <span className="text-brand">{t("titleAccentA")}</span> <span className="scribble">{t("titleAccentB")}</span>
                </>
              )}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">{extra.heroSubtitle || t("subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/search" className={buttonVariants({ size: "lg" })}>
                {t("browse")} <ArrowRight />
              </Link>
              <Link href="/dashboard/listings/new" className={buttonVariants({ size: "lg", variant: "outline" })}>
                <Tag className="text-brand" /> {t("post")}
              </Link>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
              {[
                { icon: ShieldCheck, color: "#12A150", text: t("trust1") },
                { icon: HandCoins, color: "#F26A00", text: t("trust2") },
                { icon: Truck, color: "#2F6BFF", text: t("trust3") },
              ].map((x) => (
                <li key={x.text} className="flex items-center gap-2">
                  <IconTile color={x.color} className="size-8 rounded-[10px]"><x.icon className="size-4" /></IconTile>
                  {x.text}
                </li>
              ))}
            </ul>
          </div>

          {/* 3D discount orbs (CSS poster on weak devices / reduced motion) */}
          <TierOrbs
            tiers={tiers.map((x) => ({ percent: x.percent, color: x.color }))}
            labels={Object.fromEntries(tiers.map((x) => [x.percent, tb("tierTitle", { n: formatNumber(x.percent, locale) })]))}
          />
        </div>
      </section>

      {/* ---------------------------------------------------------------- STICKY TIER BAR */}
      <nav className="sticky top-[var(--header-h,64px)] z-30 border-b border-border bg-surface/90 backdrop-blur-md" aria-label={t("tiersTitle")} data-testid="tier-bar">
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
          <Link href="/search" className="shrink-0 rounded-full bg-foreground px-4 py-1.5 text-sm font-bold text-white">{tb("allDeals")}</Link>
          {tiers.map((tier) => (
            <Link key={tier.percent} href={`/deals/${tier.percent}`} style={{ ["--t" as string]: tier.color }}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border-2 border-[color-mix(in_oklab,var(--t),white_55%)] py-1 pl-3 pr-1.5 text-sm transition hover:bg-[color-mix(in_oklab,var(--t),white_88%)]">
              <span className="font-display font-extrabold text-[color-mix(in_oklab,var(--t),black_28%)]">{formatNumber(tier.percent, locale)}%</span>
              <span className="rounded-full bg-[color-mix(in_oklab,var(--t),white_85%)] px-2 py-0.5 text-xs font-semibold text-[color-mix(in_oklab,var(--t),black_25%)]">{formatNumber(counts[tier.percent] ?? 0, locale)}</span>
            </Link>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-4">
        {/* ---------------------------------------------------------------- BANNERS (admin) */}
        {extra.banners.length > 0 && (
          <section className="pt-8" data-testid="home-banners" aria-label={tx("promotions")}>
            <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]">
              {extra.banners.map((b, i) => (
                <Link key={b.id} href={b.link} className="relative aspect-[18/7] w-[88%] shrink-0 snap-start overflow-hidden rounded-3xl border border-border md:w-[calc(50%-0.5rem)]">
                  <Image src={publicUrl(b.imageUrl)} alt={b.title} fill sizes="(min-width: 768px) 50vw, 88vw" className="object-cover" preload={i === 0} fetchPriority={i === 0 ? "high" : "auto"} />
                  <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-sm font-bold">{b.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ---------------------------------------------------------------- FLASH SALE (admin) */}
        {extra.flash && (
          <section className="mt-10 rounded-[2rem] bg-[linear-gradient(120deg,var(--brand),var(--tangerine))] p-5 sm:p-7" data-testid="flash-sale">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="flex items-center gap-2 font-display text-2xl font-black text-white sm:text-3xl"><Zap className="size-7 fill-sun text-sun" /> {extra.flash.title || tx("flashSale")}</h2>
              <div className="flex items-center gap-3"><span className="text-sm font-semibold text-white/90">{tx("endsIn")}</span><CountdownCube endsAt={extra.flash.endsAt} locale={locale} /></div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
              {extra.flash.items.slice(0, 8).map((d) => <DealCard key={d.id} deal={d} locale={locale} wished={wished.includes(d.id)} morph={false} />)}
            </div>
          </section>
        )}

        {/* ---------------------------------------------------------------- DEAL OF THE DAY + FEATURED (admin) */}
        {(extra.dealOfDay || extra.featured.length > 0) && (
          <section className="grid gap-6 pt-12 lg:grid-cols-[minmax(0,320px)_1fr]" data-testid="featured">
            {extra.dealOfDay && (
              <div className="rounded-[2rem] border-2 border-dashed border-sun bg-sun/10 p-4" data-testid="deal-of-day">
                <p className="mb-3 flex items-center gap-2 font-display text-lg font-black"><Sparkles className="size-5 text-tangerine" /> {tx("dealOfDay")}</p>
                <DealCard deal={extra.dealOfDay} locale={locale} wished={wished.includes(extra.dealOfDay.id)} morph={false} />
              </div>
            )}
            {extra.featured.length > 0 && (
              <div>
                <RailTitle icon={<BadgeCheck className="size-5" />} color="#7A3DF0" title={tx("featured")} href="/search" more={tb("seeAllDeals")} />
                <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
                  {extra.featured.slice(0, 6).map((d) => <DealCard key={d.id} deal={d} locale={locale} wished={wished.includes(d.id)} morph={false} />)}
                </div>
              </div>
            )}
          </section>
        )}

        {hasDeals ? (
          <>
            {trending.length > 0 && (
              <section className="pt-12" data-testid="trending">
                <RailTitle icon={<Flame className="size-5" />} color="#F26A00" title={t("trendingTitle")} href="/search" more={tb("seeAllDeals")} />
                {/* morph={false}: a deal may also appear under "Newest", and view-transition names must be unique */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
                  {trending.map((d, i) => <DealCard key={d.id} deal={d} locale={locale} wished={wished.includes(d.id)} morph={false} priority={i < 2} />)}
                </div>
              </section>
            )}
            <section className="pt-12" data-testid="newest">
              <RailTitle icon={<Clock className="size-5" />} color="#2F6BFF" title={t("newestTitle")} href="/search?sort=newest" more={tb("seeAllDeals")} />
              <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
                {newest.items.map((d) => <DealCard key={d.id} deal={d} locale={locale} wished={wished.includes(d.id)} />)}
              </div>
            </section>
          </>
        ) : (
          <section className="pt-12" data-testid="home-empty">
            <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
              <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--tangerine)" }}><PackageOpen className="size-8" /></span>
              <h2 className="font-display text-2xl font-extrabold">{t("emptyTitle")}</h2>
              <p className="max-w-md text-sm text-muted">{t("emptyText")}</p>
              <Link href="/dashboard/listings/new" className={buttonVariants({ className: "mt-2" })}><Tag /> {t("post")}</Link>
            </div>
          </section>
        )}

        {/* ---------------------------------------------------------------- TIERS */}
        <section className="py-14">
          <SectionTitle kicker={t("tiersKicker")} title={t("tiersTitle")} />
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiers.map((tier) => (
              <Link
                key={tier.percent}
                href={`/deals/${tier.percent}`}
                className="group card card-hover flex overflow-hidden p-0"
              >
                {/* coloured stub */}
                <div className="relative flex w-24 shrink-0 flex-col items-center justify-center py-6 text-white" style={{ background: tier.color }}>
                  <span className="font-display text-[2.6rem] font-extrabold leading-none tracking-tight">{formatNumber(tier.percent, locale)}</span>
                  <span className="mt-1 font-display text-xs font-bold uppercase tracking-[0.18em]">% {locale === "bn" ? "ছাড়" : "OFF"}</span>
                  {/* perforation */}
                  <span className="absolute -right-2.5 -top-2.5 size-5 rounded-full bg-background" />
                  <span className="absolute -bottom-2.5 -right-2.5 size-5 rounded-full bg-background" />
                </div>
                <div className="flex flex-1 items-center gap-3 border-l-2 border-dashed border-border-strong p-4">
                  <div className="flex-1">
                    <p className="whitespace-nowrap font-display text-lg font-bold">{locale === "bn" ? tier.nameBn ?? tier.name : tier.name}</p>
                    <p className="text-sm text-muted">{t("tierDesc", { percent: formatNumber(tier.percent, locale) })}</p>
                  </div>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full lg:hidden xl:grid border border-border-strong transition group-hover:border-transparent group-hover:text-white" style={{ ["--c" as string]: tier.color }}>
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ---------------------------------------------------------------- CATEGORIES */}
        <section className="py-8">
          <div className="flex items-end justify-between gap-4">
            <SectionTitle kicker={t("categoriesKicker")} title={t("categoriesTitle")} />
            <Link href="/categories" className={buttonVariants({ variant: "link", className: "hidden sm:inline-flex" })}>{t("seeAll")}</Link>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {categories.map((c, i) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                className="group card card-hover flex flex-col items-center gap-3 px-3 py-5 text-center"
              >
                <IconTile color={ACCENTS[i % ACCENTS.length]} className="size-14 rounded-2xl transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                  <CategoryIcon name={c.icon} className="size-7" />
                </IconTile>
                <span className="text-sm font-semibold leading-tight">{locale === "bn" ? c.nameBn : c.name}</span>
              </Link>
            ))}
          </div>
        </section>

        {sellers.length > 0 && (
          <section className="py-8" data-testid="top-sellers">
            <SectionTitle kicker={t("sellersKicker")} title={t("sellersTitle")} />
            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sellers.map((s) => (
                <Link key={s.id} href={`/seller/${s.id}`} className="card card-hover flex items-center gap-4 p-4">
                  <Avatar src={s.avatarUrl} name={s.name} size={56} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-lg font-bold">{s.name}</span>
                    <SellerBadge score={s.profileScore} size="sm" />
                    <span className="mt-1 block text-xs text-muted">{s.district} · {t("sellerDeals", { n: s._count.listings, shown: formatNumber(s._count.listings, locale) })}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ---------------------------------------------------------------- HOW IT WORKS */}
        <section className="py-14">
          <SectionTitle kicker={t("howKicker")} title={t("howTitle")} />
          <ol className="relative mt-8 grid gap-5 md:grid-cols-3">
            <span className="absolute left-[16%] right-[16%] top-8 hidden border-t-2 border-dashed border-border-strong md:block" aria-hidden />
            {[
              { icon: Tag, color: "#FF5A3C", title: t("how1Title"), text: t("how1") },
              { icon: Calculator, color: "#2F6BFF", title: t("how2Title"), text: t("how2") },
              { icon: ShieldCheck, color: "#12A150", title: t("how3Title"), text: t("how3") },
            ].map((s, i) => (
              <li key={i} className="relative flex flex-col items-center text-center">
                <span className="relative grid size-16 place-items-center rounded-2xl text-white shadow-[3px_3px_0_var(--foreground)]" style={{ background: s.color }}>
                  <s.icon className="size-7" />
                  <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-surface font-display text-xs font-bold text-foreground ring-2 ring-foreground">
                    {formatNumber(i + 1, locale)}
                  </span>
                </span>
                <h3 className="mt-4 font-display text-lg font-bold">{s.title}</h3>
                <p className="mt-1 max-w-xs text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------------------------------------------------------- SELL CTA */}
        <section className="pb-6">
          <div className="relative overflow-hidden rounded-[28px] bg-sun px-6 py-10 sm:px-12">
            <div className="absolute -right-10 -top-10 size-48 rounded-full bg-white/30" aria-hidden />
            <div className="absolute -bottom-16 right-32 size-40 rounded-full border-[14px] border-white/30" aria-hidden />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("ctaTitle")}</h2>
                <p className="mt-2 max-w-xl text-foreground/75">{t("ctaText")}</p>
              </div>
              <Link href="/dashboard/listings/new" className={buttonVariants({ variant: "ink", size: "lg" })}>
                {t("post")} <ArrowRight />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function RailTitle({ icon, color, title, href, more }: { icon: React.ReactNode; color: string; title: string; href: string; more: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="flex items-center gap-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        <IconTile color={color} className="size-10 rounded-xl">{icon}</IconTile>
        {title}
      </h2>
      <Link href={href} className={buttonVariants({ variant: "link" })}>{more} <ArrowRight /></Link>
    </div>
  );
}

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="font-display text-sm font-bold uppercase tracking-[0.16em] text-[color-mix(in_oklab,var(--brand),black_32%)]">{kicker}</p>
      <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
    </div>
  );
}
