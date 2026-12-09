import { getTranslations } from "next-intl/server";
import { KeyRound, Languages } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { SectionCard } from "@/components/profile/section-card";
import { LanguageForm, PasswordForm } from "@/components/profile/profile-forms";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("settings") };
}

export default async function SettingsPage() {
  const session = await requireUser("/dashboard/settings");
  const t = await getTranslations("profile");
  const tp = await getTranslations("panel");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { passwordHash: true, locale: true } });
  return (
    <>
      <PanelHeading title={tp("settings")} />
      <div className="grid gap-5">
        <SectionCard id="password" icon={<KeyRound />} color="#16151F" title={t("passwordTitle")} description={t("passwordDesc")}>
          <PasswordForm hasPassword={!!user.passwordHash} />
        </SectionCard>
        <SectionCard id="language" icon={<Languages />} color="#2F6BFF" title={t("languageTitle")} description={t("languageDesc")}>
          <LanguageForm current={user.locale} />
        </SectionCard>
      </div>
    </>
  );
}
