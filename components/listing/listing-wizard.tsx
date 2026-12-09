"use client";

import { useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Bike, Camera, Check, ChevronLeft, ChevronRight, FileText, GripVertical,
  ImagePlus, Link2, Loader2, Lock, MapPin, Package, Send, Store, Trash2, Truck, Wallet, X,
} from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TierTag } from "@/components/ui/tier-tag";
import { IconTile } from "@/components/ui/icon-tile";
import { DIVISIONS } from "@/config/locations";
import { allowedTiers, MIN_DISCOUNT, realDiscount } from "@/lib/discount";
import { cn, formatNumber, formatPrice } from "@/lib/utils";
import { saveListingAction, uploadListingImageAction } from "@/app/actions/listing";

// ---------------------------------------------------------------- types

export type WizardCategory = { id: string; name: string; nameBn: string; children: { id: string; name: string; nameBn: string }[] };
export type WizardAttribute = { id: string; key: string; name: string; nameBn: string | null; type: string; options: string[] | null; required: boolean };
export type WizardTier = { percent: number; color: string; name: string | null; nameBn: string | null };
type Img = { key: string; sig?: string; url: string };

export type WizardValues = {
  id?: string;
  title: string;
  mainCategoryId: string;
  categoryId: string;
  condition: "" | "new" | "used" | "refurbished";
  brand: string;
  attributes: Record<string, string>;
  originalPrice: string;
  offerPrice: string;
  tierPercent: number | null;
  proofUrl: string;
  proof: (Img & { preview?: string }) | null;
  stock: string;
  dealEndsAt: string;
  images: Img[];
  description: string;
  division: string;
  district: string;
  area: string;
  deliveryOptions: string[];
  deliveryInsideDhaka: string;
  deliveryOutsideDhaka: string;
  payment: "cod" | "advance" | "both";
};

const STEP_FIELDS: string[][] = [
  ["title", "categoryId", "condition", "brand"],
  ["originalPrice", "offerPrice", "tierPercent", "proofUrl", "proof", "stock", "dealEndsAt"],
  ["images", "description", "division", "district", "area", "deliveryOptions", "deliveryInsideDhaka", "deliveryOutsideDhaka", "payment"],
];
const DRAFT_KEY = "hp:listing-draft";
const MIN_PHOTOS = 3;
const MAX_PHOTOS = 10;

const noop = () => () => {};
const hasDraft = () => !!localStorage.getItem(DRAFT_KEY);

// ---------------------------------------------------------------- component

