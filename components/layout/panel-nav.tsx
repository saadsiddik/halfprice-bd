"use client";

import { useTranslations } from "next-intl";
import {
  Activity, BarChart3, Bell, BellRing, CreditCard, Flag, Heart, Inbox, LayoutDashboard, ListChecks,
  MapPin, Megaphone, MessageCircle, Package, PenLine, PlusCircle, ScrollText, Search, Settings,
  ShieldCheck, ShoppingBag, Star, Table, Tags, UserCheck, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { PanelItem } from "@/config/panels";
import { useStoredValue } from "@/hooks/use-stored-value";
import { ACCENTS } from "@/components/ui/icon-tile";

const MODES = ["selling", "buying"] as const;

const ICONS: Record<string, LucideIcon> = {
  Activity, BarChart3, Bell, BellRing, CreditCard, Flag, Heart, Inbox, LayoutDashboard, ListChecks,
  MapPin, Megaphone, MessageCircle, Package, PenLine, PlusCircle, ScrollText, Search, Settings,
  ShieldCheck, ShoppingBag, Star, Table, Tags, UserCheck, Users, Wallet,
};

type Props =
  | { variant: "user"; selling: PanelItem[]; buying: PanelItem[]; shared: PanelItem[] }
  | { variant: "staff"; items: PanelItem[] };

/** Sidebar on desktop, horizontal tab strip on mobile. User panel has the Buying/Selling toggle. */
export function PanelNav(props: Props) {
  const t = useTranslations("panel");
  const pathname = usePathname();
  const [mode, setMode] = useStoredValue("panel-mode", "selling", MODES);

  const items =
    props.variant === "user"
      ? [...(mode === "selling" ? props.selling : props.buying), ...props.shared]
      : props.items;

  const base = items[0]?.href;
  const isActive = (href: string) => (href === base ? pathname === href : pathname === href || pathname.startsWith(href + "/"));

  return (
    <div className="space-y-3">
      {props.variant === "user" && (
        <div className="grid grid-cols-2 gap-1 rounded-full border border-border bg-surface p-1 shadow-[var(--shadow-soft)]" role="tablist">
          {(["buying", "selling"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-full py-2.5 font-display text-sm font-bold transition",
                mode === m ? (m === "selling" ? "bg-brand text-white" : "bg-sky text-white") : "text-muted hover:text-foreground",
              )}
            >
              {t(m)}
            </button>
          ))}
        </div>
      )}
      <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-col md:overflow-visible md:px-0">
        {items.map((item, idx) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium whitespace-nowrap transition",
                active ? "bg-surface text-foreground shadow-[var(--shadow-soft)] ring-1 ring-border" : "text-muted hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              <Icon className="size-4" style={{ color: ACCENTS[idx % ACCENTS.length] }} />
              {t(item.key as never)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
