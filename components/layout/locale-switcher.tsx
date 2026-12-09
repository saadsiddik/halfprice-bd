"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { rememberLocaleAction } from "@/app/actions/profile";

export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, start] = useTransition();
  const next = locale === "bn" ? "en" : "bn";

  return (
    <button
      type="button"
      onClick={() => {
        const qs = searchParams.toString();
        rememberLocaleAction(next).catch(() => {});
        start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: next }));
      }}
      className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold hover:bg-foreground/5", pending && "opacity-60", className)}
      lang={next}
      aria-label={t("language")}
    >
      <Languages className="size-4 text-sky" />
      {/* system font: avoids downloading a Bangla web font on English pages just for this word */}
      <span className="hidden [font-family:system-ui,sans-serif] min-[420px]:inline">{t("language")}</span>
    </button>
  );
}
