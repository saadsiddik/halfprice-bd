"use server";

import { z } from "zod";
import { revalidatePath, updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getSetting, setSetting, type SettingKey } from "@/lib/settings";
import { INTEGRATION_KEYS, SECRET_KEYS, saveIntegrations, type IntegrationKey } from "@/lib/integrations";
import { saveImage, deleteStored, UploadError } from "@/lib/storage";
import { slugify } from "@/lib/utils";

/** Result for useActionState forms in the admin panel. */
export type FormState = { ok?: boolean; error?: string; at?: number } | undefined;

async function admin() {
  const u = await getCurrentUser();
  return u?.role === "ADMIN" ? u : null;
}
const done = (): FormState => ({ ok: true, at: Date.now() });
const fail = (error: string): FormState => ({ ok: false, error, at: Date.now() });
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";
const refreshAll = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------- catalog

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2).max(60),
  nameBn: z.string().min(1).max(60),
  slug: z.string().max(60),
  parentId: z.string().optional(),
  icon: z.string().max(40).optional(),
  order: z.coerce.number().int().min(0).max(999),
  commissionPercent: z.coerce.number().min(0).max(50),
});

export async function saveCategoryAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const p = categorySchema.safeParse({ id: str(f, "id") || undefined, name: str(f, "name"), nameBn: str(f, "nameBn"), slug: str(f, "slug"), parentId: str(f, "parentId") || undefined, icon: str(f, "icon") || undefined, order: str(f, "order") || 0, commissionPercent: str(f, "commissionPercent") || 0 });
  if (!p.success) return fail("invalid");
  const { id, ...d } = p.data;
  const data = { ...d, slug: slugify(d.slug || d.name), parentId: d.parentId ?? null, icon: d.icon ?? null, active: bool(f, "active") };
  if (!data.slug) return fail("invalid");
  if (id && data.parentId === id) return fail("invalid");
  const clash = await prisma.category.findFirst({ where: { slug: data.slug, ...(id ? { NOT: { id } } : {}) } });
  if (clash) return fail("slug_taken");
  const before = id ? await prisma.category.findUnique({ where: { id } }) : null;
  if (id && !before) return fail("not_found");
  const row = id ? await prisma.category.update({ where: { id }, data }) : await prisma.category.create({ data });
  await audit(me.id, id ? "category.update" : "category.create", "Category", row.id, before ? JSON.parse(JSON.stringify(before)) : null, JSON.parse(JSON.stringify(data)));
  updateTag("categories");
  refreshAll();
  return done();
}

const attrSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1),
  name: z.string().min(1).max(60),
  nameBn: z.string().max(60).optional(),
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  type: z.enum(["text", "number", "select", "date"]),
  options: z.string().max(2000).optional(),
  order: z.coerce.number().int().min(0).max(999),
});

export async function saveAttributeAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const p = attrSchema.safeParse({ id: str(f, "id") || undefined, categoryId: str(f, "categoryId"), name: str(f, "name"), nameBn: str(f, "nameBn") || undefined, key: str(f, "key") || slugify(str(f, "name")).replace(/-/g, "_"), type: str(f, "type"), options: str(f, "options") || undefined, order: str(f, "order") || 0 });
  if (!p.success) return fail("invalid");
  const { id, options, ...d } = p.data;
  const opts = d.type === "select" ? (options ?? "").split(/[\n,]/).map((s) => s.trim()).filter(Boolean).slice(0, 50) : null;
  if (d.type === "select" && !opts?.length) return fail("options_required");
  const clash = await prisma.categoryAttribute.findFirst({ where: { categoryId: d.categoryId, key: d.key, ...(id ? { NOT: { id } } : {}) } });
  if (clash) return fail("key_taken");
  const data = { ...d, nameBn: d.nameBn ?? null, options: opts ?? undefined, required: bool(f, "required") };
  const row = id ? await prisma.categoryAttribute.update({ where: { id }, data }) : await prisma.categoryAttribute.create({ data });
  await audit(me.id, id ? "attribute.update" : "attribute.create", "CategoryAttribute", row.id, null, JSON.parse(JSON.stringify(data)));
  updateTag("categories");
  refreshAll();
  return done();
}

