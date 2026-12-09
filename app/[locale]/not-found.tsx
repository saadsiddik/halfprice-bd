import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <p className="font-display text-7xl font-black text-tier-70 animate-drop-in">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold">{t("title")}</h1>
      <p className="mt-2 text-muted">{t("body")}</p>
      <Link href="/" className={buttonVariants({ className: "mt-8" })}>{t("back")}</Link>
    </div>
  );
}
