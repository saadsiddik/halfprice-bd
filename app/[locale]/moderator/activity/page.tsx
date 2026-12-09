import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Link } from "@/i18n/navigation";
import { formatNumber, hoursAgo } from "@/lib/utils";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("activity") };
}

/** A moderator's own recent decisions. */
export default async function ActivityPage() {
  const me = await requireRole(["MODERATOR", "ADMIN"], "/moderator/activity");
  const locale = await getLocale();
  const t = await getTranslations("moderation");
  const tp = await getTranslations("panel");
  const since = hoursAgo(24 * 7);
  const [actions, week] = await Promise.all([
    prisma.moderationAction.findMany({
      where: { moderatorId: me.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { listing: { select: { id: true, title: true } } },
    }),
    prisma.moderationAction.count({ where: { moderatorId: me.id, createdAt: { gte: since } } }),
  ]);
  const tiers = await prisma.discountTier.findMany({ select: { id: true, percent: true } });
  const pct = (id: number | null) => tiers.find((x) => x.id === id)?.percent;

  return (
    <>
      <PanelHeading title={tp("activity")} subtitle={t("activitySubtitle", { n: formatNumber(week, locale) })} />
      {actions.length === 0 ? (
        <p className="card p-8 text-center text-muted">{t("noActivity")}</p>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-background text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="p-3">{t("when")}</th><th className="p-3">{t("action")}</th><th className="p-3">{t("listing")}</th><th className="p-3">{t("tierChange")}</th><th className="p-3">{t("reason")}</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {actions.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap p-3 text-muted">{a.createdAt.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="whitespace-nowrap p-3 font-semibold">{t(`act_${a.action}` as never)}</td>
                  <td className="max-w-56 truncate p-3"><Link href={`/moderator/review/${a.listing.id}`} className="hover:underline">{a.listing.title}</Link></td>
                  <td className="whitespace-nowrap p-3">{a.newTierId && a.oldTierId !== a.newTierId ? `${pct(a.oldTierId)}% → ${pct(a.newTierId)}%` : a.newTierId ? `${pct(a.newTierId)}%` : "—"}</td>
                  <td className="max-w-72 truncate p-3 text-muted">{a.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
