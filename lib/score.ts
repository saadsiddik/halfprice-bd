import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Profile Score (0–100). Always computed on the server from real data.
 * Phase 1 ships the calculation; the checklist UI, OTP and uploads arrive in Phase 2.
 */
export const SCORE_CHECKS: Record<string, (u: ScoreUser) => boolean> = {
  name: (u) => (u.name?.trim().length ?? 0) >= 3,
  avatar: (u) => !!u.avatarUrl,
  bio: (u) => (u.bio?.trim().length ?? 0) >= 30,
  phone_verified: (u) => !!u.phoneVerifiedAt,
  email_verified: (u) => !!u.emailVerifiedAt,
  facebook: (u) => u.facebookStepDone || !!u.facebookUrl,
  first_listing_approved: (u) => u.approvedListings > 0,
  location: (u) => !!(u.division && u.district && u.area),
  first_sale: (u) => u.completedSales > 0,
  id_verified: (u) => !!u.idVerifiedAt,
};

type ScoreUser = {
  name: string | null; avatarUrl: string | null; bio: string | null;
  phoneVerifiedAt: Date | null; emailVerifiedAt: Date | null;
  facebookUrl: string | null; facebookStepDone: boolean;
  division: string | null; district: string | null; area: string | null;
  idVerifiedAt: Date | null; approvedListings: number; completedSales: number;
};

export async function getScoreBreakdown(userId: string) {
  const [user, rules] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        _count: {
          select: {
            listings: { where: { approvedTierId: { not: null } } },
            ordersAsSeller: { where: { status: "COMPLETED" } },
          },
        },
      },
    }),
    prisma.scoreRule.findMany({ where: { active: true }, orderBy: { order: "asc" } }),
  ]);
  const su: ScoreUser = { ...user, approvedListings: user._count.listings, completedSales: user._count.ordersAsSeller };
  const totalPoints = rules.reduce((s, r) => s + r.points, 0) || 1;
  const steps = rules.map((r) => ({ key: r.key, label: r.label, labelBn: r.labelBn, points: r.points, done: SCORE_CHECKS[r.key]?.(su) ?? false }));
  const earned = steps.filter((s) => s.done).reduce((s, r) => s + r.points, 0);
  // Always shown out of 100, even if admin changes points.
  const score = Math.round((earned / totalPoints) * 100);
  return { score, steps };
}

export async function recalculateProfileScore(userId: string) {
  const { score } = await getScoreBreakdown(userId);
  await prisma.user.update({ where: { id: userId }, data: { profileScore: score } });
  return score;
}

export function badgeFor(score: number) {
  if (score >= 80) return { key: "verified", label: "Verified Seller", maxListings: Infinity } as const;
  if (score >= 50) return { key: "trusted", label: "Trusted Seller", maxListings: 30 } as const;
  return { key: "new", label: "New Seller", maxListings: 5 } as const;
}
