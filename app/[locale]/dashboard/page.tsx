import { getLocale, getTranslations } from "next-intl/server";
import { AlertTriangle, Inbox, MessageCircle, Package, Plus, Wallet } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { badgeFor, getScoreBreakdown } from "@/lib/score";
import { PanelHeading } from "@/components/layout/panel-shell";
import { buttonVariants } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { ScoreRing } from "@/components/profile/score-ring";
import { ScoreChecklist } from "@/components/profile/score-checklist";
import { SellerBadge, BADGE_STYLE } from "@/components/profile/seller-badge";
import { formatNumber, formatPrice } from "@/lib/utils";

const RING_COLOR = { new: "#FF5A3C", trusted: "#2F6BFF", verified: "#E3A008" } as const;

export default async function DashboardOverview({ searchParams }: { searchParams: Promise<{ suspended?: string }> }) {
  const user = await requireUser("/dashboard");
  await searchParams;
  const locale = await getLocale();
  const t = await getTranslations("panel");
  const tp = await getTranslations("profile");
  const tn = await getTranslations("nav");

  const [{ score, steps }, active, pending, earnings, unread] = await Promise.all([
    getScoreBreakdown(user.id),
    prisma.listing.count({ where: { sellerId: user.id, status: "LIVE" } }),
    prisma.order.count({ where: { sellerId: user.id, status: { in: ["PLACED", "CONFIRMED"] } } }),
    prisma.order.aggregate({ where: { sellerId: user.id, status: "COMPLETED" }, _sum: { total: true, commission: true } }),
    prisma.message.count({ where: { readAt: null, NOT: { senderId: user.id }, conversation: { OR: [{ buyerId: user.id }, { sellerId: user.id }] } } }),
  ]);
  const net = (earnings._sum.total ?? 0) - (earnings._sum.commission ?? 0);
  const badge = badgeFor(score);
  const missing = steps.filter((s) => !s.done).length;

  const stats = [
    { label: t("statActive"), value: formatNumber(active, locale), icon: Package, color: "#FF5A3C" },
    { label: t("statPending"), value: formatNumber(pending, locale), icon: Inbox, color: "#2F6BFF" },
    { label: t("statEarnings"), value: formatPrice(net, locale), icon: Wallet, color: "#12A150" },
    { label: t("statUnread"), value: formatNumber(unread, locale), icon: MessageCircle, color: "#E0337E" },
  ];

  return (
    <>
      <PanelHeading
        title={t("welcome", { name: user.name ?? "" })}
        subtitle={tp("overviewSubtitle")}
        action={<Link href="/dashboard/listings/new" className={buttonVariants({ size: "lg" })}><Plus strokeWidth={2.75} /> {tn("postDeal")}</Link>}
      />

      {user.status === "SUSPENDED" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-tangerine/30 bg-tangerine/8 px-4 py-3 text-sm font-medium">
          <AlertTriangle className="size-5 text-tangerine" /> {t("suspended")}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(300px,380px)_1fr]">
        {/* Profile Score */}
        <section className="card p-6">
          <div className="flex flex-col items-center text-center">
            <ScoreRing score={score} color={RING_COLOR[badge.key]} label={`${formatNumber(score, locale)}%`} size={210} />
            <h2 className="mt-2 font-display text-xl font-bold">{t("profileScore")}</h2>
            <div className="mt-2"><SellerBadge score={score} /></div>
            <p className="mt-3 text-sm text-muted">
              {missing ? tp("stepsLeft", { count: formatNumber(missing, locale) }) : tp("allDone")}
            </p>
          </div>
          <div className="mt-6"><ScoreChecklist steps={steps} /></div>
        </section>

        <div className="grid content-start gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {stats.map((s) => (
              <div key={s.label} className="card flex items-center gap-4 p-5">
                <IconTile color={s.color}><s.icon className="size-5" /></IconTile>
                <div>
                  <p className="text-sm text-muted">{s.label}</p>
                  <p className="font-display text-2xl font-extrabold">{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* What the badge unlocks */}
          <section className="card p-6">
            <h3 className="font-display text-lg font-bold">{tp("badgeLevels")}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {(["new", "trusted", "verified"] as const).map((k) => {
                const s = BADGE_STYLE[k];
                const Icon = s.icon;
                const current = badge.key === k;
                return (
                  <div key={k} className="rounded-2xl border-2 p-4 transition" style={{ borderColor: current ? s.color : "var(--border)", background: current ? s.bg : "transparent" }}>
                    <Icon className="size-6" style={{ color: s.color }} />
                    <p className="mt-2 font-display font-bold">{tp(`badge_${k}`)}</p>
                    <p className="text-xs text-muted">{tp(`badge_${k}_range`)}</p>
                    <p className="mt-2 text-sm">{tp(`badge_${k}_perk`)}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
