import "server-only";
import { prisma } from "@/lib/prisma";

export type FacebookMode = "connect" | "follow_click" | "off";
export type Localized = { en: string; bn: string };
export type FlashSale = { titleEn: string; titleBn: string; endsAt: string | null; listingIds: string[] };

/** Every admin-editable setting with its default. Stored as JSON in the Setting table (one row per key). */
export const SETTING_DEFAULTS = {
  facebook_step_mode: "connect" as FacebookMode,
  facebook_page_url: "",
  require_phone_verified_to_post: true,
  maintenance_mode: false,
  commission_default_percent: 0,
  // brand + contact
  brand_name: "",
  brand_name_bn: "",
  contact_email: "",
  contact_phone: "",
  // posting rules / fraud flags
  max_active_listings: 50,
  high_value_new_account_taka: 20000,
  new_account_days: 7,
  // marketing / CMS
  hero_title: { en: "", bn: "" } as Localized,
  hero_subtitle: { en: "", bn: "" } as Localized,
  featured_listing_ids: [] as string[],
  deal_of_day_id: "",
  flash_sale: { titleEn: "", titleBn: "", endsAt: null, listingIds: [] } as FlashSale,
  page_about: { en: "", bn: "" } as Localized,
  page_help: { en: "", bn: "" } as Localized,
  page_terms: { en: "", bn: "" } as Localized,
  page_privacy: { en: "", bn: "" } as Localized,
  page_how: { en: "", bn: "" } as Localized,
};
export type Settings = typeof SETTING_DEFAULTS;
export type SettingKey = keyof Settings;

// Small in-process cache: settings are read on most pages and change rarely.
const TTL = 15_000;
// Kept on globalThis: proxy.ts is bundled separately but runs in the same Node process,
// so both share one cache and a saved change (e.g. maintenance mode) applies everywhere at once.
const g = globalThis as unknown as { __hpSettings?: Map<string, { v: unknown; at: number }> };
const cache = (g.__hpSettings ??= new Map());

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.v as Settings[K];
  const row = await prisma.setting.findUnique({ where: { key } });
  const v = (row?.value as Settings[K] | undefined) ?? SETTING_DEFAULTS[key];
  cache.set(key, { v, at: Date.now() });
  return v;
}

export async function getSettings<K extends SettingKey>(keys: K[]): Promise<Pick<Settings, K>> {
  const vals = await Promise.all(keys.map((k) => getSetting(k)));
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]])) as unknown as Pick<Settings, K>;
}

export async function setSetting<K extends SettingKey>(key: K, value: Settings[K]) {
  await prisma.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
  cache.delete(key);
}

export function clearSettingsCache() {
  cache.clear();
}
