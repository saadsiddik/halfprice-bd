import { Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

/** Always-visible search. Results page + suggestions arrive in Phase 4. */
export async function SearchBar({ className }: { className?: string }) {
  const t = await getTranslations("nav");
  const locale = await getLocale();
  return (
    <form action={locale === "bn" ? "/bn/search" : "/search"} role="search" className={className}>
      <label className="glass flex h-11 items-center gap-2 rounded-full! px-4 focus-within:ring-2 focus-within:ring-ring/40">
        <Search className="size-4 shrink-0 text-muted" />
        <input
          name="q"
          type="search"
          placeholder={t("searchPlaceholder")}
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
        />
      </label>
    </form>
  );
}
