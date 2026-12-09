import { getLocale, getTranslations } from "next-intl/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/admin/pager";
import { formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("users") };
}

const ROLES = ["USER", "MODERATOR", "ADMIN"] as const;
const STATUSES = ["ACTIVE", "SUSPENDED", "BANNED"] as const;
const PER = 30;

/** Search people by name/email/phone; filter by role, status, waiting ID check. */
export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; id?: string; page?: string }> }) {
  await requireRole(["ADMIN"], "/admin/users");
  const locale = await getLocale();
  const t = await getTranslations("adminX");
  const tp = await getTranslations("panel");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim();
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    // a phone search only when the query is mostly digits (otherwise "seller4" would match every phone with a 4)
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q.toLowerCase() } }, ...(/^[+\d\s-]{4,}$/.test(q) ? [{ phone: { contains: q.replace(/\D/g, "") } }] : [])] } : {}),
    ...(ROLES.includes(sp.role as never) ? { role: sp.role as (typeof ROLES)[number] } : {}),
    ...(STATUSES.includes(sp.status as never) ? { status: sp.status as (typeof STATUSES)[number] } : {}),
    ...(sp.id === "waiting" ? { idDocKey: { not: null }, idVerifiedAt: null } : {}),
  };
  const [rows, total, waitingIds] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, select: { id: true, name: true, email: true, phone: true, role: true, status: true, profileScore: true, createdAt: true, idVerifiedAt: true, idDocKey: true, warnCount: true, _count: { select: { listings: true, ordersAsBuyer: true } } } }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { deletedAt: null, idDocKey: { not: null }, idVerifiedAt: null } }),
  ]);
  const d = (x: Date) => x.toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
  const n = (x: number) => formatNumber(x, locale);

  return (
    <>
      <PanelHeading title={tp("users")} subtitle={t("usersSubtitle", { n: total })}
        action={waitingIds > 0 ? <Link href="/admin/users?id=waiting" className="rounded-full bg-sun/20 px-4 py-2 text-sm font-semibold" data-testid="id-waiting">{t("idWaiting", { n: waitingIds })}</Link> : undefined} />
      <form className="card mb-5 grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <Input name="q" defaultValue={q} placeholder={t("searchUsers")} aria-label={t("searchUsers")} data-testid="users-q" />
        <Select name="role" defaultValue={sp.role ?? ""} aria-label={t("role")}>
          <option value="">{t("allRoles")}</option>
          {ROLES.map((r) => <option key={r} value={r}>{t(`role_${r}`)}</option>)}
        </Select>
        <Select name="status" defaultValue={sp.status ?? ""} aria-label={t("status")}>
          <option value="">{t("allStatuses")}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`st_${s}`)}</option>)}
        </Select>
        <Select name="id" defaultValue={sp.id ?? ""} aria-label={t("idDoc")}>
          <option value="">{t("idAny")}</option>
          <option value="waiting">{t("idWaitingOpt")}</option>
        </Select>
        <Button type="submit" variant="ink" className="h-12">{t("filter")}</Button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm" data-testid="users-table">
          <thead className="bg-background text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">{t("name")}</th><th className="p-3">{t("contact")}</th><th className="p-3">{t("role")}</th><th className="p-3">{t("status")}</th><th className="p-3 text-right">{t("score")}</th><th className="p-3 text-right">{t("listingsCol")}</th><th className="p-3">{t("joined")}</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-background/60">
                <td className="p-3 font-semibold"><Link href={`/admin/users/${u.id}`} className="underline-offset-2 hover:underline" data-testid="user-link">{u.name ?? "—"}</Link>
                  {u.idDocKey && !u.idVerifiedAt && <span className="ml-2 rounded-full bg-sun/25 px-2 py-0.5 text-[11px]">{t("idPending")}</span>}
                  {u.warnCount > 0 && <span className="ml-2 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] text-danger">{t("warnings", { n: u.warnCount })}</span>}
                </td>
                <td className="p-3 text-xs"><div>{u.email ?? ""}</div><div className="font-mono">{u.phone ?? ""}</div></td>
                <td className="p-3">{t(`role_${u.role}`)}</td>
                <td className="p-3"><span className={u.status === "ACTIVE" ? "text-success" : "font-semibold text-danger"}>{t(`st_${u.status}`)}</span></td>
                <td className="p-3 text-right tabular-nums">{n(u.profileScore)}%</td>
                <td className="p-3 text-right tabular-nums">{n(u._count.listings)}</td>
                <td className="p-3 whitespace-nowrap">{d(u.createdAt)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="p-6 text-center text-muted">{t("noResults")}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={Math.ceil(total / PER)} sp={sp} />
    </>
  );
}
