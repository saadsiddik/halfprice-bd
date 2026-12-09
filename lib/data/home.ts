import "server-only";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { cardsFor } from "@/lib/data/deals";

/** Admin-picked homepage blocks. Only live deals from active sellers are shown; an ended flash sale disappears. */
export async function homeExtras(locale: string) {
  const s = await getSettings(["hero_title", "hero_subtitle", "featured_listing_ids", "deal_of_day_id", "flash_sale"]);
  const lang = locale === "bn" ? "bn" : "en";
  const flashOn = !!s.flash_sale.endsAt && new Date(s.flash_sale.endsAt).getTime() > Date.now() && s.flash_sale.listingIds.length > 0;
  const wanted = [...s.featured_listing_ids, ...(flashOn ? s.flash_sale.listingIds : []), s.deal_of_day_id].filter(Boolean);
  const [live, banners] = await Promise.all([
    wanted.length ? prisma.listing.findMany({ where: { id: { in: wanted }, status: "LIVE", approvedTierId: { not: null }, seller: { status: "ACTIVE" } }, select: { id: true } }) : [],
    prisma.banner.findMany({ where: { active: true }, orderBy: { order: "asc" }, take: 6 }),
  ]);
  const ok = new Set(live.map((l) => l.id));
  const keep = (ids: string[]) => ids.filter((id) => ok.has(id));
  const [featured, flash, dod] = await Promise.all([
    cardsFor(keep(s.featured_listing_ids)),
    flashOn ? cardsFor(keep(s.flash_sale.listingIds)) : Promise.resolve([]),
    s.deal_of_day_id && ok.has(s.deal_of_day_id) ? cardsFor([s.deal_of_day_id]) : Promise.resolve([]),
  ]);
  return {
    heroTitle: s.hero_title[lang]?.trim() || "",
    heroSubtitle: s.hero_subtitle[lang]?.trim() || "",
    banners: banners.map((b) => ({ id: b.id, title: (lang === "bn" && b.titleBn) || b.title, imageUrl: b.imageUrl, link: b.link })),
    featured,
    flash: flash.length ? { title: (lang === "bn" ? s.flash_sale.titleBn : s.flash_sale.titleEn) || "", endsAt: s.flash_sale.endsAt!, items: flash } : null,
    dealOfDay: dod[0] ?? null,
  };
}
