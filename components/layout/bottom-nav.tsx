"use client";

import { useTranslations } from "next-intl";
import { Home, LayoutGrid, MessageCircle, Plus, User } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Mobile bottom nav: Home · Categories · Post Deal (raised) · Chat · Account */
export function BottomNav({ unread = 0 }: { unread?: number }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const items = [
    { href: "/", label: t("home"), icon: Home, color: "var(--brand)" },
    { href: "/categories", label: t("categories"), icon: LayoutGrid, color: "var(--sky)" },
    null,
    { href: "/dashboard/messages", label: t("chat"), icon: MessageCircle, color: "var(--leaf)" },
    { href: "/dashboard", label: t("account"), icon: User, color: "var(--grape)" },
  ];
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Primary">
      <div className="grid grid-cols-5 items-end px-1 pb-1.5 pt-1">
        {items.map((item) =>
          item === null ? (
            <Link key="post" href="/dashboard/listings/new" className="-mt-6 flex flex-col items-center gap-1 text-[11px] font-bold">
              <span className="grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-[0_4px_0_var(--brand-dark)] ring-4 ring-surface transition active:translate-y-1 active:shadow-none">
                <Plus className="size-7" strokeWidth={2.75} />
              </span>
              {t("postDeal")}
            </Link>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              className={cn("flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold text-muted transition", isActive(item.href) && "text-foreground")}
            >
              <span
                className={cn("relative grid h-7 w-12 place-items-center rounded-full transition", isActive(item.href) && "bg-[color-mix(in_oklab,var(--c),white_85%)]")}
                style={{ ["--c" as string]: item.color }}
              >
                <item.icon className="size-5" style={isActive(item.href) ? { color: item.color } : undefined} strokeWidth={isActive(item.href) ? 2.5 : 2} />
                {item.href === "/dashboard/messages" && unread > 0 && (
                  <span className="absolute -top-1 right-1.5 grid min-w-[17px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold leading-[17px] text-white ring-2 ring-surface" data-testid="chat-unread">{unread > 9 ? "9+" : unread}</span>
                )}
              </span>
              {item.label}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}
