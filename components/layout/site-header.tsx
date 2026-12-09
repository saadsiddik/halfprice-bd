import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";
import { SearchBar } from "./search-bar";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { buttonVariants } from "@/components/ui/button";

export async function SiteHeader() {
  const locale = await getLocale();
  const t = await getTranslations("nav");
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Logo locale={locale} />
        <SearchBar className="mx-auto hidden w-full max-w-xl md:block" />
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Suspense><LocaleSwitcher /></Suspense>
          <ThemeToggle />
          <Link href="/dashboard/listings/new" className={buttonVariants({ size: "sm", className: "hidden lg:inline-flex" })}>
            <Plus /> {t("postDeal")}
          </Link>
          <UserMenu />
        </div>
      </div>
      {/* Search stays visible on mobile too */}
      <div className="px-4 pb-3 md:hidden">
        <SearchBar />
      </div>
    </header>
  );
}
