import { getLocale, getTranslations } from "next-intl/server";
import { SearchSuggest } from "@/components/deals/search-suggest";

/** Always-visible search with typeahead suggestions and recent searches. */
export async function SearchBar({ className }: { className?: string }) {
  const t = await getTranslations("nav");
  const locale = await getLocale();
  return (
    <div className={className}>
      <SearchSuggest action={locale === "bn" ? "/bn/search" : "/search"} placeholder={t("searchPlaceholder")} locale={locale} />
    </div>
  );
}
