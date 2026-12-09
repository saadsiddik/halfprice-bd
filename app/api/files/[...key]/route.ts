import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isPrivateKey, isValidKey, readStored } from "@/lib/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (!isValidKey(key)) return new Response("Not found", { status: 404 });

  if (isPrivateKey(key)) {
    const session = await auth();
    const user = session?.user;
    if (!user) return new Response("Unauthorized", { status: 401 });
    if (key.startsWith("id-docs/") && user.role !== "ADMIN") {
      // ID documents: only the owner or an admin.
      const owner = await prisma.user.findFirst({ where: { id: user.id, idDocKey: key }, select: { id: true } });
      if (!owner) return new Response("Forbidden", { status: 403 });
    }
    if (key.startsWith("proofs/") && user.role === "USER") {
      // Price receipts: the seller who uploaded it, plus moderators and admins.
      const own = await prisma.listing.findFirst({ where: { sellerId: user.id, proofKey: key }, select: { id: true } });
      if (!own) return new Response("Forbidden", { status: 403 });
    }
    if (key.startsWith("chat/") && user.role !== "ADMIN") {
      // Chat photos: only the two people in that conversation (admins for disputes).
      const msg = await prisma.message.findFirst({
        where: { imageUrl: key, conversation: { OR: [{ buyerId: user.id }, { sellerId: user.id }] } },
        select: { id: true },
      });
      if (!msg) return new Response("Forbidden", { status: 403 });
    }
  }

  const data = await readStored(key);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": isPrivateKey(key) ? "private, no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
