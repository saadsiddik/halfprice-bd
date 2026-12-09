import { notFound } from "next/navigation";
import { alternatesFor } from "@/lib/seo";
import { ChevronRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { DealsBrowser } from "@/components/deals/deals-browser";
import { IconTile, ACCENTS } from "@/components/ui/icon-tile";
import { getCategoryTree } from "@/lib/data/catalog";
import { parseDealQuery } from "@/lib/deal-query";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function findCategory(slug: string) {
  const tree = await getCategoryTree();
  const mainIdx = tree.findIndex((c) => c.slug === slug || c.children.some((s) => s.slug === slug));
  if (mainIdx < 0) return null;
  const main = tree[mainIdx];
  const sub = main.slug === slug ? null : main.children.find((s) => s.slug === slug)!;
  return { main, sub, accent: ACCENTS[mainIdx % ACCENTS.length] };
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const found = await findCategory(slug);
  if (!found) notFound(); // here, not only in the page: metadata resolves before loading.tsx starts streaming, so we get a real 404 status
  const t = await getTranslations({ locale, namespace: "browse" });
  const c = found.sub ?? found.main;
  const name = locale === "bn" ? c.nameBn : c.name;
  return { title: t("categoryTitle", { name }), description: t("categoryMeta", { name }), alternates: alternatesFor(locale, `/category/${slug}`) };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const found = await findCategory(slug);
  if (!found) notFound();
  const { main, sub, accent } = found;
  const t = await getTranslations("browse");
  const tn = await getTranslations("nav");
  const bn = locale === "bn";
  const query = parseDealQuery(await searchParams);
  const name = (c: { name: string; nameBn: string }) => (bn ? c.nameBn : c.name);

  const header = (
    <header>
      <nav className="flex flex-wrap items-center gap-1 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/categories" className="hover:text-foreground">{tn("categories")}</Link>
        <ChevronRight className="size-3" />
        {sub ? <><Link href={`/category/${main.slug}`} className="hover:text-foreground">{name(main)}</Link><ChevronRight className="size-3" /><span className="text-foreground">{name(sub)}</span></> : <span className="text-foreground">{name(main)}</span>}
      </nav>
      <div className="mt-3 flex items-center gap-4">
        <IconTile color={accent} className="size-14"><CategoryIcon name={main.icon} className="size-7" /></IconTile>
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{name(sub ?? main)}</h1>
          <p className="text-sm text-muted">{t("categoryLead")}</p>
        </div>
      </div>
    </header>
  );
  // Subcategory pages filter by the subcategory itself; main pages show subcategory chips.
  return <DealsBrowser query={sub ? { ...query, category: sub.slug } : query} locale={locale} header={header} fixedCategorySlug={sub ? sub.slug : main.slug} />;
}
