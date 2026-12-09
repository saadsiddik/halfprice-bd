import { Star } from "lucide-react";
import { Link } from "@/i18n/navigation";

export type ReviewRow = { id: string; rating: number; text: string | null; createdAt: Date; who: string | null; title: string; orderCode?: string };

export function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return <span className="inline-flex gap-0.5" aria-label={`${value.toFixed(1)} / 5`}>{[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`${size} ${s <= Math.round(value) ? "fill-sun text-sun" : "text-border-strong"}`} />)}</span>;
}

export function ReviewList({ rows, locale, empty }: { rows: ReviewRow[]; locale: string; empty: string }) {
  if (!rows.length) return <p className="card px-6 py-10 text-center text-sm text-muted" data-testid="reviews-empty">{empty}</p>;
  return (
    <ul className="space-y-3" data-testid="review-list">
      {rows.map((r) => (
        <li key={r.id} className="card space-y-1.5 p-4" data-testid="review-row">
          <div className="flex flex-wrap items-center gap-2"><Stars value={r.rating} /><span className="text-sm font-semibold">{r.who}</span>
            <span className="ml-auto text-xs text-muted">{r.createdAt.toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></div>
          {r.text && <p className="text-sm">{r.text}</p>}
          <p className="text-xs text-muted">{r.orderCode ? <Link href={`/order/${r.orderCode}`} className="hover:underline">{r.title}</Link> : r.title}</p>
        </li>
      ))}
    </ul>
  );
}
