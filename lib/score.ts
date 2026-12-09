import "server-only";
import { prisma } from "@/lib/prisma";
import { getSetting, type FacebookMode } from "@/lib/settings";

/**
 * Profile Score (0–100), always computed on the server from real data.
 * Points per step live in the ScoreRule table (admin can change points / switch steps off);
 * the result is always scaled to 100.
 */
type ScoreUser = {
  name: string | null; avatarUrl: string | null; bio: string | null;
  phoneVerifiedAt: Date | null; emailVerifiedAt: Date | null;
  facebookUrl: string | null; facebookStepDone: boolean;
  division: string | null; district: string | null; area: string | null;
  idVerifiedAt: Date | null; approvedListings: number; completedSales: number;
};

export function scoreChecks(fbMode: FacebookMode): Record<string, (u: ScoreUser) => boolean> {
  return {
    name: (u) => (u.name?.trim().length ?? 0) >= 3,
    avatar: (u) => !!u.avatarUrl,
    bio: (u) => (u.bio?.trim().length ?? 0) >= 30,
    phone_verified: (u) => !!u.phoneVerifiedAt,
    email_verified: (u) => !!u.emailVerifiedAt,
    // "connect": a Facebook profile/page link; "follow_click": honor-system click. "off": step excluded.
    facebook: (u) => (fbMode === "follow_click" ? u.facebookStepDone : !!u.facebookUrl),
    first_listing_approved: (u) => u.approvedListings > 0,
    location: (u) => !!(u.division && u.district && u.area),
    first_sale: (u) => u.completedSales > 0,
    id_verified: (u) => !!u.idVerifiedAt,
  };
}

/** Where each missing step is fixed (dashboard checklist buttons open these). */
export const STEP_LINKS: Record<string, string> = {
  name: "/dashboard/profile#basics",
  bio: "/dashboard/profile#basics",
  avatar: "/dashboard/profile#photo",
  phone_verified: "/dashboard/profile#phone",
  email_verified: "/dashboard/profile#email",
  facebook: "/dashboard/profile#facebook",
  location: "/dashboard/profile#location",
  id_verified: "/dashboard/profile#id",
  first_listing_approved: "/dashboard/listings/new",
  first_sale: "/dashboard/listings",
};

export type ScoreStep = { key: string; label: string; labelBn: string | null; points: number; percent: number; done: boolean; href: string };

export async function getScoreBreakdown(userId: string) {
  const [user, rules, fbMode] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        _count: {
          select: {
            listings: { where: { approvedAt: { not: null } } }, // ever approved (stays done if a later edit sends it back to review)
            ordersAsSeller: { where: { status: "COMPLETED" } },
          },
        },
      },
    }),
    prisma.scoreRule.findMany({ where: { active: true }, orderBy: { order: "asc" } }),
    getSetting("facebook_step_mode"),
  ]);
  const activeRules = rules.filter((r) => !(r.key === "facebook" && fbMode === "off"));
  const checks = scoreChecks(fbMode);
  const su: ScoreUser = { ...user, approvedListings: user._count.listings, completedSales: user._count.ordersAsSeller };
  const totalPoints = activeRules.reduce((s, r) => s + r.points, 0) || 1;
  const steps: ScoreStep[] = activeRules.map((r) => ({
    key: r.key, label: r.label, labelBn: r.labelBn, points: r.points,
    percent: Math.round((r.points / totalPoints) * 100),
    done: checks[r.key]?.(su) ?? false,
    href: STEP_LINKS[r.key] ?? "/dashboard/profile",
  }));
  const earned = steps.filter((s) => s.done).reduce((s, r) => s + r.points, 0);
  const score = Math.round((earned / totalPoints) * 100);
  return { score, steps, fbMode };
}

export async function recalculateProfileScore(userId: string) {
  const { score } = await getScoreBreakdown(userId);
  const before = await prisma.user.findUnique({ where: { id: userId }, select: { profileScore: true } });
  if (before?.profileScore !== score) {
    await prisma.user.update({ where: { id: userId }, data: { profileScore: score } });
  }
  return { before: before?.profileScore ?? 0, after: score };
}

export type BadgeKey = "new" | "trusted" | "verified";
export function badgeFor(score: number) {
  if (score >= 80) return { key: "verified" as BadgeKey, maxListings: Infinity };
  if (score >= 50) return { key: "trusted" as BadgeKey, maxListings: 30 };
  return { key: "new" as BadgeKey, maxListings: 5 };
}
