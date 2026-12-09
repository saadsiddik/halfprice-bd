import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getBrand } from "@/lib/brand";
import { getSettings } from "@/lib/settings";
import { Logo } from "./logo";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const locale = await getLocale();
  const [brand, contact] = await Promise.all([getBrand(locale), getSettings(["contact_email", "contact_phone", "facebook_page_url"])]);
  const links = [
    { href: "/about", label: t("about") },
    { href: "/help", label: t("help") },
    { href: "/how-discounts-are-verified", label: t("how") },
    { href: "/terms", label: t("terms") },
    { href: "/privacy", label: t("privacy") },
  ];
  return (
    <footer className="mt-20 hidden border-t border-border bg-surface md:block">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-10 text-sm text-muted">
        <div className="space-y-2">
          <Logo locale={locale} />
          <p>© {new Date().getFullYear()} {brand}. {t("rights")}</p>
          {(contact.contact_phone || contact.contact_email) && <p className="text-xs">{[contact.contact_phone, contact.contact_email].filter(Boolean).join(" · ")}</p>}
        </div>
        <nav className="flex flex-wrap gap-6 font-medium">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">{l.label}</Link>
          ))}
          {contact.facebook_page_url && <a href={contact.facebook_page_url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Facebook</a>}
        </nav>
      </div>
    </footer>
  );
}
