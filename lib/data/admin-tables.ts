import type { Prisma } from "@/lib/generated/prisma/client";

/** Filters shared by the admin tables and their CSV exports, so both always show the same rows. */
export type TableParams = Record<string, string | undefined>;

export const LISTING_STATUSES = ["DRAFT", "PENDING", "CHANGES_REQUESTED", "REJECTED", "LIVE", "PAUSED", "SOLD_OUT", "EXPIRED", "REMOVED"] as const;
export const ORDER_STATUSES = ["PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "RETURN_REQUESTED", "RETURNED", "REFUNDED"] as const;
export const PAY_METHODS = ["COD", "ONLINE", "MANUAL_MFS"] as const;
export const PAY_STATUSES = ["pending", "cod", "submitted", "paid", "rejected", "void", "refund_due", "refunded"] as const;

function dateRange(sp: TableParams) {
  const from = sp.from ? new Date(`${sp.from}T00:00:00+06:00`) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59+06:00`) : undefined;
  const r: Prisma.DateTimeFilter = {};
  if (from && !isNaN(+from)) r.gte = from;
  if (to && !isNaN(+to)) r.lte = to;
  return Object.keys(r).length ? r : undefined;
}

export function listingWhere(sp: TableParams): Prisma.ListingWhereInput {
  const q = sp.q?.trim();
  const created = dateRange(sp);
  return {
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q.toLowerCase() } }, { seller: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(LISTING_STATUSES.includes(sp.status as never) ? { status: sp.status as (typeof LISTING_STATUSES)[number] } : {}),
    ...(sp.category ? { categoryId: sp.category } : {}),
    ...(sp.tier && Number(sp.tier) ? { approvedTierId: Number(sp.tier) } : {}),
    ...(created ? { createdAt: created } : {}),
  };
}

export function orderWhere(sp: TableParams): Prisma.OrderWhereInput {
  const q = sp.q?.trim();
  const created = dateRange(sp);
  return {
    ...(q ? { OR: [{ code: { contains: q.toUpperCase() } }, ...(/^[+\d\s-]{4,}$/.test(q) ? [{ phone: { contains: q.replace(/\D/g, "") } }] : []), { name: { contains: q, mode: "insensitive" } }, { seller: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(ORDER_STATUSES.includes(sp.status as never) ? { status: sp.status as (typeof ORDER_STATUSES)[number] } : {}),
    ...(PAY_METHODS.includes(sp.method as never) ? { paymentMethod: sp.method as (typeof PAY_METHODS)[number] } : {}),
    ...(PAY_STATUSES.includes(sp.pay as never) ? { paymentStatus: sp.pay } : {}),
    ...(created ? { createdAt: created } : {}),
  };
}

/** RFC 4180 CSV with a BOM so Excel opens Bangla text correctly. Cells starting with = + - @ are prefixed to stop formula injection. */
export function toCsv(head: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
