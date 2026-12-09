"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { loadMoreDeals } from "@/app/actions/deals";
import { Button } from "@/components/ui/button";
import { DealCard } from "./deal-card";
import type { DealPage } from "@/lib/deal-types";

/**
 * Grid with infinite scroll (IntersectionObserver on a sentinel) and a visible
 * "Load more" button as fallback. Parent re-keys it when the query changes.
 */
export function DealGrid({ initial, queryString, wished, locale }: {
  initial: DealPage; queryString: string; wished: string[]; locale: string;
}) {
  const t = useTranslations("browse");
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [wishSet, setWishSet] = useState(() => new Set(wished));
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  function more() {
    if (!cursor || busy.current) return;
    busy.current = true;
    setFailed(false);
    start(async () => {
      try {
        const page = await loadMoreDeals(queryString, cursor);
        setItems((prev) => {
          const seen = new Set(prev.map((d) => d.id));
          return [...prev, ...page.items.filter((d) => !seen.has(d.id))];
        });
        setWishSet((prev) => new Set([...prev, ...page.wished]));
        setCursor(page.nextCursor);
      } catch {
        setFailed(true);
      } finally {
        busy.current = false;
      }
    });
  }

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || failed) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && more(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, failed]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" data-testid="deal-grid">
        {items.map((d, i) => <DealCard key={d.id} deal={d} locale={locale} wished={wishSet.has(d.id)} priority={i < 4} />)}
      </div>
      <div ref={sentinel} className="mt-8 flex min-h-12 justify-center">
        {cursor ? (
          <Button variant="outline" onClick={more} disabled={pending} data-testid="load-more">
            {pending && <Loader2 className="animate-spin" />} {failed ? t("retry") : t("loadMore")}
          </Button>
        ) : items.length > 0 ? (
          <p className="text-sm text-muted" data-testid="end-of-list">{t("end")}</p>
        ) : null}
      </div>
    </>
  );
}
