import { routing } from "@/i18n/routing";

/** Path for a locale under the "as-needed" prefix rule: English has no prefix, Bangla is /bn. */
export function localePath(locale: string, path: string) {
  const p = path === "/" ? "" : path;
  return locale === routing.defaultLocale ? p || "/" : `/${locale}${p}`;
}

/** canonical + hreflang links (en, bn, x-default) for a page. `path` has no locale prefix. */
export function alternatesFor(locale: string, path: string) {
  return {
    canonical: localePath(locale, path),
    languages: { ...Object.fromEntries(routing.locales.map((l) => [l, localePath(l, path)])), "x-default": localePath(routing.defaultLocale, path) },
  };
}
