import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShieldX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { robots: { index: false } };

export default async function ForbiddenPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("forbidden");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <ShieldX className="size-16 text-tier-70 animate-drop-in" />
      <h1 className="mt-4 font-display text-2xl font-bold">{t("title")}</h1>
      <p className="mt-2 text-muted">{t("body")}</p>
      <Link href="/" className={buttonVariants({ className: "mt-8" })}>{t("back")}</Link>
    </div>
  );
}
