import { getLocale, getTranslations } from "next-intl/server";
import { Check, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { ScoreStep } from "@/lib/score";
import { formatNumber } from "@/lib/utils";

/** Done steps ticked; missing steps are buttons that open the exact form. */
export async function ScoreChecklist({ steps }: { steps: ScoreStep[] }) {
  const locale = await getLocale();
  const t = await getTranslations("profile");
  return (
    <ul className="space-y-2">
      {steps.map((s) => {
        const label = locale === "bn" ? s.labelBn ?? s.label : s.label;
        return s.done ? (
          <li key={s.key} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-leaf text-white"><Check className="size-4" strokeWidth={3} /></span>
            <span className="flex-1 text-muted line-through decoration-muted/40">{label}</span>
            <span className="text-xs font-semibold text-leaf">{t("done")}</span>
          </li>
        ) : (
          <li key={s.key}>
            <Link href={s.href} className="group flex items-center gap-3 rounded-2xl border border-dashed border-border-strong px-3 py-2.5 text-sm transition hover:border-brand hover:bg-brand/5">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-border-strong font-display text-[10px] font-bold text-muted group-hover:border-brand group-hover:text-brand">
                +{formatNumber(s.percent, locale)}
              </span>
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
