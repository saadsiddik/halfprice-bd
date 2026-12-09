import { getLocale, getTranslations } from "next-intl/server";
import { BellRing, Search } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { newMatches } from "@/lib/data/deals";
import { dealQueryString, parseDealQuery } from "@/lib/deal-query";
import { MAX_SAVED_SEARCHES } from "@/lib/saved-searches";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { SavedSearchControls } from "@/components/deals/save-search";
import { formatNumber, formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("savedSearches") };
}

/** Saved searches: each shows its filters, how many new deals since the last alert, and an alerts switch. */
export default async function SavedSearchesPage() {
  const user = await requireUser("/dashboard/saved-searches");
  const locale = await getLocale();
  const t = await getTranslations("saved");
  const tp = await getTranslations("panel");
  const rows = await prisma.savedSearch.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const items = await Promise.all(rows.map(async (r) => {
    const q = parseDealQuery(r.query as Record<string, string>);
    const m = await newMatches(q, r.lastCheckedAt, 1);
    return { r, q, fresh: m.count };
  }));
  const chips = (q: ReturnType<typeof parseDealQuery>) => [
    q.q && `“${q.q}”`, q.tier && `${formatNumber(q.tier, locale)}%+`, q.category, q.district || q.division, q.condition,
    (q.min !== undefined || q.max !== undefined) && `${q.min !== undefined ? formatPrice(q.min, locale) : ""}–${q.max !== undefined ? formatPrice(q.max, locale) : ""}`,
    Object.keys(q.attrs).length ? t("moreFilters", { n: Object.keys(q.attrs).length }) : null,
  ].filter(Boolean) as string[];

  return (
    <>
      <PanelHeading title={tp("savedSearches")} subtitle={t("subtitle", { max: MAX_SAVED_SEARCHES })} />
      {!items.length ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center" data-testid="ss-empty">
          <span className="icon-tile size-14" style={{ ["--c" as string]: "var(--sky)" }}><BellRing className="size-7" /></span>
          <p className="font-semibold">{t("emptyTitle")}</p>
          <p className="max-w-sm text-sm text-muted">{t("emptyText")}</p>
          <Link href="/search" className="mt-1 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-bold text-white"><Search className="size-4" /> {t("browse")}</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map(({ r, q, fresh }) => (
            <li key={r.id} className="card flex flex-wrap items-center gap-4 p-4" data-testid="ss-row">
              <div className="min-w-0 flex-1">
                <Link href={`/search?${dealQueryString(q)}`} className="font-semibold hover:underline">{r.label || chips(q)[0] || t("allDeals")}</Link>
                <div className="mt-1 flex flex-wrap gap-1.5">{chips(q).map((c) => <span key={c} className="rounded-full bg-background px-2.5 py-0.5 text-xs">{c}</span>)}</div>
              </div>
              {fresh > 0 && <Link href={`/search?${dealQueryString({ ...q, sort: "newest" })}`} className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white" data-testid="ss-new">{t("newN", { n: fresh })}</Link>}
              <SavedSearchControls id={r.id} notify={r.notify} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">{t("howAlerts")}</p>
    </>
  );
}
