import { getLocale, getTranslations } from "next-intl/server";
import { Banknote, Clock, HandCoins, Wallet } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { MIN_PAYOUT, sellerEarnings } from "@/lib/earnings";
import { PanelHeading } from "@/components/layout/panel-shell";
import { PayoutForm } from "@/components/orders/account-forms";
import { formatNumber, formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("earnings") };
}

export default async function Earnings() {
  const user = await requireUser("/dashboard/earnings");
  const locale = await getLocale();
  const t = await getTranslations("earnings");
  const tp = await getTranslations("panel");
  const [e, payouts] = await Promise.all([sellerEarnings(user.id), prisma.payout.findMany({ where: { sellerId: user.id }, orderBy: { createdAt: "desc" }, take: 20 })]);
  const open = payouts.some((p) => p.status === "requested");
  const tiles = [
    { k: "available", v: e.available, icon: <Wallet className="size-5" />, c: "var(--leaf)", sub: t("availableSub") },
    { k: "pending", v: e.pending, icon: <Clock className="size-5" />, c: "var(--tangerine)", sub: t("pendingSub", { n: formatNumber(e.pendingCount, locale) }) },
    { k: "earned", v: e.earned, icon: <HandCoins className="size-5" />, c: "var(--sky)", sub: t("earnedSub", { fee: formatPrice(e.commission, locale) }) },
    { k: "cod", v: e.codSales, icon: <Banknote className="size-5" />, c: "var(--grape)", sub: t("codSub", { n: formatNumber(e.codCount, locale) }) },
  ];
  return (
    <div className="space-y-6">
      <PanelHeading title={tp("earnings")} subtitle={t("subtitle")} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.k} className="card space-y-2 p-5" data-testid={`earn-${x.k}`}>
            <span className="icon-tile size-10 rounded-xl" style={{ ["--c" as string]: x.c }}>{x.icon}</span>
            <p className="text-sm text-muted">{t(x.k)}</p>
            <p className="font-display text-2xl font-black" data-value={x.v}>{formatPrice(x.v, locale)}</p>
            <p className="text-xs text-muted">{x.sub}</p>
          </div>
        ))}
      </div>
      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-extrabold">{t("payoutTitle")}</h2>
        <p className="text-sm text-muted">{t("payoutText", { min: formatPrice(MIN_PAYOUT, locale) })}</p>
        {open ? <p className="rounded-xl bg-sky/10 p-3 text-sm" data-testid="payout-open">{t("payoutOpen")}</p>
          : e.available >= MIN_PAYOUT ? <PayoutForm available={e.available} min={MIN_PAYOUT} />
          : <p className="rounded-xl bg-background p-3 text-sm" data-testid="payout-low">{t("payoutLow", { min: formatPrice(MIN_PAYOUT, locale) })}</p>}
        {payouts.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">{t("date")}</th><th>{t("amount")}</th><th>{t("method")}</th><th>{t("status")}</th></tr></thead>
            <tbody>{payouts.map((p) => (
              <tr key={p.id} className="border-t border-border"><td className="py-2">{p.createdAt.toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB")}</td><td>{formatPrice(p.amount, locale)}</td><td className="capitalize">{p.method === "bank" ? t("bank") : p.method}</td><td>{t(`ps_${p.status}`)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}
