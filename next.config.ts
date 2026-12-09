import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Self-contained server bundle for cPanel / VPS hosting (server.js + minimal node_modules).
  output: "standalone",
  // Cache Components is off: session-based role checks and next-intl run per request.
  // Hot public pages use ISR / revalidation instead (see SPEC.md → Performance).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Photo uploads are max 5 MB (checked again on the server).
    serverActions: { bodySizeLimit: "6mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");
export default withNextIntl(nextConfig);
