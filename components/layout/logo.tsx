import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/config/site";

export function Logo({ locale }: { locale: string }) {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label={siteConfig.name}>
      <span className="relative grid size-9 place-items-center rounded-xl bg-brand font-display text-lg font-extrabold text-white shadow-[2px_2px_0_var(--foreground)] transition-transform duration-300 group-hover:-rotate-6">
        ½
        <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-surface bg-sun" />
      </span>
      <span className="whitespace-nowrap font-display text-lg font-extrabold tracking-tight">
        {locale === "bn" ? siteConfig.nameBn : siteConfig.name}
      </span>
    </Link>
  );
}
