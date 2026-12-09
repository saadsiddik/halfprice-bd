import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/session";
import { Link } from "@/i18n/navigation";
import { conversationFor, hasOrderBetween, loadMessages } from "@/lib/chat";
import { ChatThread } from "@/components/chat/chat-thread";
import { Avatar } from "@/components/profile/avatar";
import { SellerBadge } from "@/components/profile/seller-badge";
import { formatPrice } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("messages") };
}

export default async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/messages/${id}`);
  const c = await conversationFor(user.id, id);
  if (!c) notFound();
  const locale = await getLocale();
  const t = await getTranslations("chat");
  const [initial, revealed] = await Promise.all([loadMessages(user.id, c), hasOrderBetween(c.buyerId, c.sellerId)]);
  const other = c.buyerId === user.id ? c.seller : c.buyer;
  const l = c.listing;

  return (
    <div className="card flex h-[calc(100dvh-var(--header-h)-17rem)] min-h-[420px] flex-col overflow-hidden lg:h-[calc(100dvh-var(--header-h)-6rem)]" data-testid="chat-thread">
      <header className="flex items-center gap-3 border-b border-border p-3 sm:p-4">
        <Link href="/dashboard/messages" className="rounded-full p-2 hover:bg-background" aria-label={t("back")}><ArrowLeft className="size-5" /></Link>
        <Avatar src={other.avatarUrl} name={other.name} size={40} />
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{other.name}</span><SellerBadge score={other.profileScore} size="sm" /></span>
        <Link href={`/listing/${l.slug}`} className="hidden items-center gap-2 rounded-2xl border border-border p-1.5 pr-3 text-xs transition hover:border-foreground sm:flex" data-testid="chat-listing">
          <span className="relative size-10 overflow-hidden rounded-xl bg-background">{l.images[0] && <Image src={`/api/files/${l.images[0].url}`} alt="" fill sizes="40px" className="object-cover" unoptimized />}</span>
          <span className="max-w-40"><span className="line-clamp-1 font-semibold">{l.title}</span><span className="font-bold" style={{ color: l.approvedTier?.color }}>{formatPrice(l.offerPrice, locale)}</span></span>
        </Link>
      </header>
      <ChatThread conversationId={c.id} initial={initial} locale={locale} revealed={revealed} />
    </div>
  );
}
