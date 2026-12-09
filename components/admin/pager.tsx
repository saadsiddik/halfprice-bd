import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/** Previous / next links that keep the current filters. */
export async function Pager({ page, pages, sp, base = "" }: { page: number; pages: number; sp: Record<string, string | undefined>; base?: string }) {
  if (pages <= 1) return null;
  const t = await getTranslations("adminX");
  const qs = (p: number) => "?" + new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v) as [string, string][]), page: String(p) }).toString();
  return (
    <nav className="mt-4 flex items-center justify-between text-sm" aria-label={t("pages")}>
      {page > 1 ? <Link href={`${base}${qs(page - 1)}`} className="rounded-full border border-border px-4 py-2 font-semibold">← {t("prev")}</Link> : <span />}
      <span className="text-muted">{t("pageOf", { page, pages })}</span>
      {page < pages ? <Link href={`${base}${qs(page + 1)}`} className="rounded-full border border-border px-4 py-2 font-semibold">{t("next")} →</Link> : <span />}
    </nav>
  );
}
