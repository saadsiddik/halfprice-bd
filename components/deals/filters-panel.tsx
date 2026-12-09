"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { DIVISIONS } from "@/config/locations";
import { CONDITIONS } from "@/lib/deal-query";
import { Button } from "@/components/ui/button";
import { cn, formatNumber } from "@/lib/utils";

export type FilterCategory = { slug: string; name: string; nameBn: string; children: { slug: string; name: string; nameBn: string }[] };
export type FilterAttribute = { id: string; name: string; nameBn: string | null; type: string; options: string[] | null };

type Props = {
  locale: string;
  tiers: { percent: number; color: string }[];
  categories: FilterCategory[];
  attributes: FilterAttribute[];
  fixedTier?: number;
  /** on /category/[slug]: the page's category (its subcategories become chips) */
  fixedCategory?: FilterCategory;
  total: number;
};

const ATTR_KEY = /^(a|n)_/;

/** Sidebar on desktop, bottom sheet on mobile. Every change updates the URL (shareable, back-button friendly). */
export function FiltersPanel(props: Props) {
  const t = useTranslations("browse");
  const [open, setOpen] = useState(false);
  const sp = useSearchParams();
  const active = [...sp.keys()].filter((k) => k !== "sort" && k !== "q").length;

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <aside className="hidden lg:block" aria-label={t("filters")}>
        <div className="card sticky top-24 p-5"><Panel {...props} /></div>
      </aside>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-border-strong bg-surface px-4 text-sm font-semibold lg:hidden"
        data-testid="open-filters"
      >
        <SlidersHorizontal className="size-4 text-brand" /> {t("filters")}
        {active > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[11px] text-white">{active}</span>}
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label={t("filters")}>
          <button type="button" aria-label={t("close")} className="absolute inset-0 bg-foreground/30 animate-[fade-in_.2s_ease]" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-28 animate-[sheet-up_.3s_var(--ease-spring)]" data-testid="filter-sheet">
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-border-strong" />
            <button type="button" onClick={() => setOpen(false)} aria-label={t("close")} className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-foreground/5"><X className="size-4" /></button>
            <Panel {...props} />
            <div className="fixed inset-x-0 bottom-0 border-t border-border bg-surface p-4">
              <Button className="w-full" onClick={() => setOpen(false)} data-testid="show-results">{t("showResults", { n: formatNumber(props.total, props.locale) })}</Button>
            </div>
          </div>
        </div>,
        document.body, // portal: escapes the page's stacking context so the bottom nav can't cover the sheet
      )}
    </>
  );
}

