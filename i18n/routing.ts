import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "bn"],
  defaultLocale: "en",
  // /listing/... = English, /bn/listing/... = Bangla (gives clean hreflang pairs)
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
