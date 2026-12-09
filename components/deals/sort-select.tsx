"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { SORTS } from "@/lib/deal-query";

export function SortSelect({ value }: { value: string }) {
  const t = useTranslations("browse");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted sm:inline">{t("sortBy")}</span>
      <select
        value={value}
        data-testid="sort"
        onChange={(e) => {
          const p = new URLSearchParams(sp);
          if (e.target.value === "recommended") p.delete("sort");
          else p.set("sort", e.target.value);
          router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
        }}
        className="h-10 rounded-full border border-border-strong bg-surface px-3 pr-8 font-semibold outline-none focus:border-foreground"
      >
        {SORTS.map((s) => <option key={s} value={s}>{t(`sort_${s}`)}</option>)}
      </select>
    </label>
  );
}
