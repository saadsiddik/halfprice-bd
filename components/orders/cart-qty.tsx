"use client";

import { useTransition } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { setCartQtyAction } from "@/app/actions/cart";

export function CartQty({ listingId, qty, max }: { listingId: string; qty: number; max: number }) {
  const t = useTranslations("cart");
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (n: number) => start(async () => { await setCartQtyAction(listingId, n); router.refresh(); });
  return (
    <div className="flex items-center gap-2" aria-busy={pending}>
      <div className="inline-flex items-center rounded-full border border-border-strong">
        <button type="button" aria-label="−" disabled={pending || qty <= 1} onClick={() => set(qty - 1)} className="grid size-8 place-items-center disabled:opacity-40"><Minus className="size-3.5" /></button>
        <span className="w-7 text-center text-sm font-bold tabular-nums">{qty}</span>
        <button type="button" aria-label="+" disabled={pending || qty >= max} onClick={() => set(qty + 1)} className="grid size-8 place-items-center disabled:opacity-40"><Plus className="size-3.5" /></button>
      </div>
      <button type="button" onClick={() => set(0)} disabled={pending} className="grid size-8 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger" aria-label={t("remove")} data-testid="cart-remove">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}
