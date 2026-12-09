import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

/** Static pages — CMS-editable content arrives in Phase 6. */
const PAGES = { about: "about", help: "help", terms: "terms", privacy: "privacy", "how-discounts-are-verified": "how" } as const;

export function generateStaticParams() {
  return Object.keys(PAGES).map((page) => ({ page }));
}
export const dynamicParams = false;

export default async function StaticPage({ params }: { params: Promise<{ locale: string; page: string }> }) {
  const { locale, page } = await params;
  setRequestLocale(locale);
  const key = PAGES[page as keyof typeof PAGES];
  if (!key) notFound();
  const t = await getTranslations("footer");
  const tp = await getTranslations("panel");
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-display text-3xl font-black">{t(key)}</h1>
      <p className="mt-4 text-muted">{tp("placeholder")}</p>
    </div>
  );
}
