import { z } from "zod";

/**
 * Browse/search query shared by /search, /deals/[tier] and /category/[slug].
 * Parsed from the URL on the server; the load-more action re-validates it.
 */
export const SORTS = ["recommended", "newest", "discount", "price_asc"] as const;
export type Sort = (typeof SORTS)[number];
export const CONDITIONS = ["new", "used", "refurbished"] as const;

const money = z.coerce.number().int().min(0).max(100_000_000).optional().catch(undefined);

export const dealQuerySchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  tier: z.coerce.number().int().min(1).max(99).optional().catch(undefined),
  /** category slug (main or sub) */
  category: z.string().max(80).regex(/^[a-z0-9-]+$/).optional().catch(undefined),
  division: z.string().max(40).optional().catch(undefined),
  district: z.string().max(40).optional().catch(undefined),
  condition: z.enum(CONDITIONS).optional().catch(undefined),
  min: money,
  max: money,
  sort: z.enum(SORTS).default("recommended").catch("recommended"),
  /** attribute filters: a_<attributeId>=value (select / text), n_<attributeId>_min / _max (number) */
  attrs: z.record(z.string().max(40), z.string().max(80)).default({}).catch({}),
});
export type DealQuery = z.infer<typeof dealQuerySchema>;

/** URLSearchParams-like record → DealQuery. Unknown keys are ignored. */
export function parseDealQuery(sp: Record<string, string | string[] | undefined>): DealQuery {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val && /^(a_[a-z0-9]{8,40}|n_[a-z0-9]{8,40}_(min|max))$/.test(k)) attrs[k] = val;
  }
  return dealQuerySchema.parse({
    q: one("q"), tier: one("tier"), category: one("category"), division: one("division"), district: one("district"),
    condition: one("condition"), min: one("min"), max: one("max"), sort: one("sort"), attrs,
  });
}

/** DealQuery → query string (drops defaults and empties). `omit` removes keys fixed by the page (e.g. tier on /deals/60). */
export function dealQueryString(q: Partial<DealQuery>, omit: string[] = []) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (k === "attrs" || omit.includes(k) || v === undefined || v === "" || (k === "sort" && v === "recommended")) continue;
    p.set(k, String(v));
  }
  for (const [k, v] of Object.entries(q.attrs ?? {})) if (v) p.set(k, v);
  return p.toString();
}
