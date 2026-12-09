import { notFound } from "next/navigation";
import { alternatesFor } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSetting } from "@/lib/settings";
import { DEFAULT_PAGES } from "@/lib/static-pages";
import { RichText } from "@/components/content/rich-text";

/** About, Help, Terms, Privacy, How discounts are verified: text edited in Admin → CMS → Pages. */
const PAGES = { about: "about", help: "help", terms: "terms", privacy: "privacy", "how-discounts-are-verified": "how" } as const;
type Key = (typeof PAGES)[keyof typeof PAGES];

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; page: string }> }) {
  const { locale, page } = await params;
  const key = PAGES[page as keyof typeof PAGES];
  if (!key) return {};
  const t = await getTranslations({ locale, namespace: "footer" });
  return { title: t(key), alternates: alternatesFor(locale, `/${page}`) };
}

export default async function StaticPage({ params }: { params: Promise<{ locale: string; page: string }> }) {
  const { locale, page } = await params;
  setRequestLocale(locale);
  const key = PAGES[page as keyof typeof PAGES] as Key | undefined;
  if (!key) notFound();
  const t = await getTranslations("footer");
  const saved = await getSetting(`page_${key}`);
  const lang = locale === "bn" ? "bn" : "en";
  const text = saved[lang]?.trim() || saved.en?.trim() || DEFAULT_PAGES[key][lang];
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16" data-testid="static-page">
      <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{t(key)}</h1>
      <div className="mt-6 text-[1.02rem]"><RichText text={text} /></div>
    </article>
  );
}
