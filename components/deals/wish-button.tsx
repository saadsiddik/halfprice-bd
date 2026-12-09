"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toggleWishlistAction } from "@/app/actions/deals";
import { cn } from "@/lib/utils";

/** Heart toggle with optimistic UI. Guests are sent to login and brought back. */
export function WishButton({ listingId, initial, className, size = "sm" }: {
  listingId: string; initial: boolean; className?: string; size?: "sm" | "lg";
}) {
  const t = useTranslations("browse");
  const router = useRouter(); // plain Next router: the path below already carries the locale prefix
  const [wished, setWished] = useState(initial);
  const [shown, setShown] = useOptimistic(wished);
  const [, start] = useTransition();
  const [pop, setPop] = useState(false);

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    start(async () => {
      setShown(!wished);
      if (!wished) setPop(true);
      const res = await toggleWishlistAction(listingId);
      if (res.ok) setWished(res.wished);
      else if (res.reason === "login") {
        const here = location.pathname + location.search;
        router.push(`${here.startsWith("/bn") ? "/bn" : ""}/login?callbackUrl=${encodeURIComponent(here)}`);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      onAnimationEnd={() => setPop(false)}
      aria-pressed={shown}
      aria-label={shown ? t("unsave") : t("save")}
      data-testid="wish"
      className={cn(
        "grid place-items-center rounded-full border border-border bg-surface/95 text-foreground shadow-sm transition hover:scale-110 active:scale-95",
        size === "lg" ? "size-12" : "size-9",
        className,
      )}
    >
      <Heart
        className={cn(size === "lg" ? "size-5" : "size-4", shown && "fill-berry text-berry", pop && "animate-[heart-pop_.4s_var(--ease-spring)]")}
        strokeWidth={2.4}
      />
    </button>
  );
}
