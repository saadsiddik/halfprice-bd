import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ManualPaymentReview } from "@/components/orders/order-actions";
import { AdminAction } from "@/components/admin/admin-action";
import { formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("payments") };
}

/** Manual bKash/Nagad payments waiting for a check, refunds owed, payout requests. */
function H({ children, n }: { children: React.ReactNode; n: number }) {
  return <h2 className="font-display text-lg font-extrabold">{children} <span className="text-muted">({n})</span></h2>;
}

export default async function AdminPayments() {
  await requireRole(["ADMIN"], "/admin/payments");
  const locale = await getLocale();
  const t = await getTranslations("adminPay");
  const tx = await getTranslations("adminX");
  const tc = await getTranslations("checkout");
  const tp = await getTranslations("panel");
  const [manual, refunds, payouts, recent] = await Promise.all([
    prisma.checkout.findMany({ where: { status: "submitted" }, orderBy: { updatedAt: "asc" }, include: { buyer: { select: { name: true } }, orders: { select: { code: true, seller: { select: { name: true } } } } } }),
    prisma.order.findMany({ where: { paymentStatus: "refund_due" }, orderBy: { updatedAt: "asc" }, include: { buyer: { select: { name: true, phone: true } } } }),
    prisma.payout.findMany({ where: { status: { in: ["requested", "approved"] } }, orderBy: { createdAt: "asc" }, include: { seller: { select: { id: true, name: true } } } }),
    prisma.checkout.findMany({ where: { status: "paid" }, orderBy: { updatedAt: "desc" }, take: 20, include: { buyer: { select: { name: true } } } }),
  ]);
  const d = (x: Date) => x.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });

  return (
    <div className="space-y-8">
      <PanelHeading title={tp("payments")} subtitle={t("subtitle")} />

      <section className="space-y-3" data-testid="manual-queue">
        <H n={manual.length}>{t("manualTitle")}</H>
        {!manual.length && <p className="card p-5 text-sm text-muted">{t("manualEmpty")}</p>}
        {manual.map((c) => (
          <div key={c.id} className="card grid gap-3 p-5 md:grid-cols-[1fr_auto]" data-testid="manual-item">
            <div className="text-sm">
              <p className="font-mono font-bold">{c.code} · {formatPrice(c.amount, locale)}</p>
              <p className="text-muted">{c.buyer.name} · {d(c.updatedAt)}</p>
              <p className="mt-1">{c.orders.map((o) => <Link key={o.code} href={`/order/${o.code}`} className="mr-2 font-mono text-xs underline">{o.code} ({o.seller.name})</Link>)}</p>
            </div>
            <ManualPaymentReview checkoutId={c.id} trxId={c.trxId ?? ""} />
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <H n={refunds.length}>{t("refundTitle")}</H>
        <p className="text-xs text-muted">{t("refundNote")}</p>
        {refunds.map((o) => (
          <div key={o.id} className="card flex flex-wrap items-start justify-between gap-3 p-4 text-sm" data-testid="refund-item">
            <span><Link href={`/order/${o.code}`} className="font-mono font-bold underline">{o.code}</Link> · {o.buyer.name} · <span className="font-mono">{o.buyer.phone}</span> · <span className="font-semibold">{formatPrice(o.total, locale)}</span></span>
            <AdminAction target={{ kind: "refund", id: o.id }} label={tx("markRefunded")} fields={["reference"]} testId="refund-mark" />
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <H n={payouts.length}>{t("payoutTitle")}</H>
        <p className="text-xs text-muted">{t("payoutNote")}</p>
        {payouts.map((p) => (
          <div key={p.id} className="card flex flex-wrap items-start justify-between gap-3 p-4 text-sm" data-testid="payout-item" data-status={p.status}>
            <span><Link href={`/admin/users/${p.seller.id}`} className="font-semibold underline">{p.seller.name}</Link> · <span className="capitalize">{p.method}</span> · <span className="font-mono">{p.account}</span> · <span className="font-semibold">{formatPrice(p.amount, locale)}</span>
              <span className="ml-2 rounded-full bg-sky/15 px-2 py-0.5 text-[11px]">{tx(`po_${p.status}`)}</span> <span className="text-muted">{d(p.createdAt)}</span></span>
            <div className="flex flex-wrap gap-2">
              {p.status === "requested" && <AdminAction target={{ kind: "payout", id: p.id, payload: { status: "approved" } }} label={tx("approve")} testId="po-approve" />}
              <AdminAction target={{ kind: "payout", id: p.id, payload: { status: "paid" } }} label={tx("markPaid")} fields={["reference"]} testId="po-paid" />
              {p.status === "requested" && <AdminAction target={{ kind: "payout", id: p.id, payload: { status: "rejected" } }} label={tx("reject")} fields={["note"]} danger testId="po-reject" />}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <H n={recent.length}>{t("recentTitle")}</H>
        <div className="card overflow-x-auto p-2">
          <table className="w-full text-sm"><tbody>
            {recent.map((c) => <tr key={c.id} className="border-b border-border last:border-0"><td className="p-2 font-mono">{c.code}</td><td className="p-2">{c.buyer.name}</td><td className="p-2">{c.provider === "manual" ? tc("manual") : <>{tc("online")} <span className="text-xs text-muted">({c.provider})</span></>}</td><td className="p-2 font-mono text-xs">{c.trxId ?? c.valId}</td><td className="p-2 text-right font-semibold">{formatPrice(c.amount, locale)}</td></tr>)}
          </tbody></table>
        </div>
      </section>
    </div>
  );
}
