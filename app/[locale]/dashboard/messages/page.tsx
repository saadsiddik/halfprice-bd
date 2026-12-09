import { getLocale, getTranslations } from "next-intl/server";
import { MessageCircle } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { Avatar } from "@/components/profile/avatar";
import { maskPhones, hasOrderBetween } from "@/lib/chat";
import { formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("messages") };
}

export default async function Messages() {
  const user = await requireUser("/dashboard/messages");
  const locale = await getLocale();
  const t = await getTranslations("chat");
  const tp = await getTranslations("panel");
  const convs = await prisma.conversation.findMany({
    where: { OR: [{ buyerId: user.id }, { sellerId: user.id }], messages: { some: {} } },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    include: {
      listing: { select: { title: true, images: { orderBy: { order: "asc" }, take: 1, select: { url: true } } } },
      buyer: { select: { id: true, name: true, avatarUrl: true } },
      seller: { select: { id: true, name: true, avatarUrl: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { messages: { where: { readAt: null, senderId: { not: user.id } } } } },
    },
  });
  const rows = await Promise.all(convs.map(async (c) => {
    const reveal = await hasOrderBetween(c.buyerId, c.sellerId);
    const last = c.messages[0];
    return { c, other: c.buyerId === user.id ? c.seller : c.buyer, selling: c.sellerId === user.id, preview: last?.text ? (reveal ? last.text : maskPhones(last.text)) : last?.imageUrl ? `📷 ${t("photo")}` : "", mine: last?.senderId === user.id };
  }));
  const ago = (d: Date) => d.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });

  return (
    <div className="space-y-6">
      <PanelHeading title={tp("messages")} subtitle={t("subtitle")} />
      {!rows.length ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center" data-testid="chat-empty">
          <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--berry)" }}><MessageCircle className="size-8" /></span>
          <h2 className="font-display text-xl font-extrabold">{t("emptyTitle")}</h2>
          <p className="max-w-sm text-sm text-muted">{t("emptyText")}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-border overflow-hidden" data-testid="conversation-list">
          {rows.map(({ c, other, selling, preview, mine }) => (
            <li key={c.id}>
              <Link href={`/dashboard/messages/${c.id}`} className="flex items-center gap-3 p-4 transition hover:bg-background" data-testid="conversation">
                <Avatar src={other.avatarUrl} name={other.name} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate font-semibold">{other.name}</span><span className="shrink-0 rounded-full bg-foreground/5 px-2 py-0.5 text-[10px] font-bold uppercase">{t(selling ? "selling" : "buying")}</span></span>
                  <span className="block truncate text-xs text-muted">{c.listing.title}</span>
                  <span className={c._count.messages ? "block truncate text-sm font-semibold" : "block truncate text-sm text-muted"}>{mine ? `${t("you")}: ` : ""}{preview}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[11px] text-muted">{ago(c.lastMessageAt)}</span>
                  {c._count.messages > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white" data-testid="conv-unread">{formatNumber(c._count.messages, locale)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
