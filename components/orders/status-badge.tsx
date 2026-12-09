import { useTranslations } from "next-intl";
import type { OrderStatus } from "@/lib/generated/prisma/client";
import { cn } from "@/lib/utils";

export const STATUS_COLOR: Record<OrderStatus, string> = {
  PLACED: "#F59E0B", CONFIRMED: "#2F6BFF", SHIPPED: "#7C3AED", DELIVERED: "#0EA5E9", COMPLETED: "#12A150",
  CANCELLED: "#DC2626", RETURN_REQUESTED: "#E0337E", RETURNED: "#6B7280", REFUNDED: "#6B7280",
};

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const t = useTranslations("orders");
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", className)} data-testid="order-status" data-status={status}
      style={{ background: `color-mix(in srgb, ${STATUS_COLOR[status]} 12%, white)`, color: `color-mix(in srgb, ${STATUS_COLOR[status]} 80%, black)` }}>
      <span className="size-1.5 rounded-full" style={{ background: STATUS_COLOR[status] }} />{t(`s_${status}`)}
    </span>
  );
}

export function PayBadge({ status }: { status: string }) {
  const t = useTranslations("orders");
  const c = status === "paid" ? "#12A150" : status === "cod" ? "#0EA5E9" : status === "refund_due" || status === "rejected" ? "#DC2626" : "#F59E0B";
  return <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `color-mix(in srgb, ${c} 12%, white)`, color: `color-mix(in srgb, ${c} 80%, black)` }} data-testid="pay-status">{t.has(`p_${status}`) ? t(`p_${status}`) : status}</span>;
}
