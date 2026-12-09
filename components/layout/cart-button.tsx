import { ShoppingCart } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/utils";

/** Cart icon with item count. `data-cart-target` is where "add to cart" thumbnails fly to. */
export async function CartButton({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const t = await getTranslations("cart");
  const n = (await prisma.cartItem.aggregate({ where: { userId: user.id }, _sum: { qty: true } }))._sum.qty ?? 0;
  return (
    <Link href="/cart" data-cart-target data-testid="cart-button" aria-label={t("title")}
      className="relative grid size-10 place-items-center rounded-full text-foreground transition hover:bg-foreground/5">
      <ShoppingCart className="size-5" />
      {n > 0 && (
        <span className="absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-leaf px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-surface" data-testid="cart-count">
          {n > 9 ? "9+" : formatNumber(n, locale)}
        </span>
      )}
    </Link>
  );
}
