import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { moderatorWorkload } from "@/lib/data/admin";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { AddModerator, AdminAction } from "@/components/admin/admin-action";
import { formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("moderators") };
}

/** Staff list with 30-day decisions, average review time and recent decisions per moderator. */
export default async function AdminModerators() {
  const me = await requireRole(["ADMIN"], "/admin/moderators");
  const locale = await getLocale();
  const t = await getTranslations("adminX");
  const ta = await getTranslations("admin");
  const tp = await getTranslations("panel");
  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const since = new Date(Date.now() - 30 * 86400_000);
  const [work, approveRates, recent, reportsHandled] = await Promise.all([
    moderatorWorkload(since),
    prisma.moderationAction.groupBy({ by: ["moderatorId", "action"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    prisma.moderationAction.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 25, include: { listing: { select: { title: true, slug: true } }, moderator: { select: { name: true } } } }),
    prisma.report.groupBy({ by: ["handledById"], where: { handledAt: { gte: since } }, _count: { _all: true } }),
  ]);
  const n = (x: number) => formatNumber(x, locale);
  const count = (id: string, a: string[]) => approveRates.filter((r) => r.moderatorId === id && a.includes(r.action)).reduce((s, r) => s + r._count._all, 0);
  const time = (m: number | null) => (m == null ? "—" : m < 120 ? ta("mins", { n: m }) : ta("hours", { n: Math.round(m / 60) }));
  const d = (x: Date) => x.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });

  return (
    <div className="space-y-6">
      <PanelHeading title={tp("moderators")} subtitle={t("modsSubtitle")} />
      <AddModerator />
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm" data-testid="mods-table">
          <thead className="bg-background text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">{t("name")}</th><th className="p-3">{t("role")}</th><th className="p-3 text-right">{ta("decisions")}</th><th className="p-3 text-right">{t("approved")}</th><th className="p-3 text-right">{t("rejected")}</th><th className="p-3 text-right">{t("reportsHandled")}</th><th className="p-3 text-right">{ta("avgReview")}</th><th className="p-3" /></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {work.map((m) => (
              <tr key={m.id} data-testid="mod-row">
                <td className="p-3 font-semibold"><Link href={`/admin/users/${m.id}`} className="hover:underline">{m.name}</Link></td>
                <td className="p-3">{t(`role_${m.role}`)}</td>
                <td className="p-3 text-right tabular-nums">{n(m.decisions)}</td>
                <td className="p-3 text-right tabular-nums">{n(count(m.id, ["approve", "approve_new_tier"]))}</td>
                <td className="p-3 text-right tabular-nums">{n(count(m.id, ["reject", "request_changes", "remove"]))}</td>
                <td className="p-3 text-right tabular-nums">{n(reportsHandled.find((r) => r.handledById === m.id)?._count._all ?? 0)}</td>
                <td className="p-3 text-right tabular-nums">{time(m.avgMin)}</td>
                <td className="p-3 text-right">{m.role === "MODERATOR" && m.id !== me.id && (
                  <AdminAction target={{ kind: "user", id: m.id, payload: { type: "role", role: "USER" } }} label={t("removeMod")} confirm danger testId="mod-remove" />
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section>
        <h2 className="mb-3 font-display text-lg font-extrabold">{t("recentDecisions")}</h2>
        <div className="card divide-y divide-border p-0 text-sm">
          {!recent.length && <p className="p-5 text-muted">{t("none")}</p>}
          {recent.map((m) => (
            <div key={m.id} className="flex flex-wrap justify-between gap-2 p-3">
              <span><b>{m.moderator.name}</b> · {m.action} · <Link href={`/listing/${m.listing.slug}`} className="underline">{m.listing.title}</Link>{m.reason && <span className="text-muted"> · {m.reason}</span>}</span>
              <span className="text-muted">{d(m.createdAt)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
