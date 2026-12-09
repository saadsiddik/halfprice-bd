import { getTranslations, setRequestLocale } from "next-intl/server";
import { DealsBrowser } from "@/components/deals/deals-browser";
import { RememberSearch } from "@/components/deals/search-suggest";
import { parseDealQuery } from "@/lib/deal-query";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props) {
  const { locale } = await params;
  const { q } = parseDealQuery(await searchParams);
  const t = await getTranslations({ locale, namespace: "browse" });
  return { title: q ? t("resultsFor", { q }) : t("allDeals"), robots: q ? { index: false } : undefined };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("browse");
  const query = parseDealQuery(await searchParams);
  const header = (
    <header>
      {query.q && <RememberSearch q={query.q} />}
      <p className="text-xs font-bold uppercase tracking-widest text-brand">{t("verifiedDeals")}</p>
      <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">
        {query.q ? <>{t("resultsForPrefix")} <span className="scribble">“{query.q}”</span></> : t("allDeals")}
      </h1>
    </header>
  );
  return <DealsBrowser query={query} locale={locale} header={header} />;
}
