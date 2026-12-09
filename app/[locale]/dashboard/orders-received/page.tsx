import { getLocale, getTranslations } from "next-intl/server";
import type { OrderStatus } from "@/lib/generated/prisma/client";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { sweepOrders } from "@/lib/orders";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { OrderList, orderRowInclude } from "@/components/orders/order-list";
import { cn, formatNumber } from "@/lib/utils";

const TABS: Record<string, OrderStatus[] | null> = {
  new: ["PLACED"], active: ["CONFIRMED", "SHIPPED"], done: ["DELIVERED", "COMPLETED"], issues: ["CANCELLED", "RETURN_REQUESTED", "RETURNED", "REFUNDED"], all: null,
};

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("ordersReceived") };
}

export default async function OrdersReceived({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser("/dashboard/orders-received");
  await sweepOrders();
  const locale = await getLocale();
  const t = await getTranslations("orders");
  const tp = await getTranslations("panel");
  const tab = (await searchParams).tab ?? "new";
  const statuses = TABS[tab] === undefined ? TABS.new : TABS[tab];
  const [orders, grouped] = await Promise.all([
    prisma.order.findMany({ where: { sellerId: user.id, ...(statuses ? { status: { in: statuses } } : {}) }, orderBy: { createdAt: "desc" }, take: 100, include: orderRowInclude }),
    prisma.order.groupBy({ by: ["status"], where: { sellerId: user.id }, _count: true }),
  ]);
  const count = (k: string) => grouped.filter((g) => !TABS[k] || TABS[k]!.includes(g.status)).reduce((s, g) => s + g._count, 0);

  return (
    <div className="space-y-6">
      <PanelHeading title={tp("ordersReceived")} subtitle={t("sellingSubtitle")} />
      <nav className="flex gap-2 overflow-x-auto pb-1" data-testid="order-tabs">
        {Object.keys(TABS).map((k) => (
          <Link key={k} href={`/dashboard/orders-received?tab=${k}`} scroll={false} aria-current={tab === k ? "page" : undefined}
            className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition", tab === k ? "border-foreground bg-foreground text-white" : "border-border-strong hover:border-foreground")}>
            {t(`tab_${k}`)} <span className="opacity-70">{formatNumber(count(k), locale)}</span>
          </Link>
        ))}
      </nav>
      <OrderList locale={locale} emptyText={t("noneSelling")} rows={orders.map((o) => ({ ...o, party: o.buyer.name, cover: o.items[0]?.listing.images[0]?.url ?? null }))} />
    </div>
  );
}
