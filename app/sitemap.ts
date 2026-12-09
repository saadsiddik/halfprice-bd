import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";
import { localePath } from "@/lib/seo";

/** XML sitemap: home, static pages, tiers, categories, live listings and sellers, each with en/bn alternates. */
export const dynamic = "force-dynamic";

const base = siteConfig.url.replace(/\/$/, "");
function entry(path: string, lastModified?: Date, priority = 0.5, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "weekly"): MetadataRoute.Sitemap[number] {
  return {
    url: base + localePath(routing.defaultLocale, path),
    lastModified,
    changeFrequency,
    priority,
    alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, base + localePath(l, path)])) },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tiers, cats, listings, sellers] = await Promise.all([
    prisma.discountTier.findMany({ where: { active: true }, select: { percent: true, updatedAt: true } }),
    prisma.category.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } }),
    prisma.listing.findMany({ where: { status: "LIVE", approvedTierId: { not: null }, seller: { status: "ACTIVE", deletedAt: null } }, select: { slug: true, updatedAt: true }, orderBy: { approvedAt: "desc" }, take: 40000 }),
    prisma.user.findMany({ where: { status: "ACTIVE", deletedAt: null, listings: { some: { status: "LIVE" } } }, select: { id: true, updatedAt: true }, take: 5000 }),
  ]);
  return [
    entry("/", new Date(), 1, "daily"),
    entry("/search", new Date(), 0.8, "daily"),
    entry("/categories", undefined, 0.6),
    ...["about", "how-discounts-are-verified", "help", "terms", "privacy"].map((p) => entry(`/${p}`, undefined, 0.3, "monthly")),
    ...tiers.map((t) => entry(`/deals/${t.percent}`, t.updatedAt, 0.8, "daily")),
    ...cats.map((c) => entry(`/category/${c.slug}`, c.updatedAt, 0.7, "daily")),
    ...listings.map((l) => entry(`/listing/${l.slug}`, l.updatedAt, 0.6, "daily")),
    ...sellers.map((s) => entry(`/seller/${s.id}`, s.updatedAt, 0.4)),
  ];
}
