import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/session";

export const metadata = { robots: { index: false } };

/** Placeholder — email verification is built in Phase 2. */
export default async function VerifyEmailPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireUser("/verify-email");
  const t = await getTranslations("auth");
  const tn = await getTranslations("nav");
  return (
    <AuthCard title={t("verifyEmailTitle")} subtitle={t("verifyComingSoon")}>
      <Link href="/dashboard" className={buttonVariants({ className: "w-full", size: "lg" })}>{tn("dashboard")}</Link>
    </AuthCard>
  );
}
