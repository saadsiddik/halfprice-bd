"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { notificationPrefsAction, deleteAccountAction, type SettingsState } from "@/app/actions/settings";
import { SubmitButton } from "@/components/forms/form-bits";
import { Input } from "@/components/ui/input";

const init: SettingsState = {};

export function NotificationPrefsForm({ email, sms }: { email: boolean; sms: boolean }) {
  const t = useTranslations("settingsX");
  const [state, action] = useActionState(notificationPrefsAction, init);
  return (
    <form action={action} className="space-y-3" data-testid="notify-form">
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="notifyEmail" defaultChecked={email} className="mt-0.5 size-4 accent-[var(--brand)]" data-testid="pref-email" /><span><b>{t("emailTitle")}</b><span className="block text-muted">{t("emailDesc")}</span></span></label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="notifySms" defaultChecked={sms} className="mt-0.5 size-4 accent-[var(--brand)]" data-testid="pref-sms" /><span><b>{t("smsTitle")}</b><span className="block text-muted">{t("smsDesc")}</span></span></label>
      <p className="text-xs text-muted">{t("inAppNote")}</p>
      <div className="flex items-center gap-4">
        <SubmitButton variant="ink">{t("savePrefs")}</SubmitButton>
        {state.ok && <span className="text-sm font-medium text-success" role="status" data-testid="prefs-saved">{t("saved")}</span>}
        {state.error && <span className="text-sm font-medium text-danger" role="alert">{t("err_generic")}</span>}
      </div>
    </form>
  );
}

export function DeleteAccountForm({ hasPassword }: { hasPassword: boolean }) {
  const t = useTranslations("settingsX");
  const [state, action] = useActionState(deleteAccountAction, init);
  return (
    <form action={action} className="max-w-md space-y-3" data-testid="delete-form" key={state.ts}>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
        <li>{t("del1")}</li><li>{t("del2")}</li><li>{t("del3")}</li>
      </ul>
      {hasPassword && (
        <label className="block text-sm font-semibold">{t("password")}
          <Input name="password" type="password" autoComplete="current-password" className="mt-1" data-testid="del-password" />
        </label>
      )}
      <label className="block text-sm font-semibold">{t("typeDelete")}
        <Input name="confirm" autoComplete="off" className="mt-1" placeholder="DELETE" data-testid="del-confirm" />
      </label>
      <div className="flex items-center gap-4">
        <SubmitButton variant="outline" className="border-danger text-danger" data-testid="del-submit">{t("deleteBtn")}</SubmitButton>
        {state.error && <span className="text-sm font-medium text-danger" role="alert" data-testid="del-error">{t.has(`err_${state.error}`) ? t(`err_${state.error}`) : t("err_generic")}</span>}
      </div>
    </form>
  );
}
