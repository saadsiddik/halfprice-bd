import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AlertTriangle, ShoppingCart, Store } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { buttonVariants } from "@/components/ui/button";
import { TierTag } from "@/components/ui/tier-tag";
import { CartQty } from "@/components/orders/cart-qty";
import { formatPrice } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "cart" });
  return { title: t("title"), robots: { index: false } };
}

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser("/cart");
  const t = await getTranslations("cart");
  const items = await prisma.cartItem.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: { listing: { select: { id: true, slug: true, title: true, offerPrice: true, stock: true, status: true, sellerId: true, images: { orderBy: { order: "asc" }, take: 1 }, approvedTier: true, seller: { select: { name: true, status: true } } } } },
  });
  const ok = (i: (typeof items)[number]) => i.listing.status === "LIVE" && i.listing.seller.status === "ACTIVE" && i.listing.stock >= i.qty && i.listing.sellerId !== user.id;
  const groups = new Map<string, typeof items>();
  for (const i of items) groups.set(i.listing.sellerId, [...(groups.get(i.listing.sellerId) ?? []), i]);
  const subtotal = items.filter(ok).reduce((s, i) => s + i.listing.offerPrice * i.qty, 0);
  const blocked = items.some((i) => !ok(i));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{t("title")}</h1>
      {!items.length ? (
        <div className="card mt-6 flex flex-col items-center gap-3 px-6 py-14 text-center" data-testid="cart-empty">
          <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--leaf)" }}><ShoppingCart className="size-8" /></span>
          <h2 className="font-display text-xl font-extrabold">{t("emptyTitle")}</h2>
          <p className="max-w-sm text-sm text-muted">{t("emptyText")}</p>
          <Link href="/search" className={buttonVariants({ size: "sm" })}>{t("browse")}</Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <p className="text-sm text-muted">{t("splitNote", { n: groups.size })}</p>
            {[...groups.values()].map((g) => (
              <section key={g[0].listing.sellerId} className="card overflow-hidden p-0" data-testid="cart-group">
                <header className="flex items-center gap-2 border-b border-border bg-foreground/[0.02] px-5 py-3 text-sm font-semibold">
                  <Store className="size-4 text-sky" /> {g[0].listing.seller.name}
                </header>
                <ul className="divide-y divide-border">
                  {g.map((i) => (
                    <li key={i.listingId} className="flex gap-4 p-4" data-testid="cart-item">
                      <Link href={`/listing/${i.listing.slug}`} tabIndex={-1} aria-hidden="true" className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-background">
                        {i.listing.images[0] && <Image src={`/api/files/${i.listing.images[0].url}`} alt="" fill sizes="80px" className="object-cover" unoptimized />}
                      </Link>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Link href={`/listing/${i.listing.slug}`} className="line-clamp-2 font-semibold hover:underline">{i.listing.title}</Link>
                        <div className="flex flex-wrap items-center gap-2">
                          {i.listing.approvedTier && <TierTag percent={i.listing.approvedTier.percent} color={i.listing.approvedTier.color} locale={locale} size="sm" verified />}
                          <span className="font-display text-lg font-extrabold">{formatPrice(i.listing.offerPrice, locale)}</span>
                        </div>
                        {!ok(i) && <p className="flex items-center gap-1 text-xs font-semibold text-danger"><AlertTriangle className="size-3.5" /> {i.listing.status !== "LIVE" ? t("noLongerAvailable") : t("onlyLeft", { n: i.listing.stock })}</p>}
                      </div>
                      <CartQty listingId={i.listingId} qty={i.qty} max={Math.max(1, Math.min(10, i.listing.stock))} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-24">
            <div className="flex justify-between text-sm"><span className="text-muted">{t("subtotal")}</span><span className="font-semibold" data-testid="cart-subtotal">{formatPrice(subtotal, locale)}</span></div>
            <p className="text-xs text-muted">{t("deliveryLater")}</p>
            {blocked && <p className="rounded-xl bg-danger/10 p-3 text-xs font-medium text-danger">{t("fixFirst")}</p>}
            {blocked
              ? <span className={buttonVariants({ size: "lg", className: "pointer-events-none w-full opacity-50" })}>{t("checkout")}</span>
              : <Link href="/checkout" className={buttonVariants({ size: "lg", className: "w-full" })} data-testid="go-checkout">{t("checkout")}</Link>}
          </aside>
        </div>
      )}
    </div>
  );
}
