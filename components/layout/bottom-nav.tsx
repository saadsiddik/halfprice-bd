"use client";

import { useTranslations } from "next-intl";
import { Home, LayoutGrid, MessageCircle, Plus, User } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Mobile bottom nav: Home · Categories · Post Deal (raised) · Chat · Account */
export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const items = [
    { href: "/", label: t("home"), icon: Home },
    { href: "/categories", label: t("categories"), icon: LayoutGrid },
    null,
    { href: "/dashboard/messages", label: t("chat"), icon: MessageCircle },
    { href: "/dashboard", label: t("account"), icon: User },
  ];
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  return (
    <nav className="fixed inset-x-3 bottom-3 z-50 md:hidden" aria-label="Primary">
      <div className="glass grid grid-cols-5 items-end rounded-[28px]! bg-background/85! px-1 pb-2 pt-1.5 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.6)]">
        {items.map((item) =>
          item === null ? (
            <Link
              key="post"
              href="/dashboard/listings/new"
              className="-mt-7 flex flex-col items-center gap-1 text-[11px] font-semibold"
            >
              <span className="grid size-14 place-items-center rounded-2xl bg-tier-50 text-[#0B0B14] shadow-[0_4px_0_#7fa81f,0_12px_30px_-6px_#C6FF3D] transition active:translate-y-1 active:shadow-[0_0_0_#7fa81f]">
                <Plus className="size-7" strokeWidth={2.75} />
              </span>
              {t("postDeal")}
            </Link>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-medium text-muted transition",
                isActive(item.href) && "text-foreground",
              )}
            >
              <item.icon className={cn("size-5", isActive(item.href) && "text-tier-50 light:text-foreground")} />
              {item.label}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}
