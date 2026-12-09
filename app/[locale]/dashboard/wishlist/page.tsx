import { getLocale, getTranslations } from "next-intl/server";
import { Heart } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { DealCard } from "@/components/deals/deal-card";
import { buttonVariants } from "@/components/ui/button";
import { cardsFor } from "@/lib/data/deals";
import { formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("wishlist") };
}

export default async function WishlistPage() {
  const user = await requireUser("/dashboard/wishlist");
  const locale = await getLocale();
  const t = await getTranslations("wishlist");
  const tp = await getTranslations("panel");
  const rows = await prisma.wishlist.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { listingId: true, listing: { select: { status: true } } } });
  const live = await cardsFor(rows.filter((r) => r.listing.status === "LIVE").map((r) => r.listingId));
  const gone = rows.length - live.length;

  return (
    <div className="space-y-6">
      <PanelHeading title={tp("wishlist")} subtitle={t("subtitle")} />
      {gone > 0 && <p className="rounded-2xl bg-foreground/5 p-4 text-sm text-muted">{t("gone", { n: gone, shown: formatNumber(gone, locale) })}</p>}
      {live.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3" data-testid="wishlist-grid">
          {live.map((d) => <DealCard key={d.id} deal={d} locale={locale} wished />)}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center" data-testid="wishlist-empty">
          <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--berry)" }}><Heart className="size-8" /></span>
          <h2 className="font-display text-xl font-extrabold">{t("emptyTitle")}</h2>
          <p className="max-w-sm text-sm text-muted">{t("emptyText")}</p>
          <Link href="/search" className={buttonVariants({ size: "sm" })}>{t("browse")}</Link>
        </div>
      )}
    </div>
  );
}
