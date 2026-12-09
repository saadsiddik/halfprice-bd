import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/config/site";

/** Active tiers from the DB (falls back to config if the table is empty). Cached 5 min. */
export const getTiers = unstable_cache(
  async () => {
    const tiers = await prisma.discountTier.findMany({ where: { active: true }, orderBy: { percent: "asc" } });
    return tiers.length ? tiers : siteConfig.tiersFallback.map((t, i) => ({ id: -(i + 1), ...t, active: true }));
  },
  ["tiers"],
  { revalidate: 300, tags: ["tiers"] },
);

/** Top-level categories with their subcategories. Cached 5 min. */
export const getCategoryTree = unstable_cache(
  async () =>
    prisma.category.findMany({
      where: { parentId: null, active: true },
      orderBy: { order: "asc" },
      include: { children: { where: { active: true }, orderBy: { order: "asc" } } },
    }),
  ["category-tree"],
  { revalidate: 300, tags: ["categories"] },
);
