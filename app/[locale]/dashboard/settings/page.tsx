import { getTranslations } from "next-intl/server";
import { BellRing, KeyRound, Languages, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { SectionCard } from "@/components/profile/section-card";
import { LanguageForm, PasswordForm } from "@/components/profile/profile-forms";
import { NotificationPrefsForm, DeleteAccountForm } from "@/components/profile/settings-forms";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("settings") };
}

export default async function SettingsPage() {
  const session = await requireUser("/dashboard/settings");
  const t = await getTranslations("profile");
  const ts = await getTranslations("settingsX");
  const tp = await getTranslations("panel");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { passwordHash: true, locale: true, notifyEmail: true, notifySms: true, role: true } });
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
        <SectionCard id="notifications" icon={<BellRing />} color="#F26A00" title={ts("notifTitle")} description={ts("notifDesc")}>
          <NotificationPrefsForm email={user.notifyEmail} sms={user.notifySms} />
        </SectionCard>
        {user.role === "USER" && (
          <SectionCard id="delete" icon={<Trash2 />} color="#E5484D" title={ts("deleteTitle")} description={ts("deleteDesc")}>
            <DeleteAccountForm hasPassword={!!user.passwordHash} />
          </SectionCard>
        )}
      </div>
    </>
  );
}