export function ListingWizard({
  initial, categories, attributes, tiers, status, moderatorNote,
}: {
  initial: WizardValues;
  categories: WizardCategory[];
  /** keyed by main category id */
  attributes: Record<string, WizardAttribute[]>;
  tiers: WizardTier[];
  status?: string;
  moderatorNote?: string | null;
}) {
  const t = useTranslations("listing");
  const te = useTranslations("errors");
  const locale = useLocale();
  const bn = locale === "bn";
  const router = useRouter();
  const isEdit = !!initial.id;

  const [v, setV] = useState<WizardValues>(initial);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [uploading, setUploading] = useState(0);
  const [saving, startSaving] = useTransition();
  const [draftDismissed, setDraftDismissed] = useState(false);
  const draftAvailable = useSyncExternalStore(noop, hasDraft, () => false) && !isEdit && !draftDismissed;

  const set = <K extends keyof WizardValues>(k: K, val: WizardValues[K]) => {
    setDraftDismissed(true); // the banner only offers a draft found when the page opened
    setV((prev) => {
      const next = { ...prev, [k]: val };
      if (!isEdit) {
        try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...next, proof: next.proof ? { ...next.proof, preview: undefined } : null })); } catch {}
      }
      return next;
    });
    setErrors((e) => {
      if (!e[k as string]) return e;
      const rest = { ...e };
      delete rest[k as string];
      return rest;
    });
  };

  const main = categories.find((c) => c.id === v.mainCategoryId);
  const attrs = useMemo(() => (attributes[v.mainCategoryId] ?? []).filter((a) => a.key !== "brand"), [attributes, v.mainCategoryId]);
  const brandAttr = (attributes[v.mainCategoryId] ?? []).find((a) => a.key === "brand");

  const original = Number(v.originalPrice) || 0;
  const offer = Number(v.offerPrice) || 0;
  const real = realDiscount(original, offer);
  const allowed = allowedTiers(tiers, real);
  const tierOk = v.tierPercent !== null && allowed.some((x) => x.percent === v.tierPercent);
  const chosenTier = tiers.find((x) => x.percent === v.tierPercent);
  const tierName = (x: WizardTier) => (bn ? x.nameBn ?? x.name : x.name) ?? `${x.percent}%`;

  // ---------------------------------------------------------------- client checks (server re-checks everything)
  function check(s: number): Record<string, string> {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (v.title.trim().length < 8) e.title = "title_min";
      if (!v.categoryId) e.categoryId = main?.children.length ? "subcategory_required" : "category_required";
      if (!v.condition) e.condition = "condition_required";
      for (const a of attrs) if (a.required && !v.attributes[a.id]?.trim()) e[`attr_${a.id}`] = "field_required";
      if (brandAttr?.required && !v.brand.trim()) e.brand = "field_required";
    }
    if (s === 1) {
      if (!original || !offer || offer >= original) e.offerPrice = "price_invalid";
      else if (real < MIN_DISCOUNT) e.offerPrice = "discount_below_min";
      else if (!tierOk) e.tierPercent = "tier_invalid";
      if (v.proofUrl && !/^https?:\/\/\S+\.\S+/.test(v.proofUrl)) e.proofUrl = "link_invalid";
      const stock = Number(v.stock);
      if (!Number.isInteger(stock) || stock < 1 || stock > 9999) e.stock = "number_invalid";
    }
    if (s === 2) {
      if (v.images.length < MIN_PHOTOS) e.images = "photos_min";
      if (v.description.trim().length < 30) e.description = "description_min";
      if (!v.division || !v.district) e.district = "location_invalid";
      if (v.area.trim().length < 2) e.area = "area_invalid";
      if (!v.deliveryOptions.length) e.deliveryOptions = "delivery_required";
    }
    return e;
  }

  function next() {
    const e = check(step);
    setErrors(e);
    if (Object.keys(e).length) return;
    setStep((s) => Math.min(3, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function back() {
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------------------------------------------------------------- uploads
  async function upload(files: FileList | File[], kind: "listings" | "proofs") {
    const list = Array.from(files);
    const room = kind === "proofs" ? 1 : MAX_PHOTOS - v.images.length;
    if (room <= 0) return setErrors((e) => ({ ...e, images: "photos_max" }));
    const take = list.slice(0, room);
    setUploading((n) => n + take.length);
    for (const file of take) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      try {
        const res = await uploadListingImageAction(fd);
        if (res.ok && res.key) {
          const img = { key: res.key, sig: res.sig, url: `/api/files/${res.key}` };
          if (kind === "proofs") set("proof", { ...img, preview: URL.createObjectURL(file) });
          else setV((prev) => {
            const nextV = { ...prev, images: [...prev.images, img].slice(0, MAX_PHOTOS) };
            if (!isEdit) try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...nextV, proof: null })); } catch {}
            return nextV;
          });
          setErrors((e) => ({ ...e, images: "", proof: "" }));
        } else {
          setErrors((e) => ({ ...e, [kind === "proofs" ? "proof" : "images"]: res.error ?? "upload_failed" }));
        }
      } catch {
        setErrors((e) => ({ ...e, [kind === "proofs" ? "proof" : "images"]: "upload_failed" }));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  function moveImage(from: number, to: number) {
    if (to < 0 || to >= v.images.length || from === to) return;
    const imgs = [...v.images];
    const [m] = imgs.splice(from, 1);
    imgs.splice(to, 0, m);
    set("images", imgs);
  }

  // ---------------------------------------------------------------- submit
  function submit() {
    setFormError(undefined);
    startSaving(async () => {
      const res = await saveListingAction({
        id: v.id,
        title: v.title,
        categoryId: v.categoryId,
        condition: (v.condition || undefined) as never,
        brand: v.brand,
        attributes: v.attributes,
        originalPrice: v.originalPrice,
        offerPrice: v.offerPrice,
        tierPercent: v.tierPercent ?? undefined,
        proofUrl: v.proofUrl,
        proof: v.proof ? { key: v.proof.key, sig: v.proof.sig } : null,
        stock: v.stock,
        dealEndsAt: v.dealEndsAt,
        images: v.images.map(({ key, sig }) => ({ key, sig })),
        description: v.description,
        division: v.division,
        district: v.district,
        area: v.area,
        deliveryOptions: v.deliveryOptions as never,
        deliveryInsideDhaka: v.deliveryInsideDhaka,
        deliveryOutsideDhaka: v.deliveryOutsideDhaka,
        payment: v.payment,
      });
      if (res.ok) {
        try { localStorage.removeItem(DRAFT_KEY); } catch {}
        router.push(`/dashboard/listings?tab=${res.status === "LIVE" ? "live" : "pending"}&saved=${isEdit ? "updated" : "submitted"}`);
        return;
      }
      if (res.fieldErrors) {
        setErrors(res.fieldErrors);
        const keys = Object.keys(res.fieldErrors);
        const s = STEP_FIELDS.findIndex((fields) => keys.some((k) => fields.includes(k) || (fields === STEP_FIELDS[0] && k.startsWith("attr_"))));
        setStep(s === -1 ? 0 : s);
      }
      if (res.error) setFormError(res.error);
    });
  }

  function restoreDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as WizardValues | null;
      if (d) setV({ ...initial, ...d, id: undefined, proof: null });
    } catch {}
    setDraftDismissed(true);
  }
  function discardDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    setDraftDismissed(true);
  }

  const steps = [t("stepBasics"), t("stepPrice"), t("stepPhotos"), t("stepPreview")];
  const err = (k: string) => (errors[k] ? te(errors[k] as never) : undefined);
  const districts = DIVISIONS.find((d) => d.en === v.division)?.districts ?? [];

  return (
    <div className="space-y-6">
      {/* progress */}
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <p className="font-display font-bold">{t("stepOf", { n: formatNumber(step + 1, locale), total: formatNumber(4, locale) })} · {steps[step]}</p>
          {!isEdit && <p className="text-xs text-muted">{t("autosaved")}</p>}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}>
          {steps.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => i < step && setStep(i)}
              disabled={i >= step}
              className="group text-left disabled:cursor-default"
            >
              <span className={cn("block h-2 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-foreground/10")} />
              <span className={cn("mt-2 hidden text-xs font-semibold sm:block", i <= step ? "text-foreground" : "text-muted")}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {draftAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sun bg-sun/15 px-4 py-3 text-sm">
          <span className="font-medium">{t("draftFound")}</span>
          <span className="flex gap-2">
            <Button size="sm" variant="ink" type="button" onClick={restoreDraft}>{t("draftRestore")}</Button>
            <Button size="sm" variant="ghost" type="button" onClick={discardDraft}>{t("draftDiscard")}</Button>
          </span>
        </div>
      )}

      {moderatorNote && (status === "CHANGES_REQUESTED" || status === "REJECTED") && (
        <div className="rounded-2xl border border-tangerine/40 bg-tangerine/10 px-4 py-3 text-sm">
          <p className="font-bold">{t("moderatorSays")}</p>
          <p className="mt-1">{moderatorNote}</p>
        </div>
      )}
      {isEdit && status === "LIVE" && (
        <p className="rounded-2xl bg-sky/10 px-4 py-3 text-sm text-foreground">{t("liveEditNote")}</p>
      )}

      {formError && <p role="alert" className="rounded-2xl bg-danger/8 px-4 py-3 text-sm font-medium text-danger">{te(formError as never)}</p>}

      {/* ------------------------------------------------------------ step 1 */}
      {step === 0 && (
        <section className="card space-y-5 p-5 sm:p-7">
          <StepTitle icon={<FileText className="size-6" />} color="#2F6BFF" title={t("stepBasics")} subtitle={t("basicsHint")} />
          <F id="title" label={t("title")} error={err("title")} hint={t("titleHint")}>
            <Input id="title" value={v.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder={t("titlePlaceholder")} aria-invalid={!!errors.title} />
          </F>
          <div className="grid gap-4 sm:grid-cols-2">
            <F id="mainCategory" label={t("category")} error={errors.categoryId && !v.mainCategoryId ? err("categoryId") : undefined}>
              <Select
                id="mainCategory"
                value={v.mainCategoryId}
                onChange={(e) => {
                  const c = categories.find((x) => x.id === e.target.value);
                  setV((p) => ({ ...p, mainCategoryId: e.target.value, categoryId: c && c.children.length === 0 ? c.id : "", attributes: {} }));
                }}
              >
                <option value="" disabled>{t("choose")}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{bn ? c.nameBn : c.name}</option>)}
              </Select>
            </F>
            <F id="categoryId" label={t("subcategory")} error={v.mainCategoryId ? err("categoryId") : undefined}>
              <Select id="categoryId" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} disabled={!main?.children.length} aria-invalid={!!errors.categoryId}>
                <option value="" disabled>{t("choose")}</option>
                {main?.children.map((c) => <option key={c.id} value={c.id}>{bn ? c.nameBn : c.name}</option>)}
              </Select>
            </F>
          </div>

          <div className="space-y-1.5">
            <Label>{t("condition")}</Label>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("condition")}>
              {(["new", "used", "refurbished"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={v.condition === c}
                  onClick={() => set("condition", c)}
                  className={cn("h-12 rounded-2xl border text-sm font-semibold transition", v.condition === c ? "border-foreground bg-foreground text-white" : "border-border-strong bg-surface hover:border-foreground")}
                >
                  {t(`cond_${c}`)}
                </button>
              ))}
            </div>
            {errors.condition && <p className="text-xs font-medium text-danger">{err("condition")}</p>}
          </div>

          <F id="brand" label={`${t("brand")}${brandAttr?.required ? "" : ` (${t("optional")})`}`} error={err("brand")}>
            <Input id="brand" value={v.brand} maxLength={60} onChange={(e) => set("brand", e.target.value)} placeholder={t("brandPlaceholder")} />
          </F>

          {attrs.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {attrs.map((a) => {
                const id = `attr_${a.id}`;
                const label = `${bn ? a.nameBn ?? a.name : a.name}${a.required ? "" : ` (${t("optional")})`}`;
                const val = v.attributes[a.id] ?? "";
                const onChange = (value: string) => set("attributes", { ...v.attributes, [a.id]: value });
                return (
                  <F key={a.id} id={id} label={label} error={err(id)}>
                    {a.type === "select" && a.options ? (
                      <Select id={id} value={val} onChange={(e) => onChange(e.target.value)} aria-invalid={!!errors[id]}>
                        <option value="">{t("choose")}</option>
                        {a.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </Select>
                    ) : (
                      <Input
                        id={id}
                        type={a.type === "date" ? "date" : a.type === "number" ? "number" : "text"}
                        inputMode={a.type === "number" ? "numeric" : undefined}
                        value={val}
                        maxLength={200}
                        onChange={(e) => onChange(e.target.value)}
                        aria-invalid={!!errors[id]}
                      />
                    )}
                  </F>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ------------------------------------------------------------ step 2 */}
      {step === 1 && (
        <section className="card space-y-6 p-5 sm:p-7">
          <StepTitle icon={<Wallet className="size-6" />} color="#12A150" title={t("stepPrice")} subtitle={t("priceHint")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <F id="originalPrice" label={t("originalPrice")} hint={t("originalPriceHint")}>
              <MoneyInput id="originalPrice" value={v.originalPrice} onChange={(x) => set("originalPrice", x)} />
            </F>
            <F id="offerPrice" label={t("offerPrice")} error={err("offerPrice")}>
              <MoneyInput id="offerPrice" value={v.offerPrice} onChange={(x) => set("offerPrice", x)} invalid={!!errors.offerPrice} />
            </F>
          </div>

          <DiscountMeter real={real} original={original} offer={offer} />

          <div className="space-y-2">
            <div className="flex items-end justify-between gap-3">
              <Label>{t("pickTier")}</Label>
              <p className="text-xs text-muted">{t("pickTierHint")}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="radiogroup" aria-label={t("pickTier")}>
              {tiers.map((tier) => {
                const locked = !allowed.some((a) => a.percent === tier.percent);
                const active = v.tierPercent === tier.percent && !locked;
                return (
                  <button
                    key={tier.percent}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-disabled={locked}
                    disabled={locked}
                    data-tier={tier.percent}
                    onClick={() => set("tierPercent", tier.percent)}
                    className={cn(
                      "tier-card group relative flex flex-col items-start gap-3 overflow-hidden rounded-3xl border-2 bg-surface p-4 text-left transition",
                      locked ? "cursor-not-allowed border-dashed border-border-strong opacity-60 grayscale" : "hover:-translate-y-0.5",
                      active ? "shadow-[0_6px_0_var(--c)]" : "border-border",
                    )}
                    style={{ ["--c" as string]: tier.color, borderColor: active ? tier.color : undefined }}
                  >
                    <span className="absolute -right-6 -top-6 size-20 rounded-full opacity-15" style={{ background: tier.color }} aria-hidden />
                    <TierTag percent={tier.percent} color={locked ? "#9C9AA8" : tier.color} locale={locale} size="md" />
                    <span className="font-display text-base font-bold">{tierName(tier)}</span>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      {locked ? <><Lock className="size-3.5" /> {t("tierLocked", { p: formatNumber(tier.percent, locale) })}</> : active ? <><Check className="size-3.5 text-leaf" /> {t("tierChosen")}</> : t("tierAvailable")}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.tierPercent && <p className="text-xs font-medium text-danger">{err("tierPercent")}</p>}
          </div>

          <div className="rounded-3xl border border-dashed border-border-strong p-4 sm:p-5">
            <p className="font-display font-bold">{t("proofTitle")} <span className="text-sm font-normal text-muted">({t("optional")})</span></p>
            <p className="mt-1 text-sm text-muted">{t("proofHint")}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
              <F id="proofUrl" label={t("proofLink")} error={err("proofUrl")}>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input id="proofUrl" type="url" value={v.proofUrl} onChange={(e) => set("proofUrl", e.target.value)} placeholder="https://www.daraz.com.bd/…" className="pl-10" />
                </div>
              </F>
              <div className="space-y-1.5">
                <Label>{t("proofPhoto")}</Label>
                {v.proof ? (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={v.proof.preview ?? v.proof.url} alt="" className="size-12 rounded-xl border object-cover" />
                    <Button type="button" size="sm" variant="ghost" onClick={() => set("proof", null)}><X /> {t("remove")}</Button>
                  </div>
                ) : (
                  <label className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-2xl border border-border-strong bg-surface px-4 text-sm font-semibold hover:border-foreground">
                    <Camera className="size-4 text-brand" /> {t("proofUpload")}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files && upload(e.target.files, "proofs")} />
                  </label>
                )}
                {errors.proof && <p className="text-xs font-medium text-danger">{err("proof")}</p>}
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">{t("proofPrivate")}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <F id="stock" label={t("stock")} error={err("stock")}>
              <Input id="stock" type="number" inputMode="numeric" min={1} max={9999} value={v.stock} onChange={(e) => set("stock", e.target.value)} aria-invalid={!!errors.stock} />
            </F>
            <F id="dealEndsAt" label={`${t("dealEnds")} (${t("optional")})`} error={err("dealEndsAt")} hint={t("dealEndsHint")}>
              <Input id="dealEndsAt" type="date" value={v.dealEndsAt} onChange={(e) => set("dealEndsAt", e.target.value)} />
            </F>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ step 3 */}
      {step === 2 && (
        <section className="card space-y-6 p-5 sm:p-7">
          <StepTitle icon={<Camera className="size-6" />} color="#E0337E" title={t("stepPhotos")} subtitle={t("photosHint")} />

          <div className="space-y-2">
            <div className="flex items-end justify-between">
              <Label>{t("photos")}</Label>
              <span className={cn("text-xs font-semibold", v.images.length >= MIN_PHOTOS ? "text-leaf" : "text-muted")}>
                {formatNumber(v.images.length, locale)}/{formatNumber(MAX_PHOTOS, locale)} · {t("photosMin", { n: formatNumber(MIN_PHOTOS, locale) })}
              </span>
            </div>
            <PhotoGrid images={v.images} uploading={uploading} onMove={moveImage} onRemove={(i) => set("images", v.images.filter((_, j) => j !== i))} onAdd={(f) => upload(f, "listings")} full={v.images.length >= MAX_PHOTOS} />
            {errors.images && <p className="text-xs font-medium text-danger">{err("images")}</p>}
          </div>

          <F id="description" label={t("description")} error={err("description")} hint={`${formatNumber(v.description.trim().length, locale)}/5000 · ${t("descriptionHint")}`}>
            <Textarea id="description" rows={6} maxLength={5000} value={v.description} onChange={(e) => set("description", e.target.value)} placeholder={t("descriptionPlaceholder")} aria-invalid={!!errors.description} />
          </F>

          <div className="space-y-3">
            <Label className="flex items-center gap-2"><MapPin className="size-4 text-tangerine" /> {t("location")}</Label>
            <div className="grid gap-4 sm:grid-cols-3">
              <Select aria-label={t("division")} id="division" value={v.division} onChange={(e) => setV((p) => ({ ...p, division: e.target.value, district: "" }))}>
                <option value="" disabled>{t("division")}</option>
                {DIVISIONS.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
              </Select>
              <Select aria-label={t("district")} id="district" value={v.district} onChange={(e) => set("district", e.target.value)} disabled={!v.division} aria-invalid={!!errors.district}>
                <option value="" disabled>{t("district")}</option>
                {districts.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
              </Select>
              <Input aria-label={t("area")} id="area" value={v.area} maxLength={80} onChange={(e) => set("area", e.target.value)} placeholder={t("area")} aria-invalid={!!errors.area} />
            </div>
            {(errors.district || errors.area) && <p className="text-xs font-medium text-danger">{err("district") ?? err("area")}</p>}
          </div>

          <div className="space-y-2">
            <Label>{t("delivery")}</Label>
            <div className="grid gap-3 sm:grid-cols-3">
              {([
                ["seller", <Bike key="b" className="size-5" />, "#2F6BFF"],
                ["courier", <Truck key="t" className="size-5" />, "#F26A00"],
                ["pickup", <Store key="s" className="size-5" />, "#12A150"],
              ] as const).map(([key, icon, color]) => {
                const on = v.deliveryOptions.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => set("deliveryOptions", on ? v.deliveryOptions.filter((x) => x !== key) : [...v.deliveryOptions, key])}
                    className={cn("flex items-center gap-3 rounded-2xl border-2 bg-surface p-3 text-left text-sm font-semibold transition", on ? "border-foreground" : "border-border hover:border-border-strong")}
                  >
                    <IconTile color={color} className="size-10 rounded-xl">{icon}</IconTile>
                    <span className="flex-1">{t(`delivery_${key}`)}</span>
                    <span className={cn("grid size-5 place-items-center rounded-md border", on ? "border-foreground bg-foreground text-white" : "border-border-strong")}>{on && <Check className="size-3.5" />}</span>
                  </button>
                );
              })}
            </div>
            {errors.deliveryOptions && <p className="text-xs font-medium text-danger">{err("deliveryOptions")}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <F id="deliveryInsideDhaka" label={t("chargeInside")} error={err("deliveryInsideDhaka")}>
              <MoneyInput id="deliveryInsideDhaka" value={v.deliveryInsideDhaka} onChange={(x) => set("deliveryInsideDhaka", x)} />
            </F>
            <F id="deliveryOutsideDhaka" label={t("chargeOutside")} error={err("deliveryOutsideDhaka")}>
              <MoneyInput id="deliveryOutsideDhaka" value={v.deliveryOutsideDhaka} onChange={(x) => set("deliveryOutsideDhaka", x)} />
            </F>
          </div>

          <div className="space-y-2">
            <Label>{t("payment")}</Label>
            <div className="inline-flex flex-wrap gap-1 rounded-full border border-border bg-surface p-1" role="radiogroup" aria-label={t("payment")}>
              {(["cod", "advance", "both"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={v.payment === p}
                  onClick={() => set("payment", p)}
                  className={cn("h-10 rounded-full px-4 text-sm font-semibold transition", v.payment === p ? "bg-leaf text-white" : "hover:bg-foreground/5")}
                >
                  {t(`pay_${p}`)}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ preview */}
      {step === 3 && (
        <section className="card overflow-hidden p-0">
          <div className="grid gap-0 md:grid-cols-[1.1fr_1fr]">
            <div className="relative aspect-square bg-background md:aspect-auto">
              {v.images[0] && <Image src={v.images[0].url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" unoptimized />}
              {chosenTier && (
                <span className="absolute left-4 top-4">
                  <TierTag percent={chosenTier.percent} color={chosenTier.color} locale={locale} size="lg" />
                </span>
              )}
            </div>
            <div className="space-y-4 p-5 sm:p-7">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-sun/25 px-3 py-1 text-xs font-bold"><BadgeCheck className="size-3.5" /> {t("previewPending")}</p>
              <h2 className="font-display text-2xl font-extrabold leading-tight">{v.title}</h2>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-display text-4xl font-extrabold">{formatPrice(offer, locale)}</span>
                <span className="text-lg text-muted line-through decoration-brand decoration-2">{formatPrice(original, locale)}</span>
                <span className="rounded-full bg-leaf/12 px-2.5 py-1 text-sm font-bold text-leaf">{t("youSave", { amount: formatPrice(Math.max(0, original - offer), locale) })}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted">{t("condition")}</dt><dd className="font-medium">{v.condition && t(`cond_${v.condition}`)}</dd>
                {v.brand && <><dt className="text-muted">{t("brand")}</dt><dd className="font-medium">{v.brand}</dd></>}
                {attrs.filter((a) => v.attributes[a.id]).map((a) => (
                  <span key={a.id} className="contents"><dt className="text-muted">{bn ? a.nameBn ?? a.name : a.name}</dt><dd className="font-medium">{v.attributes[a.id]}</dd></span>
                ))}
                <dt className="text-muted">{t("stock")}</dt><dd className="font-medium">{formatNumber(Number(v.stock) || 0, locale)}</dd>
                <dt className="text-muted">{t("location")}</dt><dd className="font-medium">{[v.area, v.district].filter(Boolean).join(", ")}</dd>
                <dt className="text-muted">{t("delivery")}</dt><dd className="font-medium">{v.deliveryOptions.map((d) => t(`delivery_${d}`)).join(", ")}</dd>
                <dt className="text-muted">{t("payment")}</dt><dd className="font-medium">{t(`pay_${v.payment}`)}</dd>
              </dl>
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/80">{v.description}</p>
              {v.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {v.images.slice(1).map((img) => (
                    <span key={img.key} className="relative size-16 shrink-0 overflow-hidden rounded-xl border">
                      <Image src={img.url} alt="" fill sizes="64px" className="object-cover" unoptimized />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-border bg-background/60 px-5 py-4 text-sm text-muted sm:px-7">{t("previewNote")}</div>
        </section>
      )}

      {/* nav */}
      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={back} disabled={step === 0 || saving}><ArrowLeft /> {t("back")}</Button>
        {step < 3 ? (
          <Button type="button" onClick={next} disabled={uploading > 0} data-testid="wizard-next">{uploading > 0 && <Loader2 className="animate-spin" />} {step === 2 ? t("toPreview") : t("next")} <ArrowRight /></Button>
        ) : (
          <Button type="button" variant="leaf" size="lg" onClick={submit} disabled={saving} data-testid="wizard-submit">
            {saving ? <Loader2 className="animate-spin" /> : <Send />} {isEdit ? t("saveChanges") : t("submit")}
          </Button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- small parts

function StepTitle({ icon, color, title, subtitle }: { icon: React.ReactNode; color: string; title: string; subtitle: string }) {
  return (
    <div className="flex items-start gap-4">
      <IconTile color={color} className="size-12 rounded-2xl">{icon}</IconTile>
      <div>
        <h2 className="font-display text-xl font-extrabold">{title}</h2>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
    </div>
  );
}

function F({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p id={`${id}-error`} className="text-xs font-medium text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function MoneyInput({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold text-muted">৳</span>
      <Input id={id} type="text" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 9))} className="pl-9 font-semibold" aria-invalid={invalid} />
    </div>
  );
}

/** Live discount: a bar that turns green once it passes the 50% line. */
function DiscountMeter({ real, original, offer }: { real: number; original: number; offer: number }) {
  const t = useTranslations("listing");
  const locale = useLocale();
  const ready = original > 0 && offer > 0 && offer < original;
  const ok = real >= MIN_DISCOUNT;
  const pct = Math.min(100, Math.max(0, real));
  return (
    <div className={cn("rounded-3xl p-5 transition-colors", !ready ? "bg-foreground/5" : ok ? "bg-leaf/10" : "bg-danger/8")} aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted">{t("realDiscount")}</p>
          <p className={cn("font-display text-5xl font-extrabold tracking-tight", !ready ? "text-muted" : ok ? "text-leaf" : "text-danger")} data-testid="real-discount">
            {ready ? `${formatNumber(real, locale)}%` : "—"}
          </p>
        </div>
        <p className="max-w-xs text-sm">
          {!ready ? t("meterEmpty") : ok ? t("meterOk", { amount: formatPrice(original - offer, locale) }) : t("meterLow", { price: formatPrice(Math.floor(original / 2), locale) })}
        </p>
      </div>
      <div className="relative mt-4 h-3 rounded-full bg-foreground/10">
        <span className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500", ok ? "bg-leaf" : "bg-danger")} style={{ width: `${ready ? pct : 0}%` }} />
        <span className="absolute -top-1.5 bottom-[-6px] left-1/2 w-0.5 bg-foreground" aria-hidden />
        <span className="absolute left-1/2 top-5 -translate-x-1/2 text-[11px] font-bold">{formatNumber(50, locale)}%</span>
      </div>
      <div className="h-4" />
    </div>
  );
}

function PhotoGrid({
  images, uploading, onMove, onRemove, onAdd, full,
}: { images: Img[]; uploading: number; onMove: (from: number, to: number) => void; onRemove: (i: number) => void; onAdd: (f: FileList) => void; full: boolean }) {
  const t = useTranslations("listing");
  const drag = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);
  return (
    <div
      className={cn("grid grid-cols-3 gap-3 rounded-3xl sm:grid-cols-5", dropping && "ring-4 ring-brand/20")}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setDropping(false); onAdd(e.dataTransfer.files); } }}
    >
      {images.map((img, i) => (
        <div
          key={img.key}
          draggable
          onDragStart={() => { drag.current = i; }}
          onDragOver={(e) => { if (drag.current !== null) { e.preventDefault(); setOver(i); } }}
          onDragEnd={() => { drag.current = null; setOver(null); }}
          onDrop={(e) => { if (drag.current !== null) { e.preventDefault(); e.stopPropagation(); onMove(drag.current, i); drag.current = null; setOver(null); } }}
          className={cn("group relative aspect-square cursor-grab overflow-hidden rounded-2xl border-2 bg-background active:cursor-grabbing", over === i ? "border-brand" : "border-transparent", i === 0 && "col-span-1")}
          data-testid="photo"
        >
          <Image src={img.url} alt="" fill sizes="160px" className="object-cover" unoptimized />
          {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-white">{t("cover")}</span>}
          <span className="absolute right-2 top-2 hidden rounded-full bg-white/90 p-1 text-muted sm:block" aria-hidden><GripVertical className="size-3.5" /></span>
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
            <button type="button" onClick={() => onMove(i, i - 1)} disabled={i === 0} className="grid size-7 place-items-center rounded-full bg-white/95 shadow disabled:opacity-0" aria-label={t("moveLeft")}><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => onRemove(i)} className="grid size-7 place-items-center rounded-full bg-white/95 text-danger shadow" aria-label={t("remove")}><Trash2 className="size-3.5" /></button>
            <button type="button" onClick={() => onMove(i, i + 1)} disabled={i === images.length - 1} className="grid size-7 place-items-center rounded-full bg-white/95 shadow disabled:opacity-0" aria-label={t("moveRight")}><ChevronRight className="size-4" /></button>
          </div>
        </div>
      ))}
      {Array.from({ length: uploading }).map((_, i) => (
        <div key={`u${i}`} className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-border-strong bg-background"><Loader2 className="size-6 animate-spin text-brand" /></div>
      ))}
      {!full && (
        <label className="grid aspect-square cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-border-strong bg-background text-center text-xs font-semibold text-muted transition hover:border-brand hover:text-brand">
          <span className="flex flex-col items-center gap-1.5 px-2">
            {images.length === 0 ? <Package className="size-6" /> : <ImagePlus className="size-6" />}
            {t("addPhotos")}
          </span>
          <input type="file" accept="image/*" multiple className="sr-only" data-testid="photo-input" onChange={(e) => { if (e.target.files) onAdd(e.target.files); e.target.value = ""; }} />
        </label>
      )}
    </div>
  );
}