export async function deleteAttributeAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const id = str(f, "id");
  const row = await prisma.categoryAttribute.findUnique({ where: { id } });
  if (!row) return fail("not_found");
  await prisma.categoryAttribute.delete({ where: { id } }); // values on old listings go with it (cascade)
  await audit(me.id, "attribute.delete", "CategoryAttribute", id, JSON.parse(JSON.stringify(row)), null);
  updateTag("categories");
  refreshAll();
  return done();
}

const tierSchema = z.object({
  id: z.coerce.number().int().optional(),
  percent: z.coerce.number().int().min(50).max(95),
  label: z.string().min(1).max(30),
  labelBn: z.string().max(30).optional(),
  name: z.string().max(40).optional(),
  nameBn: z.string().max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

/** Spec: every deal is at least 50% off, so a tier below 50 is refused. */
export async function saveTierAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const p = tierSchema.safeParse({ id: str(f, "id") || undefined, percent: str(f, "percent"), label: str(f, "label"), labelBn: str(f, "labelBn") || undefined, name: str(f, "name") || undefined, nameBn: str(f, "nameBn") || undefined, color: str(f, "color") });
  if (!p.success) return fail(p.error.issues[0]?.path[0] === "percent" ? "tier_min" : "invalid");
  const { id, ...d } = p.data;
  const data = { ...d, labelBn: d.labelBn ?? null, name: d.name ?? null, nameBn: d.nameBn ?? null, active: bool(f, "active") };
  const clash = await prisma.discountTier.findFirst({ where: { percent: d.percent, ...(id ? { NOT: { id } } : {}) } });
  if (clash) return fail("tier_taken");
  if (id && !data.active) {
    const live = await prisma.listing.count({ where: { approvedTierId: id, status: "LIVE" } });
    if (live) return fail("tier_in_use");
  }
  const before = id ? await prisma.discountTier.findUnique({ where: { id } }) : null;
  const row = id ? await prisma.discountTier.update({ where: { id }, data }) : await prisma.discountTier.create({ data });
  await audit(me.id, id ? "tier.update" : "tier.create", "DiscountTier", String(row.id), before ? JSON.parse(JSON.stringify(before)) : null, JSON.parse(JSON.stringify(data)));
  updateTag("tiers");
  refreshAll();
  return done();
}

/** All score rules at once (points + on/off + labels) and the Facebook step mode. */
export async function saveScoreRulesAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const rules = await prisma.scoreRule.findMany();
  const mode = str(f, "facebook_step_mode");
  if (!["connect", "follow_click", "off"].includes(mode)) return fail("invalid");
  const changes: Record<string, unknown> = {};
  for (const r of rules) {
    const points = Number(str(f, `points_${r.key}`));
    if (!Number.isInteger(points) || points < 0 || points > 100) return fail("invalid");
    const label = str(f, `label_${r.key}`) || r.label;
    const labelBn = str(f, `labelBn_${r.key}`) || r.labelBn;
    const active = bool(f, `active_${r.key}`);
    if (points !== r.points || active !== r.active || label !== r.label || labelBn !== r.labelBn) {
      await prisma.scoreRule.update({ where: { key: r.key }, data: { points, active, label, labelBn } });
      changes[r.key] = { points, active };
    }
  }
  const oldMode = await getSetting("facebook_step_mode");
  if (oldMode !== mode) { await setSetting("facebook_step_mode", mode as never); changes.facebook_step_mode = mode; }
  if (Object.keys(changes).length) {
    await audit(me.id, "score_rules.update", "ScoreRule", "all", null, changes as never);
    // scores are stored per user: recompute in the background-friendly way (in batches)
    const { recalculateProfileScore } = await import("@/lib/score");
    const ids = await prisma.user.findMany({ where: { deletedAt: null }, select: { id: true } });
    for (let i = 0; i < ids.length; i += 50) await Promise.all(ids.slice(i, i + 50).map((u) => recalculateProfileScore(u.id)));
  }
  refreshAll();
  return done();
}

