import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ArrowRight, ArrowDownRight, BadgeCheck, Calculator, Footprints, HandCoins, ShieldCheck, Smartphone, Sofa, Tag, Truck,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { TierTag } from "@/components/ui/tier-tag";
import { IconTile, ACCENTS } from "@/components/ui/icon-tile";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { getCategoryTree, getTiers } from "@/lib/data/catalog";
import { formatNumber, formatPrice } from "@/lib/utils";

export const revalidate = 300;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [tiers, categories] = await Promise.all([getTiers(), getCategoryTree()]);
  const tierColor = (p: number) => tiers.find((x) => x.percent === p)?.color ?? "#12A150";

  // Illustration only — shows how a verified price drop looks.
  const examples = [
    { icon: Smartphone, color: "#2F6BFF", title: t("exPhone"), was: 42000, now: 16800, tier: 60, rot: -6, pos: "left-0 top-0 z-10" },
    { icon: Footprints, color: "#E0337E", title: t("exShoes"), was: 6500, now: 1950, tier: 70, rot: 4, pos: "right-0 top-[124px] z-20 sm:top-[136px]" },
    { icon: Sofa, color: "#F26A00", title: t("exSofa"), was: 55000, now: 27500, tier: 50, rot: -2, pos: "left-3 bottom-0 z-30 sm:left-10" },
  ];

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
              {t("title")}
              <br />
              <span className="text-brand">{t("titleAccentA")}</span> <span className="scribble">{t("titleAccentB")}</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">{t("subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/categories" className={buttonVariants({ size: "lg" })}>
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

          {/* Deal-card collage */}
          <div className="relative mx-auto h-[420px] w-full max-w-[460px] sm:h-[460px]" aria-hidden>
            <div className="absolute left-1/2 top-1/2 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sun/30" />
            <div className="absolute right-6 top-10 size-16 rounded-2xl bg-sky/15 rotate-12" />
            <div className="absolute bottom-10 right-4 size-10 rounded-full border-4 border-berry/30" />
            {examples.map((ex, i) => (
              <div
                key={ex.title}
                className={`card absolute w-[220px] p-4 animate-float sm:w-[250px] ${ex.pos}`}
                style={{ ["--r" as string]: `${ex.rot}deg`, transform: `rotate(${ex.rot}deg)`, animationDelay: `${i * 0.9}s`, boxShadow: "var(--shadow-lift)" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <IconTile color={ex.color} className="size-14 rounded-2xl"><ex.icon className="size-7" /></IconTile>
                  <TierTag percent={ex.tier} color={tierColor(ex.tier)} locale={locale} size="sm" verified />
                </div>
                <p className="mt-3 font-semibold">{ex.title}</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-2xl font-extrabold">{formatPrice(ex.now, locale)}</span>
                  <span className="text-sm text-muted line-through decoration-brand decoration-2">{formatPrice(ex.was, locale)}</span>
                </div>
              </div>
            ))}
            <span className="absolute right-0 bottom-28 z-40 sm:right-auto sm:-left-6 sm:bottom-[150px] inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1.5 text-xs font-bold text-white shadow-[0_3px_0_#000]">
              <ArrowDownRight className="size-4 text-sun" /> {t("priceDropped")}
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4">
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

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="font-display text-sm font-bold uppercase tracking-[0.16em] text-brand">{kicker}</p>
      <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
    </div>
  );
}
