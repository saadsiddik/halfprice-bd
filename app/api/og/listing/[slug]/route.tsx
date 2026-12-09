import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { readStored } from "@/lib/storage";
import { siteConfig } from "@/config/site";

/** 1200×630 share image for a live listing: its photo, the checked tier sticker, price and brand. */
export const runtime = "nodejs";

let fonts: { name: string; data: Buffer; weight: 700; style: "normal" }[] | null = null;
async function loadFonts() {
  if (fonts) return fonts;
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "og-fonts");
  const [latin, bengali] = await Promise.all([
    readFile(/*turbopackIgnore: true*/ path.join(dir, "hind-siliguri-latin-700-normal.woff")),
    readFile(/*turbopackIgnore: true*/ path.join(dir, "hind-siliguri-bengali-700-normal.woff")),
  ]);
  fonts = [
    { name: "Hind", data: latin, weight: 700, style: "normal" },
    { name: "HindBn", data: bengali, weight: 700, style: "normal" },
  ];
  return fonts;
}

const taka = (n: number) => `৳${n.toLocaleString("en-IN")}`;

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await prisma.listing.findFirst({
    where: { slug, status: { in: ["LIVE", "SOLD_OUT"] }, approvedTierId: { not: null } },
    select: { title: true, offerPrice: true, originalPrice: true, verifiedOriginalPrice: true, district: true, approvedTier: { select: { percent: true, color: true } }, images: { orderBy: { order: "asc" }, take: 1, select: { url: true } } },
  });
  if (!l || !l.approvedTier) return new Response("Not found", { status: 404 });

  // Satori can't draw WebP: convert the cover to JPEG and inline it
  let photo: string | null = null;
  const raw = l.images[0] ? await readStored(l.images[0].url) : null;
  if (raw) photo = `data:image/jpeg;base64,${(await sharp(raw).resize(700, 630, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer()).toString("base64")}`;
  const tier = l.approvedTier;
  const original = l.verifiedOriginalPrice ?? l.originalPrice;
  const title = l.title.length > 70 ? `${l.title.slice(0, 68)}…` : l.title;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FBFAF7", fontFamily: "Hind, HindBn" }}>
        <div style={{ width: 700, height: 630, display: "flex", position: "relative", background: "#EFECE6" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori needs a plain img */}
          {photo && <img src={photo} width={700} height={630} style={{ objectFit: "cover" }} alt="" />}
          <div style={{ position: "absolute", top: 36, left: 36, width: 190, height: 190, borderRadius: 999, background: tier.color, color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", border: "8px solid #fff", transform: "rotate(-10deg)", boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}>
            <div style={{ fontSize: 80, lineHeight: 1, display: "flex" }}>{tier.percent}%</div>
            <div style={{ fontSize: 30, lineHeight: 1, display: "flex" }}>OFF</div>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "48px 44px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, background: "#FF5A3C", color: "#fff", fontSize: 34, display: "flex", alignItems: "center", justifyContent: "center" }}>½</div>
            <div style={{ fontSize: 30, color: "#16151F", display: "flex" }}>{siteConfig.name}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: 44, lineHeight: 1.15, color: "#16151F", display: "flex" }}>{title}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <div style={{ fontSize: 64, color: "#FF5A3C", display: "flex" }}>{taka(l.offerPrice)}</div>
              <div style={{ fontSize: 34, color: "#8A8899", textDecoration: "line-through", display: "flex" }}>{taka(original)}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 26, color: "#12A150" }}><div style={{ width: 18, height: 18, borderRadius: 999, background: "#12A150", display: "flex" }} />Discount checked by a moderator · {l.district}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await loadFonts(), headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
  );
}
