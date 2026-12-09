import "server-only";
import { prisma } from "@/lib/prisma";

export const MIN_PAYOUT = 500;

/**
 * Seller money held by the platform (online / manual advance payments, escrow style):
 * - pending: paid, order not completed yet
 * - earned: paid + completed, minus commission
 * - available: earned − payouts requested/approved/paid
 * COD money goes straight to the seller, so it's shown but never paid out.
 */
export async function sellerEarnings(sellerId: string) {
  const [earned, pending, cod, payouts] = await Promise.all([
    prisma.order.aggregate({ where: { sellerId, paymentMethod: { not: "COD" }, paymentStatus: "paid", status: "COMPLETED" }, _sum: { total: true, commission: true }, _count: true }),
    prisma.order.aggregate({ where: { sellerId, paymentMethod: { not: "COD" }, paymentStatus: "paid", status: { in: ["PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "RETURN_REQUESTED"] } }, _sum: { total: true, commission: true }, _count: true }),
    prisma.order.aggregate({ where: { sellerId, paymentMethod: "COD", status: { in: ["DELIVERED", "COMPLETED"] } }, _sum: { total: true }, _count: true }),
    prisma.payout.aggregate({ where: { sellerId, status: { not: "rejected" } }, _sum: { amount: true } }),
  ]);
  const earnedNet = (earned._sum.total ?? 0) - (earned._sum.commission ?? 0);
  return {
    earned: earnedNet,
    commission: earned._sum.commission ?? 0,
    pending: (pending._sum.total ?? 0) - (pending._sum.commission ?? 0),
    pendingCount: pending._count,
    codSales: cod._sum.total ?? 0,
    codCount: cod._count,
    paidOut: payouts._sum.amount ?? 0,
    available: Math.max(0, earnedNet - (payouts._sum.amount ?? 0)),
  };
}
