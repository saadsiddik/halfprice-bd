import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/config/site";

export function Logo({ locale }: { locale: string }) {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label={siteConfig.name}>
      <span className="grid size-9 place-items-center rounded-xl bg-tier-50 font-display text-sm font-black text-[#0B0B14] shadow-[0_3px_0_#7fa81f] transition-transform duration-300 group-hover:-rotate-6">
        ½
      </span>
      <span className="whitespace-nowrap font-display text-base font-extrabold tracking-tight sm:text-lg">
        {locale === "bn" ? siteConfig.nameBn : siteConfig.name}
      </span>
    </Link>
  );
}
