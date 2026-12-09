import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { Link } from "@/i18n/navigation";
import { PanelHeading } from "@/components/layout/panel-shell";
import { AdminForm, Field, Check2 } from "@/components/admin/admin-form";
import { Input, Select, Textarea } from "@/components/ui/input";
import { saveCategoryAction, saveAttributeAction, deleteAttributeAction, saveTierAction, saveScoreRulesAction } from "@/app/actions/cms";
import { cn, formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("catalog") };
}

type Cat = { id: string; name: string; nameBn: string; slug: string; parentId: string | null; icon: string | null; order: number; active: boolean; commissionPercent: number };

/** Categories (+ extra fields), discount tiers and Profile Score rules. */
export default async function AdminCatalog({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireRole(["ADMIN"], "/admin/catalog");
  const locale = await getLocale();
  const t = await getTranslations("adminCms");
  const tp = await getTranslations("panel");
  const sp = await searchParams;
  const tab = (["categories", "tiers", "score"] as const).find((k) => k === sp.tab) ?? "categories";
  const n = (x: number) => formatNumber(x, locale);

  const tabs = (
    <div className="mb-5 flex flex-wrap gap-2" role="tablist">
      {(["categories", "tiers", "score"] as const).map((k) => (
        <Link key={k} href={`/admin/catalog?tab=${k}`} role="tab" aria-selected={tab === k} data-testid={`ctab-${k}`}
          className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === k ? "bg-foreground text-background" : "border border-border bg-surface")}>{t(`tab_${k}`)}</Link>
      ))}
    </div>
  );

  const catFields = (c: Partial<Cat>, parents: { id: string; name: string }[]) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <Field label={t("nameEn")}><Input name="name" defaultValue={c.name} required maxLength={60} /></Field>
      <Field label={t("nameBn")}><Input name="nameBn" defaultValue={c.nameBn} required maxLength={60} /></Field>
      <Field label={t("slug")} hint={t("slugHint")}><Input name="slug" defaultValue={c.slug} maxLength={60} /></Field>
      <Field label={t("parent")}>
        <Select name="parentId" defaultValue={c.parentId ?? ""}><option value="">{t("topLevel")}</option>{parents.filter((p) => p.id !== c.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
      </Field>
      <Field label={t("icon")} hint={t("iconHint")}><Input name="icon" defaultValue={c.icon ?? ""} maxLength={40} /></Field>
      <Field label={t("order")}><Input name="order" type="number" min={0} max={999} defaultValue={c.order ?? 0} /></Field>
      <Field label={t("commission")}><Input name="commissionPercent" type="number" min={0} max={50} step="0.5" defaultValue={c.commissionPercent ?? 0} /></Field>
      <div className="flex items-end pb-3"><Check2 name="active" label={t("active")} defaultChecked={c.active ?? true} /></div>
    </div>
  );

  if (tab === "categories") {
    const cats = await prisma.category.findMany({ orderBy: [{ parentId: "asc" }, { order: "asc" }], include: { attributes: { orderBy: { order: "asc" } }, _count: { select: { listings: true } } } });
    const tops = cats.filter((c) => !c.parentId);
    const parents = tops.map((c) => ({ id: c.id, name: c.name }));
    return (
      <>
        <PanelHeading title={tp("catalog")} subtitle={t("catalogSubtitle")} />
        {tabs}
        <details className="card mb-5 p-4" data-testid="cat-new">
          <summary className="cursor-pointer font-semibold">+ {t("addCategory")}</summary>
          <AdminForm action={saveCategoryAction} className="mt-4" testId="cat-new-form" resetOnSave>{catFields({}, parents)}</AdminForm>
        </details>
        <div className="space-y-3">
          {tops.map((top) => [top, ...cats.filter((c) => c.parentId === top.id)]).flat().map((c) => (
            <details key={c.id} className={cn("card p-4", c.parentId && "ml-6")} data-testid="cat-row">
              <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                <span className="font-semibold">{locale === "bn" ? c.nameBn : c.name}</span>
                <span className="text-xs text-muted">/{c.slug} · {t("listingsN", { n: c._count.listings })} · {t("fieldsN", { n: c.attributes.length })}{c.commissionPercent ? ` · ${c.commissionPercent}%` : ""}</span>
                {!c.active && <span className="rounded-full bg-border px-2 py-0.5 text-[11px]">{t("hidden")}</span>}
              </summary>
              <AdminForm action={saveCategoryAction} className="mt-4">{catFields(c, parents)}</AdminForm>
              <div className="mt-5 border-t border-border pt-4">
                <h3 className="mb-2 text-sm font-bold">{t("extraFields")}</h3>
                <ul className="space-y-2">
                  {c.attributes.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-background px-3 py-2 text-sm">
                      <span className="font-medium">{a.name}</span><span className="text-muted">{a.key} · {t(`type_${a.type}`)}{a.required ? ` · ${t("required")}` : ""}{Array.isArray(a.options) ? ` · ${(a.options as string[]).join(", ")}` : ""}</span>
                      <AdminForm action={deleteAttributeAction} className="ml-auto" submit={t("delete")} danger><input type="hidden" name="id" value={a.id} /></AdminForm>
                    </li>
                  ))}
                </ul>
                <AdminForm action={saveAttributeAction} className="mt-3 rounded-2xl border border-dashed border-border-strong p-3" submit={t("addField")} testId="attr-form" resetOnSave>
                  <input type="hidden" name="categoryId" value={c.id} />
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <Field label={t("nameEn")}><Input name="name" required maxLength={60} /></Field>
                    <Field label={t("nameBn")}><Input name="nameBn" maxLength={60} /></Field>
                    <Field label={t("key")} hint={t("keyHint")}><Input name="key" pattern="[a-z][a-z0-9_]*" maxLength={40} /></Field>
                    <Field label={t("type")}><Select name="type" defaultValue="text">{["text", "number", "select", "date"].map((x) => <option key={x} value={x}>{t(`type_${x}`)}</option>)}</Select></Field>
                    <Field label={t("order")}><Input name="order" type="number" min={0} defaultValue={c.attributes.length} /></Field>
                  </div>
                  <Field label={t("options")} hint={t("optionsHint")}><Textarea name="options" rows={2} /></Field>
                  <Check2 name="required" label={t("required")} />
                </AdminForm>
              </div>
            </details>
          ))}
        </div>
      </>
    );
  }

  if (tab === "tiers") {
    const tiers = await prisma.discountTier.findMany({ orderBy: { percent: "asc" }, include: { _count: { select: { approvedListings: { where: { status: "LIVE" } } } } } });
    const tierFields = (x?: (typeof tiers)[number]) => (
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {x && <input type="hidden" name="id" value={x.id} />}
        <Field label={t("percent")}><Input name="percent" type="number" min={50} max={95} defaultValue={x?.percent} required /></Field>
        <Field label={t("label")}><Input name="label" defaultValue={x?.label} required maxLength={30} /></Field>
        <Field label={t("labelBn")}><Input name="labelBn" defaultValue={x?.labelBn ?? ""} maxLength={30} /></Field>
        <Field label={t("tierName")}><Input name="name" defaultValue={x?.name ?? ""} maxLength={40} /></Field>
        <Field label={t("tierNameBn")}><Input name="nameBn" defaultValue={x?.nameBn ?? ""} maxLength={40} /></Field>
        <Field label={t("color")}><input type="color" name="color" defaultValue={x?.color ?? "#ff5a36"} className="h-12 w-full cursor-pointer rounded-xl border border-border bg-surface p-1" /></Field>
        <div className="flex items-end pb-3"><Check2 name="active" label={t("active")} defaultChecked={x?.active ?? true} /></div>
      </div>
    );
    return (
      <>
        <PanelHeading title={tp("catalog")} subtitle={t("tiersSubtitle")} />
        {tabs}
        <div className="space-y-3">
          {tiers.map((x) => (
            <div key={x.id} className="card p-4" data-testid="tier-row">
              <div className="mb-3 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full font-display text-sm font-black text-white" style={{ background: x.color }}>{x.percent}</span>
                <span className="font-semibold">{x.label}</span><span className="text-xs text-muted">{t("liveN", { n: n(x._count.approvedListings) })}</span>
              </div>
              <AdminForm action={saveTierAction}>{tierFields(x)}</AdminForm>
            </div>
          ))}
          <details className="card p-4"><summary className="cursor-pointer font-semibold">+ {t("addTier")}</summary><AdminForm action={saveTierAction} className="mt-4" testId="tier-new" resetOnSave>{tierFields()}</AdminForm></details>
        </div>
      </>
    );
  }

  const [rules, mode] = await Promise.all([prisma.scoreRule.findMany({ orderBy: { order: "asc" } }), getSetting("facebook_step_mode")]);
  const total = rules.filter((r) => r.active && !(r.key === "facebook" && mode === "off")).reduce((s, r) => s + r.points, 0) || 1;
  return (
    <>
      <PanelHeading title={tp("catalog")} subtitle={t("scoreSubtitle")} />
      {tabs}
      <AdminForm action={saveScoreRulesAction} className="card p-5" testId="score-form">
        <Field label={t("fbMode")} hint={t("fbModeHint")} className="max-w-sm">
          <Select name="facebook_step_mode" defaultValue={mode} data-testid="fb-mode">{["connect", "follow_click", "off"].map((m) => <option key={m} value={m}>{t(`fb_${m}`)}</option>)}</Select>
        </Field>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-2">{t("step")}</th><th className="p-2">{t("labelEn")}</th><th className="p-2">{t("labelBn")}</th><th className="p-2">{t("points")}</th><th className="p-2">{t("share")}</th><th className="p-2">{t("on")}</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rules.map((r) => (
                <tr key={r.key}>
                  <td className="p-2 font-mono text-xs">{r.key}</td>
                  <td className="p-2"><Input name={`label_${r.key}`} aria-label={`${r.key}: ${t("labelEn")}`} defaultValue={r.label} maxLength={80} /></td>
                  <td className="p-2"><Input name={`labelBn_${r.key}`} aria-label={`${r.key}: ${t("labelBn")}`} defaultValue={r.labelBn ?? ""} maxLength={80} /></td>
                  <td className="p-2"><Input name={`points_${r.key}`} aria-label={`${r.key}: ${t("points")}`} type="number" min={0} max={100} defaultValue={r.points} className="w-24" data-testid={`points-${r.key}`} /></td>
                  <td className="p-2 tabular-nums text-muted">{r.active ? `${n(Math.round((r.points / total) * 100))}%` : "—"}</td>
                  <td className="p-2"><input type="checkbox" name={`active_${r.key}`} defaultChecked={r.active} aria-label={`${r.key}: ${t("on")}`} className="size-4 accent-[var(--brand)]" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">{t("scoreNote")}</p>
      </AdminForm>
    </>
  );
}
