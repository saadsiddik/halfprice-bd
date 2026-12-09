import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { formatNumber, formatPrice } from "@/lib/utils";

export default async function AdminHome() {
  await requireRole(["ADMIN"], "/admin");
  const locale = await getLocale();
  const t = await getTranslations("panel");
  const [users, pending, orders, gmv, categories, tiers] = await Promise.all([
    prisma.user.count(),
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.order.count(),
    prisma.order.aggregate({ where: { status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] } }, _sum: { total: true } }),
    prisma.category.count(),
    prisma.discountTier.count({ where: { active: true } }),
  ]);
  const cards = [
    { label: "Users", value: formatNumber(users, locale) },
    { label: "Listings pending", value: formatNumber(pending, locale) },
    { label: "Orders", value: formatNumber(orders, locale) },
    { label: "GMV", value: formatPrice(gmv._sum.total ?? 0, locale) },
    { label: "Categories", value: formatNumber(categories, locale) },
    { label: "Active tiers", value: formatNumber(tiers, locale) },
  ];
  return (
    <>
      <PanelHeading title={t("adminDashboard")} subtitle={t("placeholder")} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="card p-6">
            <p className="text-sm text-muted">{c.label}</p>
            <p className="mt-2 font-display text-3xl font-extrabold">{c.value}</p>
          </div>
        ))}
      </div>
    </>
  );
}