function Panel({ locale, tiers, categories, attributes, fixedTier, fixedCategory }: Props) {
  const t = useTranslations("browse");
  const tl = useTranslations("listing");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const bn = locale === "bn";
  const label = (x: { name: string; nameBn?: string | null }) => (bn && x.nameBn ? x.nameBn : x.name);

  function go(updates: Record<string, string | undefined>, clearAttrs = false) {
    const p = new URLSearchParams(sp);
    if (clearAttrs) for (const k of [...p.keys()]) if (ATTR_KEY.test(k)) p.delete(k);
    for (const [k, v] of Object.entries(updates)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  }
  function clearAll() {
    const p = new URLSearchParams();
    for (const k of ["q", "sort"]) if (sp.get(k)) p.set(k, sp.get(k)!);
    router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  }

  const division = sp.get("division") ?? "";
  const districts = DIVISIONS.find((d) => d.en === division)?.districts ?? [];
  const cat = sp.get("category") ?? "";

  return (
    <div className="space-y-6 text-sm" data-testid="filters">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold">{t("filters")}</h2>
        <button type="button" onClick={clearAll} className="text-xs font-semibold text-brand hover:underline" data-testid="clear-filters">{t("clearAll")}</button>
      </div>

      {!fixedTier && (
        <Group title={t("discount")}>
          <div className="flex flex-wrap gap-2">
            {tiers.map((tier) => {
              const on = sp.get("tier") === String(tier.percent);
              return (
                <button
                  key={tier.percent}
                  type="button"
                  aria-pressed={on}
                  data-testid={`f-tier-${tier.percent}`}
                  onClick={() => go({ tier: on ? undefined : String(tier.percent) })}
                  style={{ ["--t" as string]: tier.color }}
                  className={cn(
                    "rounded-full border-2 px-3 py-1.5 font-display font-extrabold transition",
                    on ? "border-[var(--t)] bg-[var(--t)] text-white" : "border-[color-mix(in_oklab,var(--t),white_55%)] text-[var(--t)] hover:bg-[color-mix(in_oklab,var(--t),white_88%)]",
                  )}
                >
                  {formatNumber(tier.percent, locale)}%
                </button>
              );
            })}
          </div>
        </Group>
      )}

      {fixedCategory ? (
        fixedCategory.children.length > 0 && (
          <Group title={t("subcategory")}>
            <div className="flex flex-wrap gap-2">
              {fixedCategory.children.map((c) => {
                const on = cat === c.slug;
                return (
                  <button key={c.slug} type="button" aria-pressed={on} onClick={() => go({ category: on ? undefined : c.slug }, true)}
                    className={cn("rounded-full border px-3 py-1.5 font-medium transition", on ? "border-foreground bg-foreground text-white" : "border-border-strong hover:border-foreground")}>
                    {label(c)}
                  </button>
                );
              })}
            </div>
          </Group>
        )
      ) : (
        <Group title={t("category")}>
          <select className="filter-select" value={cat} onChange={(e) => go({ category: e.target.value || undefined }, true)} aria-label={t("category")} data-testid="f-category">
            <option value="">{t("allCategories")}</option>
            {categories.map((c) => (
              <optgroup key={c.slug} label={label(c)}>
                <option value={c.slug}>{t("allIn", { name: label(c) })}</option>
                {c.children.map((s) => <option key={s.slug} value={s.slug}>{label(s)}</option>)}
              </optgroup>
            ))}
          </select>
        </Group>
      )}

      <Group title={t("price")}>
        <PriceRange key={`${sp.get("min")}-${sp.get("max")}`} min={sp.get("min") ?? ""} max={sp.get("max") ?? ""} onApply={(min, max) => go({ min, max })} />
      </Group>

      <Group title={tl("condition")}>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => {
            const on = sp.get("condition") === c;
            return (
              <button key={c} type="button" aria-pressed={on} data-testid={`f-cond-${c}`} onClick={() => go({ condition: on ? undefined : c })}
                className={cn("rounded-full border px-3 py-1.5 font-medium transition", on ? "border-foreground bg-foreground text-white" : "border-border-strong hover:border-foreground")}>
                {tl(`cond_${c}`)}
              </button>
            );
          })}
        </div>
      </Group>

      <Group title={t("location")}>
        <div className="space-y-2">
          <select className="filter-select" value={division} onChange={(e) => go({ division: e.target.value || undefined, district: undefined })} aria-label={t("location")} data-testid="f-division">
            <option value="">{t("allDivisions")}</option>
            {DIVISIONS.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
          </select>
          {districts.length > 0 && (
            <select className="filter-select" value={sp.get("district") ?? ""} onChange={(e) => go({ district: e.target.value || undefined })} aria-label={t("allDistricts")} data-testid="f-district">
              <option value="">{t("allDistricts")}</option>
              {districts.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
            </select>
          )}
        </div>
      </Group>

      {attributes.filter((a) => a.type !== "date").map((a) => (
        <Group key={a.id} title={label(a)}>
          {a.type === "select" && a.options ? (
            <div className="flex flex-wrap gap-2">
              {a.options.map((o) => {
                const on = sp.get(`a_${a.id}`) === o;
                return (
                  <button key={o} type="button" aria-pressed={on} onClick={() => go({ [`a_${a.id}`]: on ? undefined : o })} data-testid="f-attr-option"
                    className={cn("rounded-full border px-3 py-1 text-xs font-medium transition", on ? "border-foreground bg-foreground text-white" : "border-border-strong hover:border-foreground")}>
                    {o}
                  </button>
                );
              })}
            </div>
          ) : a.type === "number" ? (
            <PriceRange key={`${sp.get(`n_${a.id}_min`)}-${sp.get(`n_${a.id}_max`)}`} plain min={sp.get(`n_${a.id}_min`) ?? ""} max={sp.get(`n_${a.id}_max`) ?? ""}
              onApply={(min, max) => go({ [`n_${a.id}_min`]: min, [`n_${a.id}_max`]: max })} />
          ) : (
            <TextFilter key={sp.get(`a_${a.id}`) ?? ""} value={sp.get(`a_${a.id}`) ?? ""} onApply={(v) => go({ [`a_${a.id}`]: v })} label={label(a)} />
          )}
        </Group>
      ))}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted">{title}</legend>
      {children}
    </fieldset>
  );
}

function PriceRange({ min, max, onApply, plain }: { min: string; max: string; onApply: (min?: string, max?: string) => void; plain?: boolean }) {
  const t = useTranslations("browse");
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);
  const clean = (v: string) => (v.replace(/\D/g, "") || undefined);
  const apply = () => (clean(lo) !== (min || undefined) || clean(hi) !== (max || undefined)) && onApply(clean(lo), clean(hi));
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); apply(); }}>
      <input className="filter-select min-w-0" inputMode="numeric" placeholder={plain ? t("min") : `৳ ${t("min")}`} aria-label={t("min")} value={lo} onChange={(e) => setLo(e.target.value)} onBlur={apply} data-testid={plain ? undefined : "f-min"} />
      <span className="text-muted">–</span>
      <input className="filter-select min-w-0" inputMode="numeric" placeholder={plain ? t("max") : `৳ ${t("max")}`} aria-label={t("max")} value={hi} onChange={(e) => setHi(e.target.value)} onBlur={apply} data-testid={plain ? undefined : "f-max"} />
      <button type="submit" className="sr-only">{t("apply")}</button>
    </form>
  );
}

function TextFilter({ value, onApply, label }: { value: string; onApply: (v?: string) => void; label?: string }) {
  const t = useTranslations("browse");
  const [v, setV] = useState(value);
  const apply = () => v.trim() !== value && onApply(v.trim() || undefined);
  return (
    <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
      <input className="filter-select" placeholder={t("any")} aria-label={label} value={v} onChange={(e) => setV(e.target.value)} onBlur={apply} maxLength={80} />
    </form>
  );
}
