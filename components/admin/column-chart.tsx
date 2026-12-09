import type { Point } from "@/lib/data/admin";

/**
 * One-series column chart, server-rendered HTML (no chart library, no JS).
 * Thin bars with 4px rounded tops on a shared baseline, 2px gaps, recessive grid,
 * hover/focus tooltip per bar, and a table view for screen readers and exact numbers.
 */
export function ColumnChart({ title, total, data, format, label, color = "var(--sky)", tableLabel, testId }: {
  title: string; total: string; data: Point[]; format: (n: number) => string; label: (t: string) => string;
  color?: string; tableLabel: string; testId?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.v));
  const nice = niceMax(max);
  const ticks = [nice, nice / 2, 0];
  const every = Math.ceil(data.length / 6); // ~6 x-axis labels
  return (
    <figure className="card space-y-4 p-5" data-testid={testId}>
      <figcaption>
        <p className="text-sm text-muted">{title}</p>
        <p className="font-display text-2xl font-black">{total}</p>
      </figcaption>
      <div className="relative h-40 pl-10" aria-hidden>
        {ticks.map((v) => (
          <div key={v} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${(v / nice) * 100}%`, transform: "translateY(50%)" }}>
            <span className="w-8 text-right text-[10px] tabular-nums text-muted">{compact(v)}</span>
            <span className={v === 0 ? "h-px flex-1 bg-border-strong" : "h-px flex-1 border-t border-dashed border-border"} />
          </div>
        ))}
        <div className="absolute inset-y-0 left-10 right-0 flex items-end gap-[2px]">
          {data.map((d) => (
            <div key={d.t} tabIndex={0} className="group relative flex h-full flex-1 items-end outline-none" aria-label={`${label(d.t)}: ${format(d.v)}`}>
              <div className="w-full rounded-t-[4px] transition-opacity group-hover:opacity-80 group-focus:opacity-80" style={{ height: `${(d.v / nice) * 100}%`, minHeight: d.v ? 2 : 0, background: color }} />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-foreground px-2 py-1 text-[11px] font-semibold text-white shadow-lg group-hover:block group-focus:block">
                {label(d.t)} · {format(d.v)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex h-4 pl-10 text-[10px] text-muted" aria-hidden>
        {data.map((d, i) => <span key={d.t} className="relative flex-1">{i % every === 0 && i + every <= data.length && <span className="absolute left-0 whitespace-nowrap">{label(d.t)}</span>}</span>)}
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer text-muted">{tableLabel}</summary>
        <table className="mt-2 w-full"><tbody>
          {data.map((d) => <tr key={d.t} className="border-t border-border"><td className="py-1">{label(d.t)}</td><td className="text-right tabular-nums">{format(d.v)}</td></tr>)}
        </tbody></table>
      </details>
    </figure>
  );
}

/** Horizontal bars for a ranked list (top categories). */
export function BarList({ rows, format, color = "var(--brand)" }: { rows: { label: string; value: number; sub?: string }[]; format: (n: number) => string; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="space-y-1">
          <div className="flex justify-between gap-2 text-sm"><span className="truncate font-medium">{r.label}</span><span className="shrink-0 tabular-nums font-semibold">{format(r.value)}</span></div>
          <div className="h-2 rounded-full bg-background"><div className="h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color }} /></div>
          {r.sub && <p className="text-[11px] text-muted">{r.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
function compact(v: number) {
  return v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(v);
}
