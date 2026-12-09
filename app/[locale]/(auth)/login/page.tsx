import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { loginAction } from "@/app/actions/auth";
import { googleEnabled } from "@/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("loginTitle"), robots: { index: false } };
}

export default async function LoginPage({
  params, searchParams,
}: { params: Promise<{ locale: string }>; searchParams: Promise<{ callbackUrl?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { callbackUrl } = await searchParams;
  const t = await getTranslations("auth");
  const cb = callbackUrl ?? "/dashboard";

  return (
    <AuthCard title={t("loginTitle")} subtitle={t("loginSubtitle")}>
      {googleEnabled && <GoogleButton label={t("google")} orLabel={t("or")} callbackUrl={cb} />}
      <AuthForm
        action={loginAction}
        callbackUrl={cb}
        submitLabel={t("submitLogin")}
        fields={[
          { name: "identifier", autoComplete: "username", hint: t("identifierHint") },
          { name: "password", type: "password", autoComplete: "current-password" },
        ]}
      />
      <p className="mt-6 text-center text-sm text-muted">
        {t("noAccount")}{" "}
        <Link href={callbackUrl ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/register"} className="font-semibold text-foreground underline-offset-4 hover:underline">
          {t("submitRegister")}
        </Link>
      </p>
    </AuthCard>
  );
}
