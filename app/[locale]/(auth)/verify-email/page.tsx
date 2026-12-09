import { getTranslations, setRequestLocale } from "next-intl/server";
import { CircleCheckBig, CircleX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { EmailVerifyForm } from "@/components/profile/profile-forms";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { consumeEmailToken } from "@/lib/otp";
import { recalculateProfileScore } from "@/lib/score";
import { redirect } from "@/i18n/navigation";

export const metadata = { robots: { index: false } };

export default async function VerifyEmailPage({
  params, searchParams,
}: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { token } = await searchParams;
  const t = await getTranslations("auth");

  // Link from the email: works even when not logged in.
  if (token) {
    const res = await consumeEmailToken(token);
    let ok = false;
    if (res) {
      const updated = await prisma.user.updateMany({ where: { id: res.userId, email: res.email }, data: { emailVerifiedAt: new Date() } });
      ok = updated.count === 1;
      if (ok) await recalculateProfileScore(res.userId);
    }
    return (
      <AuthCard title={ok ? t("emailVerifiedTitle") : t("emailLinkInvalidTitle")} subtitle={ok ? t("emailVerifiedBody") : t("emailLinkInvalidBody")} accent={ok ? "#12A150" : "#E5383B"}>
        <div className="flex flex-col items-center gap-5">
          {ok ? <CircleCheckBig className="size-16 text-leaf" /> : <CircleX className="size-16 text-danger" />}
          <Link href={ok ? "/dashboard" : "/dashboard/profile#email"} className={buttonVariants({ size: "lg", className: "w-full" })}>
            {ok ? t("goDashboard") : t("sendNewLink")}
          </Link>
        </div>
      </AuthCard>
    );
  }

  const session = await getCurrentUser();
  if (!session) return redirect({ href: "/login?callbackUrl=%2Fverify-email", locale });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { email: true, emailVerifiedAt: true } });
  return (
    <AuthCard title={t("verifyEmailTitle")} subtitle={t("verifyEmailSubtitle")} accent="#E0337E">
      <EmailVerifyForm email={user.email ?? ""} verified={!!user.emailVerifiedAt} />
      <p className="mt-6 text-center text-sm">
        <Link href="/dashboard" className="font-semibold text-muted underline-offset-4 hover:text-foreground hover:underline">{t("skipForNow")}</Link>
      </p>
    </AuthCard>
  );
}
