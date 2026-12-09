import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { registerAction } from "@/app/actions/auth";
import { googleEnabled } from "@/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("registerTitle"), robots: { index: false } };
}

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");

  return (
    <AuthCard title={t("registerTitle")} subtitle={t("registerSubtitle")}>
      {googleEnabled && <GoogleButton label={t("google")} orLabel={t("or")} callbackUrl="/dashboard" />}
      <AuthForm
        action={registerAction}
        submitLabel={t("submitRegister")}
        fields={[
          { name: "name", autoComplete: "name" },
          { name: "identifier", autoComplete: "username", hint: t("identifierHint") },
          { name: "password", type: "password", autoComplete: "new-password", hint: t("passwordHint") },
          { name: "confirmPassword", type: "password", autoComplete: "new-password" },
        ]}
      />
      <p className="mt-6 text-center text-sm text-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">{t("submitLogin")}</Link>
      </p>
    </AuthCard>
  );
}
