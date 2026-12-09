import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/session";
import { getCategoryTree, getTiers } from "@/lib/data/catalog";
import { countDeals, findDeals, wishlistedIds } from "@/lib/data/deals";
import { attributesFor } from "@/lib/listings";
import { dealQueryString, type DealQuery } from "@/lib/deal-query";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import { DealGrid } from "./deal-grid";
import { FiltersPanel, type FilterAttribute, type FilterCategory } from "./filters-panel";
import { SortSelect } from "./sort-select";

/**
 * Shared body of /search, /deals/[tier] and /category/[slug]: toolbar (count + sort),
 * filters (sidebar / bottom sheet) and the infinite grid.
 */
export async function DealsBrowser({ query, locale, header, fixedTier, fixedCategorySlug }: {
  query: DealQuery; locale: string; header: React.ReactNode; fixedTier?: number; fixedCategorySlug?: string;
}) {
  const t = await getTranslations("browse");
  const [tree, tiers, user] = await Promise.all([getCategoryTree(), getTiers(), getCurrentUser()]);
  const categories: FilterCategory[] = tree.map((c) => ({ slug: c.slug, name: c.name, nameBn: c.nameBn, children: c.children.map((s) => ({ slug: s.slug, name: s.name, nameBn: s.nameBn })) }));

  // Attribute filters appear once a category is chosen (or fixed by the page).
  const selected = query.category ?? fixedCategorySlug;
  const selectedCat = tree.find((c) => c.slug === selected) ?? tree.flatMap((c) => c.children).find((s) => s.slug === selected);
  const attributes: FilterAttribute[] = selectedCat
    ? (await attributesFor(selectedCat.id)).map((a) => ({ id: a.id, name: a.name, nameBn: a.nameBn, type: a.type, options: Array.isArray(a.options) ? (a.options as string[]) : null }))
    : [];
  const fixedCategory = fixedCategorySlug ? categories.find((c) => c.slug === fixedCategorySlug) ?? { slug: fixedCategorySlug, name: "", nameBn: "", children: [] } : undefined;

  const effective: DealQuery = { ...query, tier: fixedTier ?? query.tier, category: query.category ?? fixedCategorySlug };
  const [page, total] = await Promise.all([findDeals(effective), countDeals(effective)]);
  const wished = await wishlistedIds(user?.id, page.items.map((d) => d.id));
  const qs = dealQueryString(effective);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      {header}
      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Suspense>
          <FiltersPanel locale={locale} tiers={tiers.map((x) => ({ percent: x.percent, color: x.color }))} categories={categories} attributes={attributes} fixedTier={fixedTier} fixedCategory={fixedCategory} total={total} />
        </Suspense>
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted" data-testid="result-count" data-count={total}>
              {t("count", { n: total, shown: formatNumber(total, locale) })}
            </p>
            <Suspense><SortSelect value={query.sort} /></Suspense>
          </div>
          {page.items.length ? (
            <DealGrid key={qs} initial={page} queryString={qs} wished={wished} locale={locale} />
          ) : (
            <div className="card grid place-items-center gap-3 px-6 py-16 text-center" data-testid="no-results">
              <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--sky)" }}><SearchX className="size-8" /></span>
              <h2 className="font-display text-xl font-extrabold">{t("emptyTitle")}</h2>
              <p className="max-w-sm text-sm text-muted">{t("emptyText")}</p>
              <Link href="/search" className={buttonVariants({ variant: "outline", size: "sm" })}>{t("seeAllDeals")}</Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Loading skeleton matching the browser layout (used by loading.tsx files). */
export function DealsBrowserSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-8 sm:py-10" aria-busy="true">
      <div className="h-10 w-64 rounded-xl bg-foreground/[0.06]" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="hidden h-[520px] rounded-[var(--radius-card)] bg-foreground/[0.04] lg:block" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
              <div className="aspect-square bg-foreground/[0.05]" />
              <div className="space-y-2 p-4"><div className="h-4 rounded bg-foreground/[0.06]" /><div className="h-5 w-2/3 rounded bg-foreground/[0.08]" /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
