import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { sweepOrders } from "@/lib/orders";
import { PanelHeading } from "@/components/layout/panel-shell";
import { OrderList, orderRowInclude } from "@/components/orders/order-list";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("myOrders") };
}

export default async function MyOrders() {
  const user = await requireUser("/dashboard/orders");
  await sweepOrders();
  const locale = await getLocale();
  const t = await getTranslations("orders");
  const tp = await getTranslations("panel");
  const orders = await prisma.order.findMany({ where: { buyerId: user.id }, orderBy: { createdAt: "desc" }, take: 100, include: orderRowInclude });
  return (
    <div className="space-y-6">
      <PanelHeading title={tp("myOrders")} subtitle={t("buyingSubtitle")} />
      <OrderList locale={locale} emptyText={t("noneBuying")} rows={orders.map((o) => ({ ...o, party: o.seller.name, cover: o.items[0]?.listing.images[0]?.url ?? null }))} />
    </div>
  );
}
