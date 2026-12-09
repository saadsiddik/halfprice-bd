import { getTranslations, setRequestLocale } from "next-intl/server";
import { Wrench } from "lucide-react";
import { getSettings } from "@/lib/settings";

export const metadata = { robots: { index: false } };

export default async function MaintenancePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("maintenance");
  const s = await getSettings(["contact_email", "contact_phone"]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center" data-testid="maintenance">
      <span className="icon-tile size-16" style={{ ["--c" as string]: "var(--tangerine)" }}><Wrench className="size-8" /></span>
      <h1 className="mt-5 font-display text-3xl font-black">{t("title")}</h1>
      <p className="mt-3 text-muted">{t("body")}</p>
      {(s.contact_email || s.contact_phone) && <p className="mt-6 text-sm">{t("contact")} {[s.contact_phone, s.contact_email].filter(Boolean).join(" · ")}</p>}
    </div>
  );
}
