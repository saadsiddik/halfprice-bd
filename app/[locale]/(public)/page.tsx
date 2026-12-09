import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, BadgeCheck, Calculator, ShieldCheck, Tag } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { TierSticker } from "@/components/ui/tier-sticker";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { getCategoryTree, getTiers } from "@/lib/data/catalog";
import { formatNumber } from "@/lib/utils";

export const revalidate = 300;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tt = await getTranslations("tiers");
  const [tiers, categories] = await Promise.all([getTiers(), getCategoryTree()]);

  return (
    <div className="mx-auto max-w-7xl px-4">
      {/* HERO — static poster; the R3F "Discount Orbs" scene replaces the orb row in Phase 4 */}
      <section className="relative grid items-center gap-10 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
        <div className="animate-drop-in">
          <span className="glass inline-flex items-center gap-2 rounded-full! px-3 py-1.5 text-xs font-semibold">
            <BadgeCheck className="size-4 text-tier-50 light:text-foreground" /> {t("badge")}
          </span>
          <h1 className="mt-5 font-display text-5xl leading-[0.95] font-black tracking-tight sm:text-7xl">
            {t("title")}
            <br />
            <span className="bg-gradient-to-r from-tier-50 via-tier-60 to-tier-70 bg-clip-text text-transparent">{t("titleAccent")}</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">{t("subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/categories" className={buttonVariants({ size: "lg" })}>
              {t("browse")} <ArrowRight />
            </Link>
            <Link href="/dashboard/listings/new" className={buttonVariants({ size: "lg", variant: "glass" })}>
              {t("post")}
            </Link>
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-4 sm:gap-6" aria-hidden>
          {tiers.map((tier, i) => (
            <div
              key={tier.percent}
              className="glass grid aspect-square place-items-center rounded-full! animate-drop-in"
              style={{
                animationDelay: `${120 + i * 110}ms`,
                boxShadow: `inset 0 0 60px -10px ${tier.color}55, 0 30px 60px -30px ${tier.color}`,
                transform: `translateY(${i % 2 ? 24 : 0}px)`,
              }}
            >
              <span className="font-display text-4xl font-black sm:text-5xl" style={{ color: tier.color }}>
                {formatNumber(tier.percent, locale)}%
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* TIER FILTER BAR */}
      <section className="py-6">
        <h2 className="font-display text-xl font-bold">{t("tiersTitle")}</h2>
        <div className="mt-4 flex gap-3 overflow-x-auto pb-3">
          {tiers.map((tier) => (
            <Link
              key={tier.percent}
              href={`/deals/${tier.percent}`}
              className="glass group flex shrink-0 items-center gap-3 px-5 py-4 transition hover:-translate-y-1"
              style={{ boxShadow: `0 16px 40px -24px ${tier.color}` }}
            >
              <TierSticker color={tier.color}>{tt("off", { percent: formatNumber(tier.percent, locale) })}</TierSticker>
              <ArrowRight className="size-4 text-muted transition group-hover:translate-x-1" />
            </Link>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">{t("comingSoon")}</p>
      </section>

      {/* CATEGORIES */}
      <section className="py-10">
        <h2 className="font-display text-xl font-bold">{t("categoriesTitle")}</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          {categories.map((c, i) => (
            <Link
              key={c.id}
              href={`/category/${c.slug}`}
              className="glass group flex flex-col items-center gap-3 p-5 text-center transition duration-300 hover:-translate-y-1 hover:bg-surface-strong"
            >
              <span
                className="grid size-14 place-items-center rounded-2xl transition duration-500 group-hover:rotate-[-8deg] group-hover:scale-110"
                style={{ background: `var(--tier-${[50, 60, 70, 80][i % 4]})`, color: "#0B0B14" }}
              >
                <CategoryIcon name={c.icon} className="size-7" />
              </span>
              <span className="text-sm leading-tight font-semibold">{locale === "bn" ? c.nameBn : c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-10">
        <h2 className="font-display text-xl font-bold">{t("howTitle")}</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {[
            { icon: Tag, text: t("how1") },
            { icon: Calculator, text: t("how2") },
            { icon: ShieldCheck, text: t("how3") },
          ].map((s, i) => (
            <li key={i} className="glass flex items-start gap-4 p-6">
              <span className="font-display text-3xl font-black text-muted/60">{formatNumber(i + 1, locale)}</span>
              <div>
                <s.icon className="mb-2 size-5 text-tier-60 light:text-foreground" />
                <p className="text-sm">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
