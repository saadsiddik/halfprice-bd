import { Check } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";
import { cn } from "@/lib/utils";

/** Card for one profile step: coloured icon, title, "+10%" or "Done" chip. */
export function SectionCard({
  id, icon, color, title, description, chip, done, children, className,
}: {
  id: string; icon: React.ReactNode; color: string; title: string; description?: string;
  chip?: string; done?: boolean; children: React.ReactNode; className?: string;
}) {
  return (
    <section id={id} className={cn("card scroll-mt-28 p-5 sm:p-6", className)}>
      <header className="mb-5 flex items-start gap-4">
        <IconTile color={color} className="size-11 rounded-[14px] [&_svg]:size-5">{icon}</IconTile>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {chip && (
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", done ? "bg-leaf/10 text-leaf" : "bg-sun/25 text-foreground")}>
            {done ? <Check className="inline size-3.5" strokeWidth={3} /> : null} {chip}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}
