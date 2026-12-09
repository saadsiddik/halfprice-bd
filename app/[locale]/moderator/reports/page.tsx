import { getLocale, getTranslations } from "next-intl/server";
import { Flag } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ReportActions } from "@/components/reports/report-actions";
import { cn, formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("reports") };
}

/** Reports from buyers: dismiss, remove the listing, warn, or suspend 7 / 30 days. */
export default async function ReportsQueue({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const me = await requireRole(["MODERATOR", "ADMIN"], "/moderator/reports");
  const locale = await getLocale();
  const t = await getTranslations("reports");
  const tp = await getTranslations("panel");
  const handled = (await searchParams).view === "handled";
  const [open, rows] = await Promise.all([
    prisma.report.count({ where: { status: "open" } }),
    prisma.report.findMany({
      where: handled ? { status: { not: "open" } } : { status: "open" },
      orderBy: handled ? { handledAt: "desc" } : { createdAt: "asc" },
      take: 100,
      include: {
        reporter: { select: { name: true } },
        listing: { select: { id: true, slug: true, title: true, status: true, sellerId: true, seller: { select: { name: true, role: true, warnCount: true } } } },
        user: { select: { id: true, name: true, role: true, status: true, warnCount: true } },
      },
    }),
  ]);
  // how many open reports each target has (repeat reports = stronger signal)
  const counts = await prisma.report.groupBy({ by: ["listingId", "userId"], where: { status: "open" }, _count: true });
  const countFor = (r: (typeof rows)[number]) => counts.find((c) => c.listingId === r.listingId && c.userId === r.userId)?._count ?? 1;
  const d = (x: Date) => x.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });

  return (
    <>
      <PanelHeading title={tp("reports")} subtitle={t("subtitle")} />
      <nav className="mb-5 flex gap-2">
        {[["open", t("open", { n: formatNumber(open, locale) })], ["handled", t("handled")]].map(([k, label]) => (
          <Link key={k} href={k === "open" ? "/moderator/reports" : "/moderator/reports?view=handled"} aria-current={(k === "handled") === handled ? "page" : undefined}
            className={cn("rounded-full border px-4 py-1.5 text-sm font-semibold", (k === "handled") === handled ? "border-foreground bg-foreground text-white" : "border-border-strong")}>{label}</Link>
        ))}
      </nav>
      {!rows.length ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center" data-testid="reports-empty">
          <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--leaf)" }}><Flag className="size-8" /></span>
          <p className="font-semibold">{t("empty")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const targetUser = r.user ?? (r.listing ? { id: r.listing.sellerId, name: r.listing.seller.name, role: r.listing.seller.role, warnCount: r.listing.seller.warnCount } : null);
            const own = targetUser?.id === me.id;
            return (
              <li key={r.id} className="card space-y-3 p-5" data-testid="report-item" data-reason={r.reason}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-danger/10 px-2.5 py-1 text-xs font-bold text-danger">{t(`r_${r.reason}`)}</span>
                  {countFor(r) > 1 && !handled && <span className="rounded-full bg-sun/30 px-2.5 py-1 text-xs font-bold">{t("times", { n: formatNumber(countFor(r), locale) })}</span>}
                  <span className="ml-auto text-xs text-muted">{t("by", { name: r.reporter.name ?? "—" })} · {d(r.createdAt)}</span>
                </div>
                <p className="text-sm">
                  {r.listing ? <>{t("listing")}: <Link href={`/listing/${r.listing.slug}`} className="font-semibold underline">{r.listing.title}</Link> <span className="text-muted">({r.listing.status.toLowerCase()})</span> · </> : null}
                  {targetUser && <>{t("user")}: <Link href={`/seller/${targetUser.id}`} className="font-semibold underline">{targetUser.name}</Link>{targetUser.warnCount > 0 && <span className="text-muted"> · {t("warnings", { n: formatNumber(targetUser.warnCount, locale) })}</span>}</>}
                </p>
                {r.note && <p className="rounded-xl bg-background p-3 text-sm">{r.note}</p>}
                {handled ? <p className="text-xs text-muted">{t(`a_${r.action ?? "dismiss"}`)} · {r.handledAt && d(r.handledAt)}</p>
                  : own ? <p className="text-xs text-muted">{t("ownTarget")}</p>
                  : <ReportActions reportId={r.id} hasListing={!!r.listing && r.listing.status !== "REMOVED"} canSuspend={!!targetUser && (targetUser.role === "USER" || me.role === "ADMIN")} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
