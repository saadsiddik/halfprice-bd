import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FlaskConical } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isTestGateway } from "@/lib/payments";
import { TestGatewayButtons } from "@/components/orders/pay-actions";
import { formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; code: string }> };

export const metadata = { title: "Test payment", robots: { index: false } };

/** Stand-in for the SSLCommerz hosted page, only when PAYMENT_PROVIDER=mock. */
export default async function TestGateway({ params }: Props) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  if (!isTestGateway()) notFound();
  const user = await requireUser(`/pay/test-gateway/${code}`);
  const c = await prisma.checkout.findUnique({ where: { code } });
  if (!c || c.buyerId !== user.id || c.method !== "ONLINE") notFound();
  const t = await getTranslations("checkout");
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card space-y-5 p-8 text-center" data-testid="test-gateway">
        <span className="icon-tile mx-auto size-14" style={{ ["--c" as string]: "var(--sun)" }}><FlaskConical className="size-7" /></span>
        <h1 className="font-display text-2xl font-black">{t("gwTitle")}</h1>
        <p className="text-sm text-muted">{t("gwText")}</p>
        <p className="font-display text-3xl font-black">{formatPrice(c.amount, locale)}</p>
        <p className="font-mono text-xs text-muted">{c.code}</p>
        {c.status === "pending" || c.status === "failed" ? <TestGatewayButtons code={c.code} locale={locale} /> : <p className="text-sm">{t("gwDone")}</p>}
      </div>
    </div>
  );
}
