import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { allowedMethods, deliveryCharge, MAX_QTY } from "@/lib/orders";
import { paymentOptions, manualNumbers } from "@/lib/payments";
import { buttonVariants } from "@/components/ui/button";
import { CheckoutForm, type CheckoutGroup } from "@/components/orders/checkout-form";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ listing?: string; qty?: string }> };

export async function generateMetadata({ params }: Props) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "checkout" });
  return { title: t("title"), robots: { index: false } };
}

export default async function CheckoutPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const user = await requireUser(sp.listing ? `/checkout?listing=${sp.listing}&qty=${sp.qty ?? 1}` : "/checkout");
  const t = await getTranslations("checkout");

  const buyNow = typeof sp.listing === "string" && /^[a-z0-9]{10,40}$/.test(sp.listing);
  const lines = buyNow
    ? [{ listingId: sp.listing!, qty: Math.max(1, Math.min(MAX_QTY, Math.floor(Number(sp.qty) || 1))) }]
    : await prisma.cartItem.findMany({ where: { userId: user.id }, select: { listingId: true, qty: true } });
  const listings = await prisma.listing.findMany({
    where: { id: { in: lines.map((l) => l.listingId) }, status: "LIVE", seller: { status: "ACTIVE" }, sellerId: { not: user.id } },
    include: { approvedTier: true, images: { orderBy: { order: "asc" }, take: 1 }, seller: { select: { id: true, name: true } } },
  });
  const usable = lines.flatMap((ln) => {
    const l = listings.find((x) => x.id === ln.listingId);
    return l && l.stock >= ln.qty && l.approvedTier ? [{ ln, l }] : [];
  });

  if (!usable.length || usable.length !== lines.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-black">{t("cantCheckout")}</h1>
        <p className="mt-2 text-muted">{t("cantCheckoutText")}</p>
        <Link href={buyNow ? "/search" : "/cart"} className={buttonVariants({ className: "mt-6" })}>{buyNow ? t("backToDeals") : t("backToCart")}</Link>
      </div>
    );
  }

  const bySeller = new Map<string, typeof usable>();
  for (const u of usable) bySeller.set(u.l.sellerId, [...(bySeller.get(u.l.sellerId) ?? []), u]);
  const groups: CheckoutGroup[] = [...bySeller.values()].map((g) => ({
    seller: g[0].l.seller.name ?? "",
    items: g.map(({ ln, l }) => ({ id: l.id, title: l.title, price: l.offerPrice, qty: ln.qty, tier: l.approvedTier!.percent, color: l.approvedTier!.color, cover: l.images[0]?.url ?? null })),
    insideDhaka: deliveryCharge("Dhaka", g.map((x) => x.l)),
    outsideDhaka: deliveryCharge("", g.map((x) => x.l)),
  }));
  const methods = allowedMethods(usable.map((u) => u.l));
  const [me, addresses] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true, phone: true, division: true, district: true, area: true } }),
    prisma.address.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } }),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{t("title")}</h1>
      <CheckoutForm
        locale={locale}
        source={buyNow ? { listingId: lines[0].listingId, qty: lines[0].qty } : "cart"}
        groups={groups}
        methods={methods}
        testGateway={paymentOptions().testGateway}
        manualNumbers={manualNumbers()}
        addresses={addresses.map((a) => ({ id: a.id, label: a.label, name: a.name, phone: a.phone, division: a.division, district: a.district, area: a.area, address: a.address }))}
        defaults={{ name: me.name ?? "", phone: me.phone ?? "", division: me.division ?? "", district: me.district ?? "", area: me.area ?? "" }}
      />
    </div>
  );
}