// ---------------------------------------------------------------- CMS

async function resolveListingIds(raw: string, max: number) {
  const tokens = [...new Set(raw.split(/[\s,]+/).map((s) => s.trim().replace(/^.*\/listing\//, "").replace(/[?#].*$/, "")).filter(Boolean))].slice(0, max);
  if (!tokens.length) return { ids: [] as string[], missing: [] as string[] };
  const rows = await prisma.listing.findMany({ where: { status: "LIVE", OR: [{ id: { in: tokens } }, { slug: { in: tokens } }] }, select: { id: true, slug: true } });
  const ids = tokens.map((t) => rows.find((r) => r.id === t || r.slug === t)?.id).filter((x): x is string => !!x);
  const missing = tokens.filter((t) => !rows.some((r) => r.id === t || r.slug === t));
  return { ids, missing };
}

/** Homepage: hero text, featured deals, deal of the day, flash sale. Listings by slug, link or id (must be live). */
export async function saveHomeAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const featured = await resolveListingIds(str(f, "featured"), 12);
  const flash = await resolveListingIds(str(f, "flash_listings"), 12);
  const dod = await resolveListingIds(str(f, "deal_of_day"), 1);
  const missing = [...featured.missing, ...flash.missing, ...dod.missing];
  if (missing.length) return { ok: false, error: "not_live", at: Date.now(), ...{ missing } } as FormState;
  const endsRaw = str(f, "flash_ends");
  const ends = endsRaw ? new Date(`${endsRaw}:00+06:00`) : null; // datetime-local in Dhaka time
  if (ends && isNaN(+ends)) return fail("invalid");
  const values = {
    hero_title: { en: str(f, "hero_title_en").slice(0, 120), bn: str(f, "hero_title_bn").slice(0, 120) },
    hero_subtitle: { en: str(f, "hero_subtitle_en").slice(0, 300), bn: str(f, "hero_subtitle_bn").slice(0, 300) },
    featured_listing_ids: featured.ids,
    deal_of_day_id: dod.ids[0] ?? "",
    flash_sale: { titleEn: str(f, "flash_title_en").slice(0, 80), titleBn: str(f, "flash_title_bn").slice(0, 80), endsAt: ends?.toISOString() ?? null, listingIds: flash.ids },
  };
  for (const [k, v] of Object.entries(values)) await setSetting(k as SettingKey, v as never);
  await audit(me.id, "cms.home", "Setting", "home", null, values as never);
  refreshAll();
  return done();
}

const PAGE_KEYS = ["page_about", "page_help", "page_terms", "page_privacy", "page_how"] as const;
export async function savePageAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const key = str(f, "key") as (typeof PAGE_KEYS)[number];
  if (!PAGE_KEYS.includes(key)) return fail("invalid");
  const value = { en: String(f.get("en") ?? "").slice(0, 50000), bn: String(f.get("bn") ?? "").slice(0, 50000) };
  await setSetting(key, value);
  await audit(me.id, "cms.page", "Setting", key, null, { length: value.en.length + value.bn.length });
  refreshAll();
  return done();
}

export async function saveBannerAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const id = str(f, "id");
  const title = str(f, "title").slice(0, 100);
  const titleBn = str(f, "titleBn").slice(0, 100) || null;
  const link = str(f, "link").slice(0, 300);
  if (!title || !link) return fail("invalid");
  if (!/^\/(?!\/)/.test(link) && !/^https:\/\//.test(link)) return fail("bad_link"); // site path or https only
  const order = Math.max(0, Math.min(999, Number(str(f, "order")) || 0));
  const file = f.get("image");
  let imageUrl: string | undefined;
  if (file instanceof File && file.size > 0) {
    try { imageUrl = await saveImage(file, "banners"); } catch (e) { return fail(e instanceof UploadError ? e.code : "upload"); }
  }
  const before = id ? await prisma.banner.findUnique({ where: { id } }) : null;
  if (id && !before) return fail("not_found");
  if (!id && !imageUrl) return fail("image_required");
  const data = { title, titleBn, link, order, active: bool(f, "active"), ...(imageUrl ? { imageUrl } : {}) };
  const row = id ? await prisma.banner.update({ where: { id }, data }) : await prisma.banner.create({ data: { ...data, imageUrl: imageUrl! } });
  if (imageUrl && before?.imageUrl) await deleteStored(before.imageUrl);
  await audit(me.id, id ? "banner.update" : "banner.create", "Banner", row.id, null, data);
  refreshAll();
  return done();
}

export async function deleteBannerAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const row = await prisma.banner.findUnique({ where: { id: str(f, "id") } });
  if (!row) return fail("not_found");
  await prisma.banner.delete({ where: { id: row.id } });
  await deleteStored(row.imageUrl);
  await audit(me.id, "banner.delete", "Banner", row.id, { title: row.title }, null);
  refreshAll();
  return done();
}

// ---------------------------------------------------------------- system

export async function saveSystemAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const num = (k: string, min: number, max: number) => { const n = Number(str(f, k)); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
  const email = str(f, "contact_email");
  const fb = str(f, "facebook_page_url");
  if (email && !z.email().safeParse(email).success) return fail("bad_email");
  if (fb && !/^https:\/\/(www\.|m\.)?(facebook|fb)\.com\//.test(fb)) return fail("bad_facebook");
  const commission = num("commission_default_percent", 0, 50), maxL = num("max_active_listings", 1, 10000), hv = num("high_value_new_account_taka", 0, 10_000_000), days = num("new_account_days", 0, 365);
  if (commission == null || maxL == null || hv == null || days == null) return fail("invalid");
  const values = {
    brand_name: str(f, "brand_name").slice(0, 40), brand_name_bn: str(f, "brand_name_bn").slice(0, 40),
    contact_email: email, contact_phone: str(f, "contact_phone").slice(0, 20), facebook_page_url: fb,
    commission_default_percent: commission, max_active_listings: Math.round(maxL), high_value_new_account_taka: Math.round(hv), new_account_days: Math.round(days),
    require_phone_verified_to_post: bool(f, "require_phone_verified_to_post"), maintenance_mode: bool(f, "maintenance_mode"),
  };
  const before: Record<string, unknown> = {};
  for (const k of Object.keys(values) as SettingKey[]) before[k] = await getSetting(k);
  for (const [k, v] of Object.entries(values)) await setSetting(k as SettingKey, v as never);
  await audit(me.id, "settings.update", "Setting", "system", before as never, values as never);
  refreshAll();
  return done();
}

/** API keys. Blank secret = keep the saved one; tick "clear" to remove a saved value. Values are encrypted at rest. */
export async function saveIntegrationsAction(_: FormState, f: FormData): Promise<FormState> {
  const me = await admin();
  if (!me) return fail("forbidden");
  const values: Partial<Record<IntegrationKey, string>> = {};
  const clear: IntegrationKey[] = [];
  for (const k of INTEGRATION_KEYS) {
    values[k] = str(f, k).slice(0, 500);
    if (bool(f, `clear_${k}`)) clear.push(k);
  }
  // mock payments are a local test switch only (env var), never from this form
  if (values.PAYMENT_PROVIDER && values.PAYMENT_PROVIDER !== "sslcommerz") return fail("invalid");
  if (values.SMS_PROVIDER && !["bulksmsbd", "console"].includes(values.SMS_PROVIDER)) return fail("invalid");
  if (values.EMAIL_PROVIDER && !["smtp", "resend", "console"].includes(values.EMAIL_PROVIDER)) return fail("invalid");
  await saveIntegrations(values, clear);
  // never log secret values, only which keys changed
  await audit(me.id, "integrations.update", "Setting", "integrations", null, { set: INTEGRATION_KEYS.filter((k) => values[k] && (!SECRET_KEYS.includes(k) || values[k])), cleared: clear });
  return done();
}
