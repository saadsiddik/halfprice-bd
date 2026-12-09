"use client";

import { useState, useTransition } from "react";
import { MessageCircle, Minus, Pencil, Plus, ShoppingBag, ShoppingCart } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { addToCartAction } from "@/app/actions/cart";
import { startConversationAction } from "@/app/actions/chat";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The product thumbnail flies in an arc into the header cart, which bounces. Skipped for reduced motion. */
function flyToCart(from: HTMLElement, imageSrc: string | null) {
  const target = document.querySelector<HTMLElement>("[data-cart-target]");
  if (!target || !imageSrc || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const img = document.createElement("img");
  img.src = imageSrc;
  img.alt = "";
  Object.assign(img.style, { position: "fixed", left: `${a.left + a.width / 2 - 32}px`, top: `${a.top - 20}px`, width: "64px", height: "64px", borderRadius: "16px", objectFit: "cover", zIndex: "80", pointerEvents: "none", boxShadow: "0 12px 24px -12px rgba(0,0,0,.35)" });
  document.body.appendChild(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top - 20 + 32);
  const anim = img.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${Math.min(dy, 0) - 120}px) scale(.8)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.4 },
    ],
    { duration: 750, easing: "cubic-bezier(.45,.05,.4,1)" },
  );
  anim.onfinish = () => {
    img.remove();
    target.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(.9)" }, { transform: "scale(1)" }], { duration: 450, easing: "ease-out" });
  };
}

/**
 * Order box on the listing page. Guests are sent to login and come back to this deal.
 * The seller sees an edit link instead of buy buttons (can't buy your own deal).
 */
export function BuyNow({ listingId, loggedIn, own, loginHref, stock, cover }: {
  listingId: string; loggedIn: boolean; own: boolean; loginHref: string; stock: number; cover: string | null;
}) {
  const t = useTranslations("listing");
  const tc = useTranslations("cart");
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, start] = useTransition();
  const max = Math.min(10, stock);

  if (stock < 1) return <Button size="lg" disabled className="w-full">{t("soldOut")}</Button>;
  if (own) {
    return (
      <div className="space-y-2">
        <p className="rounded-2xl bg-foreground/5 p-3 text-sm text-muted">{t("yourDeal")}</p>
        <Link href={`/dashboard/listings`} className={buttonVariants({ variant: "outline", className: "w-full" })}><Pencil /> {t("manageDeal")}</Link>
      </div>
    );
  }
  if (!loggedIn) {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <a href={loginHref} className={buttonVariants({ size: "lg", className: "text-base" })} data-testid="buy-now"><ShoppingBag /> {t("buyNow")}</a>
        <a href={loginHref} className={buttonVariants({ size: "lg", variant: "outline", className: "text-base" })} data-testid="add-to-cart"><ShoppingCart /> {tc("add")}</a>
        <a href={loginHref} className={buttonVariants({ variant: "ghost", className: "sm:col-span-2" })} data-testid="chat-seller"><MessageCircle className="text-leaf" /> {t("chatSeller")}</a>
      </div>
    );
  }

  function add(e: React.MouseEvent<HTMLButtonElement>) {
    const btn = e.currentTarget;
    start(async () => {
      const r = await addToCartAction(listingId, qty);
      if (r.ok) {
        flyToCart(btn, cover ? `/api/files/${cover}` : null);
        setMsg({ text: tc("added"), ok: true });
        router.refresh();
      } else setMsg({ text: tc(`err_${r.error}`), ok: false });
    });
  }
  function chat() {
    start(async () => {
      const r = await startConversationAction(listingId);
      if (r.ok) router.push(`/dashboard/messages/${r.id}`);
      else setMsg({ text: tc(`err_${r.error === "own_listing" ? "own_listing" : "unavailable"}`), ok: false });
    });
  }

  return (
    <div className="space-y-3">
      {max > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted">{tc("qty")}</span>
          <div className="inline-flex items-center rounded-full border border-border-strong">
            <button type="button" aria-label="−" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid size-9 place-items-center"><Minus className="size-4" /></button>
            <span className="w-8 text-center font-bold tabular-nums" data-testid="qty">{qty}</span>
            <button type="button" aria-label="+" onClick={() => setQty((q) => Math.min(max, q + 1))} className="grid size-9 place-items-center"><Plus className="size-4" /></button>
          </div>
          <span className="text-xs text-muted">{tc("inStock", { n: stock })}</span>
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={`/checkout?listing=${listingId}&qty=${qty}`} className={buttonVariants({ size: "lg", className: "text-base" })} data-testid="buy-now"><ShoppingBag /> {t("buyNow")}</Link>
        <Button size="lg" variant="outline" className="text-base" onClick={add} disabled={pending} data-testid="add-to-cart"><ShoppingCart /> {tc("add")}</Button>
        <Button variant="ghost" className="sm:col-span-2" onClick={chat} disabled={pending} data-testid="chat-seller"><MessageCircle className="text-leaf" /> {t("chatSeller")}</Button>
      </div>
      {msg && <p role="status" className={cn("text-sm font-medium", msg.ok ? "text-leaf" : "text-danger")} data-testid="cart-msg">{msg.text}</p>}
    </div>
  );
}
