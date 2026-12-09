"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Clock, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { cn } from "@/lib/utils";

const RECENT_KEY = "hp:recent-searches";
type Suggest = { deals: { slug: string; title: string; percent: number; color: string }[]; categories: { slug: string; name: string; nameBn: string; icon: string | null }[] };

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  try {
    const list = [q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {}
}

/** Stores the current search in "recent searches" (rendered on /search). */
export function RememberSearch({ q }: { q: string }) {
  useEffect(() => saveRecent(q), [q]);
  return null;
}

/** Header search with typeahead (deals + categories) and recent searches. Works as a plain form without JS. */
export function SearchSuggest({ action, placeholder, locale, initial = "" }: { action: string; placeholder: string; locale: string; initial?: string }) {
  const t = useTranslations("browse");
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Suggest | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctl = new AbortController();
    const id = setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setData(d))
        .catch(() => {});
    }, 180);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const typed = q.trim().length >= 2;
  const options: { key: string; href: string; node: React.ReactNode }[] = typed && data
    ? [
        ...data.deals.map((d) => ({
          key: `d-${d.slug}`, href: `/listing/${d.slug}`,
          node: <><Search className="size-4 shrink-0 text-muted" /><span className="truncate">{d.title}</span><span className="ml-auto shrink-0 rounded-full px-2 py-0.5 font-display text-xs font-extrabold text-white" style={{ background: d.color }}>{d.percent}%</span></>,
        })),
        ...data.categories.map((c) => ({
          key: `c-${c.slug}`, href: `/category/${c.slug}`,
          node: <><CategoryIcon name={c.icon} className="size-4 shrink-0 text-brand" /><span className="truncate">{locale === "bn" ? c.nameBn : c.name}</span><span className="ml-auto text-xs text-muted">{t("category")}</span></>,
        })),
      ]
    : !typed
      ? recent.map((r) => ({ key: `r-${r}`, href: `/search?q=${encodeURIComponent(r)}`, node: <><Clock className="size-4 shrink-0 text-muted" /><span className="truncate">{r}</span></> }))
      : [];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    if (active >= 0 && options[active]) return router.push(options[active].href);
    const term = q.trim();
    if (term) saveRecent(term);
    router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
  }

  return (
    <div ref={box} className="relative">
      <form action={action} role="search" onSubmit={submit}>
        <label className="flex h-11 items-center gap-2 rounded-full border border-border-strong bg-background px-4 transition focus-within:border-foreground focus-within:bg-surface focus-within:ring-4 focus-within:ring-brand/15">
          <Search className="size-4 shrink-0 text-brand" strokeWidth={2.5} />
          <input
            name="q" type="search" value={q} placeholder={placeholder} autoComplete="off" maxLength={100}
            role="combobox" aria-expanded={open && options.length > 0} aria-controls={listId} aria-autocomplete="list"
            data-testid="search-input"
            onFocus={() => { setRecent(readRecent()); setOpen(true); }}
            onChange={(e) => { setQ(e.target.value); setActive(-1); setOpen(true); if (e.target.value.trim().length < 2) setData(null); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
              else if (e.key === "Escape") setOpen(false);
            }}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {q && <button type="button" aria-label={t("clear")} onClick={() => { setQ(""); setData(null); }} className="text-muted hover:text-foreground"><X className="size-4" /></button>}
        </label>
      </form>
      {open && options.length > 0 && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-border bg-surface py-2 shadow-[var(--shadow-lift)]">
          {!typed && <p className="px-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted">{t("recent")}</p>}
          <ul id={listId} role="listbox" data-testid="suggestions">
            {options.map((o, i) => (
              <li key={o.key} role="option" aria-selected={i === active}>
                <button type="button" onClick={() => { setOpen(false); if (typed) saveRecent(q.trim()); router.push(o.href); }}
                  className={cn("flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-foreground/5", i === active && "bg-foreground/5")}>
                  {o.node}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
