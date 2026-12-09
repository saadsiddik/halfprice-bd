import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { PhoneVerifyForm } from "@/components/profile/profile-forms";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const metadata = { robots: { index: false } };

export default async function VerifyPhonePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await requireUser("/verify-phone");
  const t = await getTranslations("auth");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { phone: true, phoneVerifiedAt: true } });
  return (
    <AuthCard title={t("verifyPhoneTitle")} subtitle={t("verifyPhoneSubtitle")} accent="#12A150">
      <PhoneVerifyForm phone={user.phone ?? ""} verified={!!user.phoneVerifiedAt} autoFocus />
      <p className="mt-6 text-center text-sm">
        <Link href="/dashboard" className="font-semibold text-muted underline-offset-4 hover:text-foreground hover:underline">{t("skipForNow")}</Link>
      </p>
    </AuthCard>
  );
}
