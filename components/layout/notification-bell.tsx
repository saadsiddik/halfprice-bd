import { Bell } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/utils";

/** Bell with unread count. Renders nothing for guests. */
export async function NotificationBell({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const t = await getTranslations("nav");
  const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  return (
    <Link
      href="/dashboard/notifications"
      className="relative grid size-10 place-items-center rounded-full text-foreground transition hover:bg-foreground/5"
      aria-label={unread ? t("notificationsUnread", { n: unread }) : t("notifications")}
      data-testid="bell"
    >
      <Bell className="size-5" />
      {unread > 0 && (
        <span className="absolute right-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-surface">
          {unread > 9 ? "9+" : formatNumber(unread, locale)}
        </span>
      )}
    </Link>
  );
}
