"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { saveImage, UploadError, isValidKey } from "@/lib/storage";
import { signUpload, verifyUpload } from "@/lib/upload-token";
import { notify } from "@/lib/notify";
import { maskPhones, hasOrderBetween, type ChatMessage } from "@/lib/chat";

/** "Chat with seller" on a listing → open (or create) the buyer's conversation for it. */
export async function startConversationAction(listingId: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  if (user.status !== "ACTIVE") return { ok: false, error: "suspended" };
  const l = await prisma.listing.findUnique({ where: { id: String(listingId) }, select: { id: true, sellerId: true, status: true } });
  if (!l) return { ok: false, error: "not_found" };
  if (l.sellerId === user.id) return { ok: false, error: "own_listing" };
  const existing = await prisma.conversation.findUnique({ where: { listingId_buyerId: { listingId: l.id, buyerId: user.id } }, select: { id: true } });
  if (existing) return { ok: true, id: existing.id };
  if (l.status !== "LIVE") return { ok: false, error: "not_found" };
  const c = await prisma.conversation.create({ data: { listingId: l.id, buyerId: user.id, sellerId: l.sellerId } });
  return { ok: true, id: c.id };
}

export async function uploadChatImageAction(fd: FormData): Promise<{ ok: true; key: string; sig: string } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const file = fd.get("file");
  if (!(file instanceof File)) return { ok: false, error: "upload_empty" };
  try {
    const key = await saveImage(file, "chat");
    return { ok: true, key, sig: signUpload(user.id, key) };
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, error: `upload_${e.code}` };
    throw e;
  }
}

const lastNotice = new Map<string, number>();

export async function sendMessageAction(conversationId: string, input: { text?: string; image?: { key: string; sig: string } }): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  if (user.status !== "ACTIVE") return { ok: false, error: "suspended" };
  const c = await prisma.conversation.findUnique({ where: { id: String(conversationId) }, select: { id: true, buyerId: true, sellerId: true, listing: { select: { title: true } } } });
  if (!c || (c.buyerId !== user.id && c.sellerId !== user.id)) return { ok: false, error: "not_found" };
  const text = typeof input?.text === "string" ? input.text.trim().slice(0, 2000) : "";
  let image: string | null = null;
  if (input?.image) {
    if (!isValidKey(input.image.key) || !input.image.key.startsWith("chat/") || !verifyUpload(user.id, input.image.key, input.image.sig)) return { ok: false, error: "upload_invalid" };
    image = input.image.key;
  }
  if (!text && !image) return { ok: false, error: "empty" };
  // simple flood guard: 20 messages a minute
  const recent = await prisma.message.count({ where: { senderId: user.id, createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent >= 20) return { ok: false, error: "slow_down" };

  const m = await prisma.message.create({ data: { conversationId: c.id, senderId: user.id, text: text || null, imageUrl: image } });
  await prisma.conversation.update({ where: { id: c.id }, data: { lastMessageAt: m.createdAt } });

  // in-app notice for the other person, at most one per conversation every 10 minutes
  const to = c.buyerId === user.id ? c.sellerId : c.buyerId;
  const k = `${c.id}:${to}`;
  if (Date.now() - (lastNotice.get(k) ?? 0) > 600_000) {
    lastNotice.set(k, Date.now());
    await notify(to, {
      type: "message",
      title: { en: `New message about “${c.listing.title}”`, bn: `“${c.listing.title}” নিয়ে নতুন মেসেজ` },
      body: { en: `${user.name ?? "Someone"} sent you a message.`, bn: `${user.name ?? "কেউ"} আপনাকে মেসেজ পাঠিয়েছেন।` },
      link: `/dashboard/messages/${c.id}`,
    });
  }
  const reveal = await hasOrderBetween(c.buyerId, c.sellerId);
  return { ok: true, message: { id: m.id, mine: true, text: m.text == null ? null : reveal ? m.text : maskPhones(m.text), image: m.imageUrl, at: m.createdAt.toISOString(), read: false } };
}
