import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { AdminForm, Field, Check2 } from "@/components/admin/admin-form";
import { Input, Textarea } from "@/components/ui/input";
import { saveHomeAction, savePageAction, saveBannerAction, deleteBannerAction } from "@/app/actions/cms";
import { publicUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("cms") };
}

const PAGES = [["page_about", "about"], ["page_how", "how-discounts-are-verified"], ["page_help", "help"], ["page_terms", "terms"], ["page_privacy", "privacy"]] as const;

/** Homepage hero, featured deals, deal of the day, flash sale; banners; static pages (EN + BN). */
export default async function AdminCms({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireRole(["ADMIN"], "/admin/cms");
  const t = await getTranslations("adminCms");
  const tp = await getTranslations("panel");
  const sp = await searchParams;
  const tab = (["home", "banners", "pages"] as const).find((k) => k === sp.tab) ?? "home";
  const tabs = (
    <div className="mb-5 flex flex-wrap gap-2" role="tablist">
      {(["home", "banners", "pages"] as const).map((k) => (
        <Link key={k} href={`/admin/cms?tab=${k}`} role="tab" aria-selected={tab === k} data-testid={`mtab-${k}`}
          className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === k ? "bg-foreground text-background" : "border border-border bg-surface")}>{t(`tab_${k}`)}</Link>
      ))}
    </div>
  );

  if (tab === "home") {
    const s = await getSettings(["hero_title", "hero_subtitle", "featured_listing_ids", "deal_of_day_id", "flash_sale"]);
    const ids = [...s.featured_listing_ids, ...s.flash_sale.listingIds, s.deal_of_day_id].filter(Boolean);
    const rows = await prisma.listing.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, status: true } });
    const slugs = (list: string[]) => list.map((id) => rows.find((r) => r.id === id)?.slug).filter(Boolean).join("\n");
    const notLive = rows.filter((r) => r.status !== "LIVE");
    // datetime-local wants "YYYY-MM-DDTHH:mm" in Dhaka time
    const endsLocal = s.flash_sale.endsAt ? new Date(new Date(s.flash_sale.endsAt).getTime() + 6 * 3600_000).toISOString().slice(0, 16) : "";
    return (
      <>
        <PanelHeading title={tp("cms")} subtitle={t("cmsSubtitle")} />
        {tabs}
        {notLive.length > 0 && <p className="card mb-4 border-sun bg-sun/10 p-4 text-sm">{t("notLiveWarn", { list: notLive.map((r) => r.slug).join(", ") })}</p>}
        <AdminForm action={saveHomeAction} className="space-y-6" testId="home-form">
          <section className="card space-y-3 p-5">
            <h2 className="font-display text-lg font-extrabold">{t("hero")}</h2>
            <p className="text-xs text-muted">{t("heroHint")}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={t("heroTitleEn")}><Input name="hero_title_en" defaultValue={s.hero_title.en} maxLength={120} data-testid="hero-en" /></Field>
              <Field label={t("heroTitleBn")}><Input name="hero_title_bn" defaultValue={s.hero_title.bn} maxLength={120} /></Field>
              <Field label={t("heroSubEn")}><Textarea name="hero_subtitle_en" rows={2} defaultValue={s.hero_subtitle.en} maxLength={300} /></Field>
              <Field label={t("heroSubBn")}><Textarea name="hero_subtitle_bn" rows={2} defaultValue={s.hero_subtitle.bn} maxLength={300} /></Field>
            </div>
          </section>
          <section className="card space-y-3 p-5">
            <h2 className="font-display text-lg font-extrabold">{t("dealOfDay")}</h2>
            <Field label={t("listingRef")} hint={t("listingRefHint")}><Input name="deal_of_day" defaultValue={slugs([s.deal_of_day_id])} data-testid="dod-input" /></Field>
          </section>
          <section className="card space-y-3 p-5">
            <h2 className="font-display text-lg font-extrabold">{t("flashSale")}</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label={t("flashTitleEn")}><Input name="flash_title_en" defaultValue={s.flash_sale.titleEn} maxLength={80} data-testid="flash-title" /></Field>
              <Field label={t("flashTitleBn")}><Input name="flash_title_bn" defaultValue={s.flash_sale.titleBn} maxLength={80} /></Field>
              <Field label={t("flashEnds")} hint={t("flashEndsHint")}><Input type="datetime-local" name="flash_ends" defaultValue={endsLocal} data-testid="flash-ends" /></Field>
            </div>
            <Field label={t("flashListings")} hint={t("manyHint")}><Textarea name="flash_listings" rows={4} defaultValue={slugs(s.flash_sale.listingIds)} data-testid="flash-listings" /></Field>
          </section>
          <section className="card space-y-3 p-5">
            <h2 className="font-display text-lg font-extrabold">{t("featured")}</h2>
            <Field label={t("featuredListings")} hint={t("manyHint")}><Textarea name="featured" rows={4} defaultValue={slugs(s.featured_listing_ids)} data-testid="featured-input" /></Field>
          </section>
        </AdminForm>
      </>
    );
  }

  if (tab === "banners") {
    const banners = await prisma.banner.findMany({ orderBy: { order: "asc" } });
    const fields = (b?: (typeof banners)[number]) => (
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {b && <input type="hidden" name="id" value={b.id} />}
        <Field label={t("titleEn")}><Input name="title" defaultValue={b?.title} required maxLength={100} /></Field>
        <Field label={t("titleBn")}><Input name="titleBn" defaultValue={b?.titleBn ?? ""} maxLength={100} /></Field>
        <Field label={t("link")} hint={t("linkHint")}><Input name="link" defaultValue={b?.link ?? "/deals"} required maxLength={300} /></Field>
        <Field label={t(b ? "replaceImage" : "image")} hint={t("imageHint")}><input type="file" name="image" accept="image/*" required={!b} className="block w-full text-sm" data-testid="banner-file" /></Field>
        <Field label={t("order")}><Input name="order" type="number" min={0} defaultValue={b?.order ?? banners.length} /></Field>
        <div className="flex items-end pb-3"><Check2 name="active" label={t("active")} defaultChecked={b?.active ?? true} /></div>
      </div>
    );
    return (
      <>
        <PanelHeading title={tp("cms")} subtitle={t("bannersSubtitle")} />
        {tabs}
        <div className="space-y-4">
          {banners.map((b) => (
            <div key={b.id} className="card overflow-hidden p-0" data-testid="banner-row">
              <div className="relative aspect-[18/7] bg-background"><Image src={publicUrl(b.imageUrl)} alt={b.title} fill sizes="(min-width: 1024px) 900px, 100vw" className="object-cover" /></div>
              <div className="space-y-3 p-4">
                <AdminForm action={saveBannerAction} multipart>{fields(b)}</AdminForm>
                <AdminForm action={deleteBannerAction} submit={t("delete")} danger><input type="hidden" name="id" value={b.id} /></AdminForm>
              </div>
            </div>
          ))}
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">+ {t("addBanner")}</h2>
            <AdminForm action={saveBannerAction} multipart testId="banner-new" resetOnSave>{fields()}</AdminForm>
          </div>
        </div>
      </>
    );
  }

  const pages = await getSettings(PAGES.map(([k]) => k));
  return (
    <>
      <PanelHeading title={tp("cms")} subtitle={t("pagesSubtitle")} />
      {tabs}
      <div className="space-y-4">
        {PAGES.map(([key, slug]) => (
          <details key={key} className="card p-4" data-testid={`page-${slug}`}>
            <summary className="flex cursor-pointer items-center gap-2 font-semibold">{t(`pg_${slug}`)} <span className="text-xs font-normal text-muted">/{slug}{pages[key].en ? "" : ` · ${t("usingDefault")}`}</span></summary>
            <AdminForm action={savePageAction} className="mt-4" testId={`pageform-${slug}`}>
              <input type="hidden" name="key" value={key} />
              <p className="text-xs text-muted">{t("pageHint")}</p>
              <div className="grid gap-3 lg:grid-cols-2">
                <Field label="English"><Textarea name="en" rows={14} defaultValue={pages[key].en} className="font-mono text-xs" data-testid="page-en" /></Field>
                <Field label="বাংলা"><Textarea name="bn" rows={14} defaultValue={pages[key].bn} className="font-mono text-xs" /></Field>
              </div>
              <Link href={`/${slug}`} className="text-sm font-semibold text-sky underline">{t("viewPage")}</Link>
            </AdminForm>
          </details>
        ))}
      </div>
    </>
  );
}
