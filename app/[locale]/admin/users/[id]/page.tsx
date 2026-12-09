import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { FileImage } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getScoreBreakdown } from "@/lib/score";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { AdminAction } from "@/components/admin/admin-action";
import { formatNumber, formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("users") };
}

/** One person: profile, score steps, ID document, role/status controls, history. */
export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole(["ADMIN"], "/admin/users");
  const { id } = await params;
  const u = await prisma.user.findUnique({
    where: { id },
    include: { _count: { select: { listings: true, ordersAsBuyer: true, ordersAsSeller: true, reportsAgainst: true } } },
  });
  if (!u || u.deletedAt) notFound();
  const locale = await getLocale();
  const t = await getTranslations("adminX");
  const [{ score, steps }, decisions, reports, audit, gmv] = await Promise.all([
    getScoreBreakdown(u.id),
    prisma.moderationAction.findMany({ where: { listing: { sellerId: u.id } }, orderBy: { createdAt: "desc" }, take: 10, include: { listing: { select: { title: true, slug: true } }, moderator: { select: { name: true } } } }),
    prisma.report.findMany({ where: { OR: [{ userId: u.id }, { listing: { sellerId: u.id } }] }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.auditLog.findMany({ where: { entity: "User", entityId: u.id }, orderBy: { createdAt: "desc" }, take: 10, include: { actor: { select: { name: true } } } }),
    prisma.order.aggregate({ where: { sellerId: u.id, status: "COMPLETED" }, _sum: { total: true } }),
  ]);
  const d = (x: Date) => x.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });
  const n = (x: number) => formatNumber(x, locale);
  const self = u.id === me.id;
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-4 border-b border-border py-2 last:border-0"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;

  return (
    <div className="space-y-6">
      <PanelHeading title={u.name ?? "—"} subtitle={`${t(`role_${u.role}`)} · ${t(`st_${u.status}`)}`} action={<Link href="/admin/users" className="text-sm font-semibold underline">← {t("allUsers")}</Link>} />

      {u.status !== "ACTIVE" && (
        <p className="card border-danger/30 bg-danger/5 p-4 text-sm" data-testid="user-status-note">
          <b>{t(`st_${u.status}`)}</b>{u.suspendedUntil && ` · ${t("until", { date: d(u.suspendedUntil) })}`}{u.statusReason && ` · ${u.statusReason}`}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-2 font-display text-lg font-extrabold">{t("profile")}</h2>
          <dl className="text-sm">
            {row(t("email"), <>{u.email ?? "—"} {u.emailVerifiedAt && <span className="text-success">✓</span>}</>)}
            {row(t("phone"), <span className="font-mono">{u.phone ?? "—"} {u.phoneVerifiedAt && <span className="text-success">✓</span>}</span>)}
            {row(t("location"), [u.area, u.district, u.division].filter(Boolean).join(", ") || "—")}
            {row(t("joined"), d(u.createdAt))}
            {row(t("rating"), u.ratingCount ? `${u.ratingAvg.toFixed(1)} ★ (${n(u.ratingCount)})` : "—")}
            {row(t("listingsCol"), n(u._count.listings))}
            {row(t("sales"), `${n(u._count.ordersAsSeller)} · ${formatPrice(gmv._sum.total ?? 0, locale)}`)}
            {row(t("purchases"), n(u._count.ordersAsBuyer))}
            {row(t("warningsLabel"), n(u.warnCount))}
            {u.facebookUrl && row("Facebook", <a href={u.facebookUrl} target="_blank" rel="noreferrer nofollow" className="text-sky underline">{t("open")}</a>)}
          </dl>
          <p className="mt-3"><Link href={`/seller/${u.id}`} className="text-sm font-semibold text-sky underline">{t("publicProfile")}</Link></p>
        </section>

        <section className="card p-5" data-testid="user-score">
          <h2 className="mb-2 font-display text-lg font-extrabold">{t("score")} · {n(score)}%</h2>
          <ul className="space-y-1.5 text-sm">
            {steps.map((s) => (
              <li key={s.key} className="flex justify-between"><span className={s.done ? "" : "text-muted"}>{s.done ? "✓" : "○"} {locale === "bn" ? s.labelBn ?? s.label : s.label}</span><span className="tabular-nums text-muted">+{n(s.percent)}%</span></li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <AdminAction target={{ kind: "user", id: u.id, payload: { type: "reset_score_steps" } }} label={t("resetSteps")} confirm danger testId="ua-reset" />
          </div>
        </section>
      </div>

      <section className="card p-5" data-testid="user-id-doc">
        <h2 className="mb-2 font-display text-lg font-extrabold">{t("idDoc")}</h2>
        {!u.idDocKey ? <p className="text-sm text-muted">{t("idNone")}</p> : (
          <div className="flex flex-wrap items-start gap-3">
            <a href={`/api/files/${u.idDocKey}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm font-semibold text-sky underline" data-testid="id-open"><FileImage className="size-4" /> {t("idOpen")}</a>
            <span className="text-sm text-muted">{u.idSubmittedAt && d(u.idSubmittedAt)}</span>
            {u.idVerifiedAt ? <span className="text-sm font-semibold text-success" data-testid="id-verified">✓ {t("idVerified", { date: d(u.idVerifiedAt) })}</span> : (
              <div className="flex w-full flex-wrap gap-2">
                <AdminAction target={{ kind: "user", id: u.id, payload: { type: "verify_id" } }} label={t("idApprove")} testId="ua-verify" />
                <AdminAction target={{ kind: "user", id: u.id, payload: { type: "reject_id" } }} label={t("idReject")} fields={["reason"]} danger testId="ua-reject-id" />
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card p-5" data-testid="user-controls">
        <h2 className="mb-1 font-display text-lg font-extrabold">{t("controls")}</h2>
        {self ? <p className="text-sm text-muted">{t("selfNote")}</p> : (
          <>
            <p className="mb-3 text-sm text-muted">{t("controlsNote")}</p>
            <div className="flex flex-wrap gap-2">
              {(["USER", "MODERATOR", "ADMIN"] as const).filter((r) => r !== u.role).map((r) => (
                <AdminAction key={r} target={{ kind: "user", id: u.id, payload: { type: "role", role: r } }} label={t("makeRole", { role: t(`role_${r}`) })} confirm testId={`ua-role-${r}`} />
              ))}
              {u.status === "ACTIVE" ? (
                <>
                  <AdminAction target={{ kind: "user", id: u.id, payload: { type: "suspend" } }} label={t("suspend")} fields={["days", "reason"]} danger testId="ua-suspend" />
                  <AdminAction target={{ kind: "user", id: u.id, payload: { type: "ban" } }} label={t("ban")} fields={["reason"]} danger testId="ua-ban" />
                </>
              ) : (
                <AdminAction target={{ kind: "user", id: u.id, payload: { type: "activate" } }} label={t(u.status === "BANNED" ? "unban" : "unsuspend")} confirm testId="ua-activate" />
              )}
            </div>
          </>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-2 font-display text-lg font-extrabold">{t("modHistory")}</h2>
          {!decisions.length && <p className="text-sm text-muted">{t("none")}</p>}
          <ul className="divide-y divide-border text-sm">
            {decisions.map((m) => <li key={m.id} className="py-2"><b>{m.action}</b> · <Link href={`/listing/${m.listing.slug}`} className="underline">{m.listing.title}</Link><div className="text-xs text-muted">{m.moderator.name} · {d(m.createdAt)}{m.reason && ` · ${m.reason}`}</div></li>)}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-2 font-display text-lg font-extrabold">{t("reportsAbout", { n: u._count.reportsAgainst })}</h2>
          {!reports.length && <p className="text-sm text-muted">{t("none")}</p>}
          <ul className="divide-y divide-border text-sm">
            {reports.map((r) => <li key={r.id} className="py-2">{r.reason} · <span className="text-muted">{r.status}{r.action && ` (${r.action})`} · {d(r.createdAt)}</span>{r.note && <div className="text-xs text-muted">{r.note}</div>}</li>)}
          </ul>
          <h2 className="mb-2 mt-5 font-display text-lg font-extrabold">{t("staffChanges")}</h2>
          {!audit.length && <p className="text-sm text-muted">{t("none")}</p>}
          <ul className="divide-y divide-border text-sm">
            {audit.map((a) => <li key={a.id} className="py-2"><b>{a.action}</b> · <span className="text-muted">{a.actor.name} · {d(a.createdAt)}</span></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
