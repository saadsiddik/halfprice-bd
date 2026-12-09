import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { isPrivateKey, isValidKey, readStored, UPLOAD_DIR } from "@/lib/storage";

// resized copies for public images (?w=), made once and kept on disk next to the uploads
const WIDTHS = [128, 256, 384, 640, 828, 1080];
async function resized(key: string, want: number) {
  const w = WIDTHS.find((x) => x >= want);
  if (!w) return null; // bigger than our largest step: serve the original (max 1600–2000px)
  const file = path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, ".thumbs", String(w), key);
  try { return await readFile(/*turbopackIgnore: true*/ file); } catch {}
  const src = await readStored(key);
  if (!src) return null;
  const out = await sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
  await mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ file, out).catch(() => {});
  return out;
}

export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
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

  const want = Number(new URL(req.url).searchParams.get("w"));
  const data = (!isPrivateKey(key) && want > 0 ? await resized(key, want) : null) ?? (await readStored(key));
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": isPrivateKey(key) ? "private, no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
