import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MapPin, MessageCircle, Package, Star, Truck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { AUTO_COMPLETE_DAYS, sweepOrders, type TransitionKey } from "@/lib/orders";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge, PayBadge, STATUS_COLOR } from "@/components/orders/status-badge";
import { AdminAction } from "@/components/admin/admin-action";
import { OrderActions, ManualPaymentReview, ReviewForm } from "@/components/orders/order-actions";
import { RetryPay } from "@/components/orders/pay-actions";
import { formatPrice, hoursSince, toBnDigits } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; code: string }> };

export async function generateMetadata({ params }: Props) {
  const { code } = await params;
  return { title: code, robots: { index: false } };
}

export default async function OrderPage({ params }: Props) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const user = await requireUser(`/order/${code}`);
  await sweepOrders();
  const o = await prisma.order.findUnique({
    where: { code },
    include: {
      items: { include: { listing: { select: { slug: true, images: { orderBy: { order: "asc" }, take: 1, select: { url: true } } } } } },
      events: { orderBy: { createdAt: "asc" }, include: { byUser: { select: { id: true, name: true } } } },
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
      checkout: { include: { _count: { select: { orders: true } } } },
      review: true,
    },
  });
  const isBuyer = o?.buyerId === user.id, isSeller = o?.sellerId === user.id, isAdmin = user.role === "ADMIN";
  if (!o || !(isBuyer || isSeller || isAdmin)) notFound();
  const t = await getTranslations("orders");
  const n = (v: number | string) => (locale === "bn" ? toBnDigits(v) : String(v));
  const fmtDate = (d: Date) => d.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });

  // what the viewer may do now (the server re-checks everything)
  const acts: TransitionKey[] = [];
  const paidOk = ["cod", "paid"].includes(o.paymentStatus);
  const inWindow = !!o.deliveredAt && hoursSince(o.deliveredAt) < AUTO_COMPLETE_DAYS * 24;
  if (isSeller) {
    if (o.status === "PLACED" && paidOk) acts.push("confirm");
    if (o.status === "CONFIRMED") acts.push("ship");
    if (o.status === "SHIPPED") acts.push("deliver");
    if (o.status === "RETURN_REQUESTED") acts.push("accept_return", "decline_return");
    if (o.status === "PLACED" || o.status === "CONFIRMED") acts.push("seller_cancel");
  } else if (isBuyer) {
    if (o.status === "DELIVERED") acts.push("complete");
    if (o.status === "DELIVERED" && inWindow) acts.push("request_return");
    if (o.status === "PLACED") acts.push("buyer_cancel");
  } else if (isAdmin) {
    if (o.status === "PLACED" || o.status === "CONFIRMED") acts.push("seller_cancel");
    if (o.status === "RETURN_REQUESTED") acts.push("accept_return");
  }
  const c = o.checkout;
  const canReviewPayment = c?.status === "submitted" && c.trxId && (isAdmin || (isSeller && c._count.orders === 1));
  const other = isBuyer ? o.seller : o.buyer;
  const conv = isBuyer || isSeller ? await prisma.conversation.findFirst({ where: { buyerId: o.buyerId, sellerId: o.sellerId, listingId: { in: o.items.map((i) => i.listingId) } }, select: { id: true } }) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10" data-testid="order-page" data-role={isSeller ? "seller" : isBuyer ? "buyer" : "admin"}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-xl font-black sm:text-2xl">{o.code}</h1>
        <StatusBadge status={o.status} />
        <PayBadge status={o.paymentStatus} />
        <span className="ml-auto text-xs text-muted">{fmtDate(o.createdAt)}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{isSeller ? t("buyerIs", { name: o.buyer.name ?? "—" }) : t("sellerIs", { name: o.seller.name ?? "—" })} · {t(`m_${o.paymentMethod}`)}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {/* hints + actions */}
          {(acts.length > 0 || canReviewPayment || (isAdmin && o.paymentStatus === "refund_due") || (isBuyer && c?.method === "ONLINE" && o.paymentStatus === "pending")) && (
            <section className="card space-y-4 p-5">
              {isSeller && o.status === "PLACED" && !paidOk && <p className="text-sm text-muted" data-testid="await-payment">{t("awaitPayment")}</p>}
              {isBuyer && c?.method === "ONLINE" && o.paymentStatus === "pending" && <RetryPay code={c.code} locale={locale} />}
              {isBuyer && c?.method === "MANUAL_MFS" && ["pending", "rejected"].includes(o.paymentStatus) && c && <Link href={`/checkout/done/${c.code}`} className={buttonVariants({ size: "sm" })}>{t("submitTrx")}</Link>}
              {canReviewPayment && <ManualPaymentReview checkoutId={c!.id} trxId={c!.trxId!} />}
              {isBuyer && o.status === "DELIVERED" && <p className="text-sm text-muted">{t("deliveredHint", { days: n(AUTO_COMPLETE_DAYS) })}</p>}
              <OrderActions orderId={o.id} actions={acts} />
              {isAdmin && !isSeller && !isBuyer && o.paymentStatus === "refund_due" && <AdminAction target={{ kind: "refund", id: o.id }} label={(await getTranslations("adminX"))("markRefunded")} fields={["reference"]} testId="refund-mark" />}
            </section>
          )}

          {/* timeline */}
          <section className="card p-5">
            <h2 className="mb-4 font-display text-lg font-extrabold">{t("timeline")}</h2>
            <ol className="relative space-y-5 border-l-2 border-dashed border-border-strong pl-6" data-testid="timeline">
              {o.events.map((e) => {
                const [who, ...rest] = e.status === "CANCELLED" && e.note?.includes(":") ? e.note.split(":") : [null, e.note];
                const note = rest.join(":").trim();
                return (
                  <li key={e.id} className="relative" data-testid="timeline-event" data-status={e.status}>
                    <span className="absolute -left-[33px] top-0.5 size-4 rounded-full border-4 border-white" style={{ background: STATUS_COLOR[e.status], boxShadow: `0 0 0 2px ${STATUS_COLOR[e.status]}` }} />
                    <p className="text-sm font-semibold">{t(`s_${e.status}`)} <span className="font-normal text-muted">· {fmtDate(e.createdAt)}</span></p>
                    <p className="text-xs text-muted">{e.byUser ? (e.byUser.id === user.id ? t("byYou") : e.byUser.name) : t("byAuto")}{who && who !== "system" ? ` · ${t(`by_${who}`)}` : ""}</p>
                    {note && !note.startsWith("tracking:") && <p className="mt-1 rounded-xl bg-background px-3 py-2 text-sm">{note}</p>}
                  </li>
                );
              })}
            </ol>
            {o.trackingNumber && <p className="mt-4 flex items-center gap-2 text-sm"><Truck className="size-4 text-grape" /> {t("tracking")}: <span className="font-mono font-semibold">{o.trackingNumber}</span></p>}
          </section>

          {/* review */}
          {isBuyer && o.status === "COMPLETED" && !o.review && (
            <section className="card space-y-3 p-5"><h2 className="font-display text-lg font-extrabold">{t("rateSeller", { name: o.seller.name ?? "" })}</h2><ReviewForm orderId={o.id} /></section>
          )}
          {o.review && (
            <section className="card space-y-2 p-5" data-testid="order-review">
              <h2 className="font-display text-lg font-extrabold">{t("review")}</h2>
              <p className="flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className={s <= o.review!.rating ? "size-5 fill-sun text-sun" : "size-5 text-border-strong"} />)}</p>
              {o.review.text && <p className="text-sm">{o.review.text}</p>}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold"><Package className="size-5 text-sky" /> {t("items")}</h2>
            {o.items.map((i) => (
              <Link key={i.id} href={`/listing/${i.listing.slug}`} className="flex gap-3 text-sm hover:underline">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-background">{i.listing.images[0] && <Image src={`/api/files/${i.listing.images[0].url}`} alt="" fill sizes="48px" className="object-cover" unoptimized />}</span>
                <span className="min-w-0 flex-1"><span className="line-clamp-2">{i.titleSnapshot}</span><span className="text-xs text-muted">{n(i.tierSnapshot)}% · × {n(i.qty)}</span></span>
                <span className="font-semibold">{formatPrice(i.priceSnapshot * i.qty, locale)}</span>
              </Link>
            ))}
            <dl className="space-y-1 border-t border-dashed border-border-strong pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted">{t("subtotal")}</dt><dd>{formatPrice(o.subtotal, locale)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">{t("delivery")}</dt><dd>{formatPrice(o.deliveryCharge, locale)}</dd></div>
              {isSeller && o.commission > 0 && <div className="flex justify-between"><dt className="text-muted">{t("commission")}</dt><dd>−{formatPrice(o.commission, locale)}</dd></div>}
              <div className="flex justify-between text-base font-bold"><dt>{t("total")}</dt><dd data-testid="order-total">{formatPrice(o.total, locale)}</dd></div>
            </dl>
          </section>
          <section className="card space-y-2 p-5 text-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold"><MapPin className="size-5 text-tangerine" /> {t("shipTo")}</h2>
            <p className="font-semibold">{o.name}</p>
            {(isSeller || isBuyer || isAdmin) && <p className="font-mono">{o.phone}</p>}
            <p>{o.address}</p>
            <p className="text-muted">{o.area}, {o.district}, {o.division}</p>
            {o.note && <p className="rounded-xl bg-background p-2 text-xs">{o.note}</p>}
          </section>
          {other && (isBuyer || isSeller) && (
            <Link href={conv ? `/dashboard/messages/${conv.id}` : `/listing/${o.items[0].listing.slug}`} className={buttonVariants({ variant: "outline", className: "w-full" })}>
              <MessageCircle /> {t("chatWith", { name: other.name ?? "" })}
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
