import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ReviewList, Stars } from "@/components/orders/review-list";
import { formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("reviewsReceived") };
}

export default async function Page() {
  const user = await requireUser("/dashboard/reviews-received");
  const locale = await getLocale();
  const t = await getTranslations("reviews");
  const tp = await getTranslations("panel");
  const [rows, me] = await Promise.all([
    prisma.review.findMany({ where: { sellerId: user.id }, orderBy: { createdAt: "desc" }, take: 100, include: { buyer: { select: { name: true } }, order: { select: { code: true, items: { select: { titleSnapshot: true } } } } } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { ratingAvg: true, ratingCount: true } }),
  ]);
  return (
    <div className="space-y-6">
      <PanelHeading title={tp("reviewsReceived")} subtitle={t("reviewsReceivedSub")} />
      {me && me.ratingCount > 0 && <div className="card flex items-center gap-4 p-5" data-testid="rating-summary"><span className="font-display text-4xl font-black">{me.ratingAvg.toFixed(1)}</span><div><Stars value={me.ratingAvg} size="size-5" /><p className="text-sm text-muted">{t("basedOn", { n: formatNumber(me.ratingCount, locale) })}</p></div></div>}
      <ReviewList locale={locale} empty={t("noneReceived")} rows={rows.map((r) => ({ ...r, who: r.buyer.name, title: r.order.items.map((i) => i.titleSnapshot).join(", "), orderCode: r.order.code }))} />
    </div>
  );
}
