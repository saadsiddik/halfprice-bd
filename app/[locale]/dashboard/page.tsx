import { getLocale, getTranslations } from "next-intl/server";
import { AlertTriangle, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { badgeFor, getScoreBreakdown } from "@/lib/score";
import { PanelHeading } from "@/components/layout/panel-shell";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber, formatPrice } from "@/lib/utils";

export default async function DashboardOverview() {
  const user = await requireUser("/dashboard");
  const locale = await getLocale();
  const t = await getTranslations("panel");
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

  const stats = [
    { label: t("statActive"), value: formatNumber(active, locale) },
    { label: t("statPending"), value: formatNumber(pending, locale) },
    { label: t("statEarnings"), value: formatPrice(net, locale) },
    { label: t("statUnread"), value: formatNumber(unread, locale) },
  ];

  return (
    <>
      <PanelHeading
        title={t("welcome", { name: user.name ?? "" })}
        subtitle={t("role", { role: user.role })}
        action={
          <Link href="/dashboard/listings/new" className={buttonVariants({ size: "lg" })}>
            <Plus /> {tn("postDeal")}
          </Link>
        }
      />

      {user.status === "SUSPENDED" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-tier-80/40 bg-tier-80/10 px-4 py-3 text-sm">
          <AlertTriangle className="size-5 text-tier-80" /> {t("suspended")}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        {/* Profile Score — CSS ring now; 3D liquid torus arrives in Phase 2 */}
        <div className="glass flex flex-col items-center p-6">
          <div
            className="grid size-40 place-items-center rounded-full"
            style={{ background: `conic-gradient(var(--tier-50) ${score * 3.6}deg, var(--surface-strong) 0)` }}
          >
            <div className="grid size-32 place-items-center rounded-full bg-background">
              <span className="font-display text-4xl font-black">{formatNumber(score, locale)}%</span>
            </div>
          </div>
          <p className="mt-4 font-display font-bold">{t("profileScore")}</p>
          <p className="text-sm text-muted">{badge.label}</p>
          <ul className="mt-5 w-full space-y-1.5 text-sm">
            {steps.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-2">
                <span className={s.done ? "" : "text-muted"}>{locale === "bn" ? s.labelBn ?? s.label : s.label}</span>
                <span className={s.done ? "text-tier-50 light:text-foreground" : "text-muted"}>{s.done ? "✓" : `+${formatNumber(s.points, locale)}%`}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid content-start gap-4 sm:grid-cols-2">
          {stats.map((s) => (
            <div key={s.label} className="glass p-6">
              <p className="text-sm text-muted">{s.label}</p>
              <p className="mt-2 font-display text-3xl font-black">{s.value}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
