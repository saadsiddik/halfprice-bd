import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("audit") };
}

/** Every staff action, filterable by user, action and date (spec). */
export default async function AuditPage({ searchParams }: { searchParams: Promise<{ actor?: string; action?: string; from?: string; to?: string; page?: string }> }) {
  await requireRole(["ADMIN"], "/admin/audit");
  const locale = await getLocale();
  const t = await getTranslations("audit");
  const tp = await getTranslations("panel");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const from = sp.from ? new Date(`${sp.from}T00:00:00+06:00`) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59+06:00`) : undefined;
  const where = {
    ...(sp.actor ? { actorId: sp.actor } : {}),
    ...(sp.action ? { action: sp.action } : {}),
    ...(from || to ? { createdAt: { ...(from && !isNaN(+from) ? { gte: from } : {}), ...(to && !isNaN(+to) ? { lte: to } : {}) } } : {}),
  };
  const PER = 50;
  const [rows, total, staff, actions] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { actor: { select: { name: true, role: true } } } }),
    prisma.auditLog.count({ where }),
    prisma.user.findMany({ where: { role: { in: ["MODERATOR", "ADMIN"] } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);
  const qs = (p: number) => new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)), page: String(p) }).toString();
  const show = (v: unknown) => (v == null ? "—" : JSON.stringify(v));

  return (
    <>
      <PanelHeading title={tp("audit")} subtitle={t("subtitle", { n: total })} />
      <form className="card mb-5 grid gap-3 p-4 sm:grid-cols-5">
        <Select name="actor" defaultValue={sp.actor ?? ""} aria-label={t("actor")}>
          <option value="">{t("allStaff")}</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select name="action" defaultValue={sp.action ?? ""} aria-label={t("action")}>
          <option value="">{t("allActions")}</option>
          {actions.map((a) => <option key={a.action} value={a.action}>{a.action}</option>)}
        </Select>
        <Input type="date" name="from" defaultValue={sp.from} aria-label={t("from")} />
        <Input type="date" name="to" defaultValue={sp.to} aria-label={t("to")} />
        <Button type="submit" variant="ink" className="h-12">{t("filter")}</Button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm" data-testid="audit-table">
          <thead className="bg-background text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">{t("when")}</th><th className="p-3">{t("actor")}</th><th className="p-3">{t("action")}</th><th className="p-3">{t("entity")}</th><th className="p-3">{t("before")}</th><th className="p-3">{t("after")}</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap p-3 text-muted">{r.createdAt.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="whitespace-nowrap p-3"><span className="font-semibold">{r.actor.name}</span> <span className="text-xs text-muted">{r.actor.role}</span></td>
                <td className="whitespace-nowrap p-3"><code className="rounded bg-foreground/5 px-1.5 py-0.5 text-xs">{r.action}</code></td>
                <td className="whitespace-nowrap p-3">
                  {r.entity === "Listing" ? <Link href={`/moderator/review/${r.entityId}`} className="hover:underline">{r.entity}</Link> : r.entity}
                </td>
                <td className="max-w-60 break-all p-3 font-mono text-xs text-muted">{show(r.before)}</td>
                <td className="max-w-60 break-all p-3 font-mono text-xs">{show(r.after)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted">{t("empty")}</td></tr>}
          </tbody>
        </table>
      </div>
      {total > PER && (
        <div className="mt-4 flex justify-between">
          {page > 1 ? <Link href={`/admin/audit?${qs(page - 1)}`} className="font-semibold hover:underline">← {t("newer")}</Link> : <span />}
          {page * PER < total && <Link href={`/admin/audit?${qs(page + 1)}`} className="font-semibold hover:underline">{t("older")} →</Link>}
        </div>
      )}
    </>
  );
}
