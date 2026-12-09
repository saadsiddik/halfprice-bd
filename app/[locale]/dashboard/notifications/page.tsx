import { getLocale, getTranslations } from "next-intl/server";
import { BadgeCheck, Bell, IdCard, ListChecks, MessageSquareWarning, TrendingDown, XCircle, Ban } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { IconTile } from "@/components/ui/icon-tile";
import { MarkAllRead } from "@/components/notifications/mark-all";
import { cn, minutesFromNow } from "@/lib/utils";

const ICONS: Record<string, { icon: React.ReactNode; color: string }> = {
  listing_approved: { icon: <BadgeCheck className="size-5" />, color: "#12A150" },
  listing_tier_changed: { icon: <TrendingDown className="size-5" />, color: "#2F6BFF" },
  listing_changes_requested: { icon: <MessageSquareWarning className="size-5" />, color: "#F26A00" },
  listing_rejected: { icon: <XCircle className="size-5" />, color: "#E5383B" },
  listing_removed: { icon: <Ban className="size-5" />, color: "#E5383B" },
  review_queue: { icon: <ListChecks className="size-5" />, color: "#7C4DFF" },
  id_review: { icon: <IdCard className="size-5" />, color: "#0FA3A3" },
};

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("notifications") };
}

export default async function NotificationsPage() {
  const user = await requireUser("/dashboard/notifications");
  const locale = await getLocale();
  const t = await getTranslations("notifications");
  const tp = await getTranslations("panel");
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((n) => !n.readAt).length;
  const rtf = new Intl.RelativeTimeFormat(locale === "bn" ? "bn-BD" : "en", { numeric: "auto" });
  const ago = (d: Date) => {
    const mins = minutesFromNow(d);
    if (Math.abs(mins) < 60) return rtf.format(mins, "minute");
    const hrs = Math.round(mins / 60);
    if (Math.abs(hrs) < 24) return rtf.format(hrs, "hour");
    return rtf.format(Math.round(hrs / 24), "day");
  };

  return (
    <>
      <PanelHeading title={tp("notifications")} subtitle={t("subtitle", { n: unread })} action={unread > 0 ? <MarkAllRead /> : undefined} />
      {items.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <IconTile color="#7C4DFF" className="size-14 rounded-2xl"><Bell className="size-7" /></IconTile>
          <p className="font-semibold">{t("empty")}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-border p-0">
          {items.map((n) => {
            const s = ICONS[n.type] ?? { icon: <Bell className="size-5" />, color: "#FF5A3C" };
            const body = (
              <span className="flex items-start gap-4 p-4">
                <IconTile color={s.color} className="size-10 shrink-0 rounded-xl">{s.icon}</IconTile>
                <span className="min-w-0 flex-1">
                  <span className={cn("block", n.readAt ? "font-medium" : "font-bold")}>{n.title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{n.body}</span>
                  <span className="mt-1 block text-xs text-muted">{ago(n.createdAt)}</span>
                </span>
                {!n.readAt && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-brand" aria-label={t("unread")} />}
              </span>
            );
            return (
              <li key={n.id} data-testid="notification" className={cn(!n.readAt && "bg-brand/[0.03]")}>
                {n.link ? <a href={`/api/notifications/${n.id}/open?locale=${locale}`} className="block hover:bg-foreground/[0.02]">{body}</a> : body}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
