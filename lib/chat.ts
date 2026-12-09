import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Phone numbers stay hidden in chat until the two people have an order together
 * (spec: "phone numbers hidden until an order exists"). Catches 01XXXXXXXXX with
 * spaces/dashes, +880 / 880 prefixes, and Bangla digits. Masked when shown, so the
 * real text appears once an order exists.
 */
const D = "[0-9০-৯]";
const SEP = "[\\s.\\-]*";
const PHONE_RE = new RegExp(`(?:(?:\\+|00)?\\s*[8৮]${SEP}[8৮]${SEP})?[0০]${SEP}[1১]${SEP}[3-9৩-৯](?:${SEP}${D}){8}`, "g");
export function maskPhones(text: string) {
  return text.replace(PHONE_RE, "01•••••••••");
}

export async function hasOrderBetween(a: string, b: string) {
  const n = await prisma.order.count({ where: { OR: [{ buyerId: a, sellerId: b }, { buyerId: b, sellerId: a }] } });
  return n > 0;
}

export async function unreadMessages(userId: string) {
  return prisma.message.count({
    where: { readAt: null, senderId: { not: userId }, conversation: { OR: [{ buyerId: userId }, { sellerId: userId }] } },
  });
}

/** The conversation, only if this user is one of its two people. */
export async function conversationFor(userId: string, id: string) {
  const c = await prisma.conversation.findUnique({
    where: { id },
    include: {
      listing: { select: { id: true, slug: true, title: true, offerPrice: true, status: true, images: { orderBy: { order: "asc" }, take: 1, select: { url: true } }, approvedTier: { select: { percent: true, color: true } } } },
      buyer: { select: { id: true, name: true, avatarUrl: true, profileScore: true } },
      seller: { select: { id: true, name: true, avatarUrl: true, profileScore: true } },
    },
  });
  if (!c || (c.buyerId !== userId && c.sellerId !== userId)) return null;
  return c;
}

export type ChatMessage = { id: string; mine: boolean; text: string | null; image: string | null; at: string; read: boolean };

/** Messages after a cursor, phone-masked unless an order exists; marks the other side's messages read. */
export async function loadMessages(userId: string, conversation: { id: string; buyerId: string; sellerId: string }, afterId?: string | null) {
  const after = afterId ? await prisma.message.findFirst({ where: { id: afterId, conversationId: conversation.id }, select: { createdAt: true } }) : null;
  const rows = await prisma.message.findMany({
    where: { conversationId: conversation.id, ...(after ? { createdAt: { gt: after.createdAt } } : {}) },
    orderBy: { createdAt: "asc" },
    take: after ? 100 : 200,
  });
  const reveal = await hasOrderBetween(conversation.buyerId, conversation.sellerId);
  const unread = rows.filter((m) => m.senderId !== userId && !m.readAt).map((m) => m.id);
  if (unread.length) await prisma.message.updateMany({ where: { id: { in: unread } }, data: { readAt: new Date() } });
  return rows.map<ChatMessage>((m) => ({
    id: m.id, mine: m.senderId === userId, text: m.text == null ? null : reveal ? m.text : maskPhones(m.text),
    image: m.imageUrl, at: m.createdAt.toISOString(), read: !!m.readAt || unread.includes(m.id),
  }));
}
