import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

// Read NEXT_PUBLIC_SITE_URL at request time, not at build time (the build runs on another machine).
export const dynamic = "force-dynamic";

/** Keep private panels, carts and API out of search engines; point them at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  const base = siteConfig.url.replace(/\/$/, "");
  const priv = ["/admin", "/moderator", "/dashboard", "/cart", "/checkout", "/order", "/pay", "/login", "/register", "/forgot-password", "/maintenance", "/forbidden"];
  return {
    rules: [{ userAgent: "*", allow: ["/", "/api/og/"], disallow: [...priv, ...priv.map((p) => `/bn${p}`), "/api/", "/search?q="] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
