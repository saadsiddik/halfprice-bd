"use client";

import { useState } from "react";
import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Buy Now. Guests go to login and come straight back to this deal.
 * Checkout (Cash on Delivery / advance) arrives in Phase 5 — until then a note explains it.
 */
export function BuyNow({ loggedIn, loginHref, soldOut }: { loggedIn: boolean; loginHref: string; soldOut: boolean }) {
  const t = useTranslations("listing");
  const [note, setNote] = useState(false);
  if (soldOut) return <Button size="lg" disabled className="w-full">{t("soldOut")}</Button>;
  return (
    <div className="space-y-3">
      {loggedIn ? (
        <Button size="lg" className="w-full text-base" onClick={() => setNote(true)} data-testid="buy-now">
          <ShoppingBag /> {t("buyNow")}
        </Button>
      ) : (
        <a href={loginHref} className={buttonVariants({ size: "lg", className: "w-full text-base" })} data-testid="buy-now">
          <ShoppingBag /> {t("buyNow")}
        </a>
      )}
      {note && <p className="rounded-2xl bg-sun/20 p-4 text-sm" role="status" data-testid="ordering-soon">{t("orderingSoon")}</p>}
    </div>
  );
}
