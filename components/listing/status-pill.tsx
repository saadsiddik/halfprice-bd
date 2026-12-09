import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const STYLE: Record<string, string> = {
  DRAFT: "bg-foreground/8 text-foreground",
  PENDING: "bg-sun/30 text-foreground",
  CHANGES_REQUESTED: "bg-tangerine/15 text-tangerine",
  REJECTED: "bg-danger/10 text-danger",
  LIVE: "bg-leaf/12 text-leaf",
  PAUSED: "bg-foreground/8 text-muted",
  SOLD_OUT: "bg-sky/12 text-sky",
  EXPIRED: "bg-foreground/8 text-muted",
  REMOVED: "bg-danger/10 text-danger",
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const t = useTranslations("listing");
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", STYLE[status], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(`status_${status}`)}
    </span>
  );
}
