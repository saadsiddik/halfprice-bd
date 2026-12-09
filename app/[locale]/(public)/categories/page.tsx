import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { getCategoryTree } from "@/lib/data/catalog";
import { formatNumber } from "@/lib/utils";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("categories") };
}

export default async function CategoriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("nav");
  const th = await getTranslations("home");
  const categories = await getCategoryTree();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="font-display text-3xl font-black">{t("categories")}</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <section key={c.id} className="glass p-5">
            <Link href={`/category/${c.slug}`} className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-surface-strong">
                <CategoryIcon name={c.icon} className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">{locale === "bn" ? c.nameBn : c.name}</h2>
                <p className="text-xs text-muted">{th("subcategories", { count: formatNumber(c.children.length, locale) })}</p>
              </div>
            </Link>
            <ul className="mt-4 flex flex-wrap gap-2">
              {c.children.map((s) => (
                <li key={s.id}>
                  <Link href={`/category/${s.slug}`} className="inline-block rounded-full border border-border px-3 py-1 text-xs hover:bg-surface">
                    {locale === "bn" ? s.nameBn : s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
