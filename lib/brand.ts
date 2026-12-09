import "server-only";
import { siteConfig } from "@/config/site";
import { getSettings } from "@/lib/settings";

/** Brand name from System settings, falling back to config/site.ts. */
export async function getBrand(locale: string) {
  const s = await getSettings(["brand_name", "brand_name_bn"]);
  const en = s.brand_name || siteConfig.name;
  return locale === "bn" ? s.brand_name_bn || (s.brand_name ? s.brand_name : siteConfig.nameBn) : en;
}
