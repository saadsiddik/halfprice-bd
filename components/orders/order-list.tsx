import { getTranslations } from "next-intl/server";
import type { OrderStatus } from "@/lib/generated/prisma/client";
import { Link } from "@/i18n/navigation";
import { StatusBadge, PayBadge } from "@/components/orders/status-badge";
import { formatPrice, toBnDigits } from "@/lib/utils";

export type OrderRow = {
  id: string; code: string; status: OrderStatus; paymentStatus: string; paymentMethod: string; total: number; createdAt: Date;
  party: string | null; items: { titleSnapshot: string; qty: number }[]; cover: string | null;
};

export async function OrderList({ rows, locale, emptyText }: { rows: OrderRow[]; locale: string; emptyText: string }) {
  const t = await getTranslations("orders");
  if (!rows.length) return <p className="card px-6 py-12 text-center text-sm text-muted" data-testid="orders-empty">{emptyText}</p>;
  return (
    <ul className="space-y-3" data-testid="order-list">
      {rows.map((o) => (
        <li key={o.id}>
          <Link href={`/order/${o.code}`} className="card flex flex-wrap items-center gap-3 p-4 transition hover:-translate-y-0.5 sm:flex-nowrap" data-testid="order-row" data-status={o.status}>
            <span className="size-14 shrink-0 overflow-hidden rounded-xl bg-background">
              {o.cover && <img src={`/api/files/${o.cover}`} alt="" className="size-full object-cover" loading="lazy" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-bold">{o.code}</span><StatusBadge status={o.status} /></span>
              <span className="mt-1 block truncate text-sm">{o.items.map((i) => `${i.titleSnapshot}${i.qty > 1 ? ` × ${locale === "bn" ? toBnDigits(i.qty) : i.qty}` : ""}`).join(", ")}</span>
              <span className="block text-xs text-muted">{o.party} · {o.createdAt.toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" })} · {t(`m_${o.paymentMethod}`)}</span>
            </span>
            <span className="flex flex-col items-end gap-1"><span className="font-display text-lg font-extrabold">{formatPrice(o.total, locale)}</span><PayBadge status={o.paymentStatus} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const orderRowInclude = {
  items: { select: { titleSnapshot: true, qty: true, listing: { select: { images: { orderBy: { order: "asc" as const }, take: 1, select: { url: true } } } } } },
  buyer: { select: { name: true } },
  seller: { select: { name: true } },
};
