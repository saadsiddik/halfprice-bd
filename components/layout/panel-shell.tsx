import type { ReactNode } from "react";

/** One layout for all three panels: sidebar on desktop, tabs on mobile. */
export function PanelShell({ title, nav, children }: { title: string; nav: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 md:grid-cols-[260px_minmax(0,1fr)] md:py-10">
      <aside className="min-w-0 md:sticky md:top-24 md:self-start">
        <p className="mb-3 hidden px-1 font-display text-xs font-bold tracking-[0.2em] text-muted uppercase md:block">{title}</p>
        {nav}
      </aside>
      <section className="min-w-0">{children}</section>
    </div>
  );
}

export function PanelHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
