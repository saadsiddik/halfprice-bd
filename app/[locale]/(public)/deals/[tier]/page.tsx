import { notFound } from "next/navigation";
import { alternatesFor } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { DealsBrowser } from "@/components/deals/deals-browser";
import { TierTag } from "@/components/ui/tier-tag";
import { getTiers } from "@/lib/data/catalog";
import { parseDealQuery } from "@/lib/deal-query";
import { cn, formatNumber } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; tier: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function tierFor(param: string) {
  const tiers = await getTiers();
  return { tiers, tier: /^\d{1,2}$/.test(param) ? tiers.find((t) => t.percent === Number(param)) : undefined };
}

export async function generateMetadata({ params }: Props) {
  const { locale, tier: param } = await params;
  const { tier } = await tierFor(param);
  const t = await getTranslations({ locale, namespace: "browse" });
  if (!tier) notFound(); // real 404 status before streaming starts
  return { title: t("tierTitle", { n: tier.percent }), description: t("tierMeta", { n: tier.percent }), alternates: alternatesFor(locale, `/deals/${tier.percent}`) };
}

export default async function TierPage({ params, searchParams }: Props) {
  const { locale, tier: param } = await params;
  setRequestLocale(locale);
  const { tiers, tier } = await tierFor(param);
  if (!tier) notFound();
  const t = await getTranslations("browse");
  const bn = locale === "bn";
  const query = parseDealQuery(await searchParams);

  const header = (
    <header className="relative overflow-hidden rounded-[28px] border border-border bg-surface p-6 sm:p-8" style={{ ["--t" as string]: tier.color }}>
      <div className="absolute -right-10 -top-14 size-56 rounded-full bg-[color-mix(in_oklab,var(--t),white_86%)]" aria-hidden />
      <div className="relative flex flex-wrap items-center gap-5">
        <TierTag percent={tier.percent} color={tier.color} locale={locale} size="lg" verified />
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--t)]">{(bn ? tier.nameBn : tier.name) ?? t("verifiedDeals")}</p>
          <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{t("tierTitle", { n: formatNumber(tier.percent, locale) })}</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">{t("tierLead", { n: formatNumber(tier.percent, locale) })}</p>
        </div>
      </div>
      <nav className="relative mt-5 flex flex-wrap gap-2" aria-label={t("otherTiers")}>
        {tiers.map((x) => (
          <Link key={x.percent} href={`/deals/${x.percent}`} aria-current={x.percent === tier.percent ? "page" : undefined}
            style={{ ["--t" as string]: x.color }}
            className={cn("rounded-full border-2 px-3.5 py-1 font-display text-sm font-extrabold transition",
              x.percent === tier.percent ? "border-[var(--t)] bg-[var(--t)] text-white" : "border-[color-mix(in_oklab,var(--t),white_55%)] text-[var(--t)] hover:bg-[color-mix(in_oklab,var(--t),white_88%)]")}>
            {formatNumber(x.percent, locale)}%
          </Link>
        ))}
      </nav>
    </header>
  );
  return <DealsBrowser query={query} locale={locale} header={header} fixedTier={tier.percent} />;
}
