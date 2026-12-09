import { Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

/** Always-visible search. Results page + suggestions arrive in Phase 4. */
export async function SearchBar({ className }: { className?: string }) {
  const t = await getTranslations("nav");
  const locale = await getLocale();
  return (
    <form action={locale === "bn" ? "/bn/search" : "/search"} role="search" className={className}>
      <label className="flex h-11 items-center gap-2 rounded-full border border-border-strong bg-background px-4 transition focus-within:border-foreground focus-within:bg-surface focus-within:ring-4 focus-within:ring-brand/15">
        <Search className="size-4 shrink-0 text-brand" strokeWidth={2.5} />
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
