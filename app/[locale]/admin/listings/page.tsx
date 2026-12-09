import { getLocale, getTranslations } from "next-intl/server";
import { Download } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/admin/pager";
import { StatusPill } from "@/components/listing/status-pill";
import { StatusBadge, PayBadge } from "@/components/orders/status-badge";
import { LISTING_STATUSES, ORDER_STATUSES, PAY_METHODS, PAY_STATUSES, listingWhere, orderWhere, type TableParams } from "@/lib/data/admin-tables";
import { cn, formatNumber, formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("listingsOrders") };
}

const PER = 40;

/** Full listing and order tables with filters; "Download CSV" exports exactly the filtered rows. */
export default async function AdminListings({ searchParams }: { searchParams: Promise<TableParams> }) {
  await requireRole(["ADMIN"], "/admin/listings");
  const locale = await getLocale();
  const t = await getTranslations("adminX");
  const tp = await getTranslations("panel");
  const sp = await searchParams;
  const tab = sp.tab === "orders" ? "orders" : "listings";
  const page = Math.max(1, Number(sp.page) || 1);
  const filters = Object.fromEntries(Object.entries(sp).filter(([k, v]) => v && k !== "page" && k !== "tab")) as Record<string, string>;
  const csvHref = `/api/admin/export/${tab}?${new URLSearchParams(filters)}`;
  const d = (x: Date) => x.toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Dhaka" });
  const n = (x: number) => formatNumber(x, locale);
  const th = "p-3";

  const tabs = (
    <div className="mb-4 flex gap-2" role="tablist">
      {(["listings", "orders"] as const).map((k) => (
        <Link key={k} href={`/admin/listings?tab=${k}`} role="tab" aria-selected={tab === k} data-testid={`tab-${k}`}
          className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === k ? "bg-foreground text-background" : "border border-border bg-surface")}>{t(`tab_${k}`)}</Link>
      ))}
    </div>
  );
  const csv = <a href={csvHref} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-foreground" data-testid="csv-link"><Download className="size-4" /> {t("csv")}</a>;

  if (tab === "listings") {
    const where = listingWhere(sp);
    const [rows, total, cats, tiers] = await Promise.all([
      prisma.listing.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { seller: { select: { id: true, name: true } }, category: { select: { name: true, nameBn: true } }, approvedTier: { select: { percent: true } }, claimedTier: { select: { percent: true } }, _count: { select: { reports: { where: { status: "open" } } } } } }),
      prisma.listing.count({ where }),
      prisma.category.findMany({ where: { parentId: null }, orderBy: { order: "asc" }, select: { id: true, name: true, nameBn: true } }),
      prisma.discountTier.findMany({ orderBy: { percent: "asc" }, select: { id: true, percent: true } }),
    ]);
    return (
      <>
        <PanelHeading title={tp("listingsOrders")} subtitle={t("listingsSubtitle", { n: total })} action={csv} />
        {tabs}
        <form className="card mb-5 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto]">
          <input type="hidden" name="tab" value="listings" />
          <Input name="q" defaultValue={sp.q} placeholder={t("searchListings")} aria-label={t("searchListings")} />
          <Select name="status" defaultValue={sp.status ?? ""} aria-label={t("status")}><option value="">{t("allStatuses")}</option>{LISTING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          <Select name="category" defaultValue={sp.category ?? ""} aria-label={t("category")}><option value="">{t("allCategories")}</option>{cats.map((c) => <option key={c.id} value={c.id}>{locale === "bn" ? c.nameBn : c.name}</option>)}</Select>
          <Select name="tier" defaultValue={sp.tier ?? ""} aria-label={t("tier")}><option value="">{t("allTiers")}</option>{tiers.map((x) => <option key={x.id} value={x.id}>{x.percent}%</option>)}</Select>
          <Input type="date" name="from" defaultValue={sp.from} aria-label={t("from")} />
          <Input type="date" name="to" defaultValue={sp.to} aria-label={t("to")} />
          <Button type="submit" variant="ink" className="h-12">{t("filter")}</Button>
        </form>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm" data-testid="listings-table">
            <thead className="bg-background text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className={th}>{t("title")}</th><th className={th}>{t("seller")}</th><th className={th}>{t("category")}</th><th className={`${th} text-right`}>{t("price")}</th><th className={th}>{t("tier")}</th><th className={th}>{t("status")}</th><th className={`${th} text-right`}>{t("views")}</th><th className={th}>{t("created")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className="max-w-72 p-3"><Link href={["PENDING"].includes(l.status) ? `/moderator/review/${l.id}` : `/listing/${l.slug}`} className="line-clamp-2 font-semibold hover:underline">{l.title}</Link>
                    {l._count.reports > 0 && <span className="mt-1 inline-block rounded-full bg-danger/10 px-2 py-0.5 text-[11px] text-danger">{t("openReports", { n: l._count.reports })}</span>}</td>
                  <td className="p-3"><Link href={`/admin/users/${l.seller.id}`} className="hover:underline">{l.seller.name}</Link></td>
                  <td className="p-3">{locale === "bn" ? l.category.nameBn : l.category.name}</td>
                  <td className="p-3 text-right tabular-nums whitespace-nowrap">{formatPrice(l.offerPrice, locale)}<div className="text-xs text-muted line-through">{formatPrice(l.originalPrice, locale)}</div></td>
                  <td className="p-3 tabular-nums">{n(l.approvedTier?.percent ?? l.claimedTier.percent)}%{!l.approvedTier && <span className="text-muted">*</span>}</td>
                  <td className="p-3"><StatusPill status={l.status} /></td>
                  <td className="p-3 text-right tabular-nums">{n(l.views)}</td>
                  <td className="p-3 whitespace-nowrap">{d(l.createdAt)}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={8} className="p-6 text-center text-muted">{t("noResults")}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">{t("tierNote")}</p>
        <Pager page={page} pages={Math.ceil(total / PER)} sp={sp} />
      </>
    );
  }

  const where = orderWhere(sp);
  const [rows, total, sums] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { seller: { select: { id: true, name: true } }, buyer: { select: { id: true, name: true } }, _count: { select: { items: true } } } }),
    prisma.order.count({ where }),
    prisma.order.aggregate({ where, _sum: { total: true, commission: true } }),
  ]);
  return (
    <>
      <PanelHeading title={tp("listingsOrders")} subtitle={t("ordersSubtitle", { n: total, total: formatPrice(sums._sum.total ?? 0, locale), fee: formatPrice(sums._sum.commission ?? 0, locale) })} action={csv} />
      {tabs}
      <form className="card mb-5 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto]">
        <input type="hidden" name="tab" value="orders" />
        <Input name="q" defaultValue={sp.q} placeholder={t("searchOrders")} aria-label={t("searchOrders")} />
        <Select name="status" defaultValue={sp.status ?? ""} aria-label={t("status")}><option value="">{t("allStatuses")}</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
        <Select name="method" defaultValue={sp.method ?? ""} aria-label={t("method")}><option value="">{t("allMethods")}</option>{PAY_METHODS.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
        <Select name="pay" defaultValue={sp.pay ?? ""} aria-label={t("payment")}><option value="">{t("allPayments")}</option>{PAY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
        <Input type="date" name="from" defaultValue={sp.from} aria-label={t("from")} />
        <Input type="date" name="to" defaultValue={sp.to} aria-label={t("to")} />
        <Button type="submit" variant="ink" className="h-12">{t("filter")}</Button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm" data-testid="orders-table">
          <thead className="bg-background text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className={th}>{t("code")}</th><th className={th}>{t("buyer")}</th><th className={th}>{t("seller")}</th><th className={`${th} text-right`}>{t("total")}</th><th className={th}>{t("method")}</th><th className={th}>{t("payment")}</th><th className={th}>{t("status")}</th><th className={th}>{t("created")}</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="p-3 font-mono font-bold"><Link href={`/order/${o.code}`} className="hover:underline">{o.code}</Link></td>
                <td className="p-3">{o.name}<div className="font-mono text-xs text-muted">{o.phone}</div></td>
                <td className="p-3"><Link href={`/admin/users/${o.seller.id}`} className="hover:underline">{o.seller.name}</Link></td>
                <td className="p-3 text-right tabular-nums whitespace-nowrap">{formatPrice(o.total, locale)}</td>
                <td className="p-3">{o.paymentMethod}</td>
                <td className="p-3"><PayBadge status={o.paymentStatus} /></td>
                <td className="p-3"><StatusBadge status={o.status} /></td>
                <td className="p-3 whitespace-nowrap">{d(o.createdAt)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="p-6 text-center text-muted">{t("noResults")}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={Math.ceil(total / PER)} sp={sp} />
    </>
  );
}
