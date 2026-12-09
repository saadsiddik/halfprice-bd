import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckCircle2, Clock, Package, XCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { manualNumbers } from "@/lib/payments";
import { sweepOrders } from "@/lib/orders";
import { buttonVariants } from "@/components/ui/button";
import { RetryPay, TrxForm } from "@/components/orders/pay-actions";
import { formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; code: string }>; searchParams: Promise<{ payment?: string }> };

export async function generateMetadata({ params }: Props) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "checkout" });
  return { title: t("doneTitle"), robots: { index: false } };
}

export default async function CheckoutDone({ params, searchParams }: Props) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const { payment } = await searchParams;
  const user = await requireUser(`/checkout/done/${code}`);
  await sweepOrders();
  const c = await prisma.checkout.findUnique({
    where: { code },
    include: { orders: { include: { seller: { select: { name: true } }, items: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!c || c.buyerId !== user.id) notFound();
  const t = await getTranslations("checkout");

  const state =
    c.status === "paid" || c.status === "cod" ? "ok"
    : c.status === "cancelled" ? "cancelled"
    : c.status === "submitted" ? "review"
    : "waiting";
  const icon = { ok: <CheckCircle2 className="size-9" />, review: <Clock className="size-9" />, waiting: <Clock className="size-9" />, cancelled: <XCircle className="size-9" /> }[state];
  const color = { ok: "var(--leaf)", review: "var(--sky)", waiting: "var(--tangerine)", cancelled: "var(--danger)" }[state];
  const heading =
    c.status === "cod" ? t("doneCod") : c.status === "paid" ? t("donePaid") : c.status === "submitted" ? t("doneSubmitted")
    : c.status === "cancelled" ? t("doneCancelled") : c.method === "MANUAL_MFS" ? t("doneManual") : t("doneUnpaid");

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14" data-testid="checkout-done" data-status={c.status}>
      <div className="card space-y-5 p-6 text-center sm:p-8">
        <span className="icon-tile mx-auto size-16" style={{ ["--c" as string]: color }}>{icon}</span>
        <h1 className="font-display text-2xl font-black sm:text-3xl" data-testid="done-heading">{heading}</h1>
        {payment === "invalid" && <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger" data-testid="pay-invalid">{t("payInvalid")}</p>}
        {(payment === "failed" || payment === "cancelled") && c.status !== "paid" && <p className="rounded-xl bg-tangerine/10 p-3 text-sm" data-testid="pay-failed">{t(payment === "failed" ? "payFailed" : "payCancelled")}</p>}
        <p className="text-sm text-muted">{t("checkoutRef", { code: c.code, amount: formatPrice(c.amount, locale) })}</p>

        {c.method === "ONLINE" && ["pending", "failed"].includes(c.status) && (
          <div className="flex flex-col items-center gap-1"><RetryPay code={c.code} locale={locale} /><p className="text-xs text-muted">{t("payWindow")}</p></div>
        )}
        {c.method === "MANUAL_MFS" && ["pending", "rejected"].includes(c.status) && (
          <div className="space-y-3 rounded-2xl bg-background p-4 text-left">
            <p className="text-sm">{t("manualSteps", { amount: formatPrice(c.amount, locale), numbers: manualNumbers() ?? "" })}</p>
            <p className="text-xs text-muted">{t("manualRef", { code: c.code })}</p>
            <TrxForm code={c.code} rejected={c.status === "rejected"} />
          </div>
        )}
        {c.status === "submitted" && <p className="text-sm">{t("submittedText", { trx: c.trxId ?? "" })}</p>}
      </div>

      <h2 className="mt-8 font-display text-lg font-extrabold">{t("yourOrders", { n: c.orders.length })}</h2>
      <ul className="mt-3 space-y-3">
        {c.orders.map((o) => (
          <li key={o.id}>
            <Link href={`/order/${o.code}`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5" data-testid="done-order">
              <span className="icon-tile size-11 rounded-xl" style={{ ["--c" as string]: "var(--sky)" }}><Package className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm font-bold">{o.code}</span>
                <span className="block truncate text-xs text-muted">{o.seller.name} · {o.items.map((i) => i.titleSnapshot).join(", ")}</span>
              </span>
              <span className="font-semibold">{formatPrice(o.total, locale)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/dashboard/orders" className={buttonVariants({ variant: "outline" })}>{t("allOrders")}</Link>
        <Link href="/search" className={buttonVariants({ variant: "ghost" })}>{t("keepShopping")}</Link>
      </div>
    </div>
  );
}
