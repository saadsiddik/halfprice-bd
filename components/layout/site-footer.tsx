import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/config/site";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const locale = await getLocale();
  const links = [
    { href: "/about", label: t("about") },
    { href: "/help", label: t("help") },
    { href: "/how-discounts-are-verified", label: t("how") },
    { href: "/terms", label: t("terms") },
    { href: "/privacy", label: t("privacy") },
  ];
  return (
    <footer className="mt-16 hidden border-t border-border/60 md:block">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted">
        <p>© {new Date().getFullYear()} {locale === "bn" ? siteConfig.nameBn : siteConfig.name}. {t("rights")}</p>
        <nav className="flex flex-wrap gap-5">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">{l.label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
