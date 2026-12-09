import { getLocale, getTranslations } from "next-intl/server";
import { Flag, Inbox, Wallet } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ColumnChart, BarList } from "@/components/admin/column-chart";
import { dashboardSeries, moderatorWorkload, topCategories, RANGES, type Range } from "@/lib/data/admin";
import { cn, formatNumber, formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("adminDashboard") };
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  await requireRole(["ADMIN"], "/admin");
  const locale = await getLocale();
  const t = await getTranslations("admin");
  const tp = await getTranslations("panel");
  const rp = (await searchParams).r;
  const range: Range = rp === "week" || rp === "month" ? rp : "day";
  const s = await dashboardSeries(range);
  const since = new Date(`${s.users[0].t}T00:00:00+06:00`);
  const [pending, reports, payouts, cats, mods] = await Promise.all([
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.report.count({ where: { status: "open" } }),
    prisma.payout.count({ where: { status: "requested" } }),
    topCategories(since),
    moderatorWorkload(since),
  ]);
  const sum = (p: { v: number }[]) => p.reduce((a, b) => a + b.v, 0);
  const n = (v: number) => formatNumber(v, locale);
  const tk = (v: number) => formatPrice(v, locale);
  const fmt = new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", range === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" });
  const label = (iso: string) => fmt.format(new Date(`${iso}T12:00:00Z`));
  const todo = [
    { href: "/moderator", label: t("pendingListings"), value: pending, icon: <Inbox className="size-5" />, c: "var(--sky)" },
    { href: "/moderator/reports", label: t("openReports"), value: reports, icon: <Flag className="size-5" />, c: "var(--danger)" },
    { href: "/admin/payments", label: t("payoutRequests"), value: payouts, icon: <Wallet className="size-5" />, c: "var(--leaf)" },
  ];

  return (
    <div className="space-y-6">
      <PanelHeading title={tp("adminDashboard")} subtitle={t("dashSubtitle", { n: n(RANGES[range].n) })} />
      <div className="grid gap-3 sm:grid-cols-3">
        {todo.map((x) => (
          <Link key={x.href} href={x.href} className="card card-hover flex items-center gap-4 p-4" data-testid={`todo-${x.href.split("/").pop()}`}>
            <span className="icon-tile size-11 rounded-xl" style={{ ["--c" as string]: x.c }}>{x.icon}</span>
            <span><span className="block text-sm text-muted">{x.label}</span><span className="font-display text-2xl font-black">{n(x.value)}</span></span>
          </Link>
        ))}
      </div>
      <nav className="flex gap-2" aria-label={t("range")} data-testid="range">
        {(Object.keys(RANGES) as Range[]).map((r) => (
          <Link key={r} href={r === "day" ? "/admin" : `/admin?r=${r}`} scroll={false} aria-current={range === r ? "page" : undefined}
            className={cn("rounded-full border px-4 py-1.5 text-sm font-semibold", range === r ? "border-foreground bg-foreground text-white" : "border-border-strong hover:border-foreground")}>{t(`r_${r}`)}</Link>
        ))}
      </nav>
      <div className="grid gap-4 lg:grid-cols-2">
        <ColumnChart testId="chart-gmv" title={t("gmv")} total={tk(sum(s.gmv))} data={s.gmv} format={tk} label={label} tableLabel={t("table")} color="var(--brand)" />
        <ColumnChart testId="chart-orders" title={t("orders")} total={n(sum(s.orders))} data={s.orders} format={n} label={label} tableLabel={t("table")} color="var(--sky)" />
        <ColumnChart testId="chart-users" title={t("newUsers")} total={n(sum(s.users))} data={s.users} format={n} label={label} tableLabel={t("table")} color="var(--grape)" />
        <ColumnChart testId="chart-revenue" title={t("revenue")} total={tk(sum(s.revenue))} data={s.revenue} format={tk} label={label} tableLabel={t("table")} color="var(--leaf)" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-4 p-5">
          <h2 className="font-display text-lg font-extrabold">{t("topCategories")}</h2>
          {cats.length ? <BarList format={tk} rows={cats.map((c) => ({ label: locale === "bn" ? c.nameBn : c.name, value: c.gmv, sub: t("ordersN", { n: n(c.orders) }) }))} /> : <p className="text-sm text-muted">{t("noData")}</p>}
        </section>
        <section className="card space-y-3 p-5" data-testid="mod-workload">
          <h2 className="font-display text-lg font-extrabold">{t("modWorkload")}</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-1">{t("moderator")}</th><th className="text-right">{t("decisions")}</th><th className="text-right">{t("avgReview")}</th></tr></thead>
            <tbody>{mods.map((m) => (
              <tr key={m.id} className="border-t border-border"><td className="py-2"><Link href={`/admin/users/${m.id}`} className="hover:underline">{m.name}</Link> <span className="text-xs text-muted">{m.role.toLowerCase()}</span></td>
                <td className="text-right tabular-nums">{n(m.decisions)}</td><td className="text-right tabular-nums">{m.avgMin == null ? "—" : m.avgMin < 120 ? t("mins", { n: n(m.avgMin) }) : t("hours", { n: n(Math.round(m.avgMin / 60)) })}</td></tr>
            ))}</tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
