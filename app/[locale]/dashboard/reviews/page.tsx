import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ReviewList } from "@/components/orders/review-list";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("reviewsWritten") };
}

export default async function Page() {
  const user = await requireUser("/dashboard/reviews");
  const locale = await getLocale();
  const t = await getTranslations("reviews");
  const tp = await getTranslations("panel");
  const [rows] = await Promise.all([
    prisma.review.findMany({ where: { buyerId: user.id }, orderBy: { createdAt: "desc" }, take: 100, include: { seller: { select: { name: true } }, order: { select: { code: true, items: { select: { titleSnapshot: true } } } } } }),
  ]);
  return (
    <div className="space-y-6">
      <PanelHeading title={tp("reviewsWritten")} subtitle={t("reviewsWrittenSub")} />
      
      <ReviewList locale={locale} empty={t("noneWritten")} rows={rows.map((r) => ({ ...r, who: r.seller.name, title: r.order.items.map((i) => i.titleSnapshot).join(", "), orderCode: r.order.code }))} />
    </div>
  );
}
