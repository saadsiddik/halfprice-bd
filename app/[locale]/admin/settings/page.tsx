import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { integrationStatus, type IntegrationKey } from "@/lib/integrations";
import { PanelHeading } from "@/components/layout/panel-shell";
import { AdminForm, Field, Check2 } from "@/components/admin/admin-form";
import { Input, Select } from "@/components/ui/input";
import { saveSystemAction, saveIntegrationsAction } from "@/app/actions/cms";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("system") };
}

const GROUPS: { key: string; keys: IntegrationKey[] }[] = [
  { key: "sms", keys: ["SMS_PROVIDER", "BULKSMSBD_API_KEY", "BULKSMSBD_SENDER_ID"] },
  { key: "email", keys: ["EMAIL_PROVIDER", "EMAIL_FROM", "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "RESEND_API_KEY"] },
  { key: "payments", keys: ["PAYMENT_PROVIDER", "SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD", "SSLCOMMERZ_SANDBOX", "MANUAL_PAYMENT_NUMBERS"] },
];
const CHOICES: Partial<Record<IntegrationKey, string[]>> = {
  SMS_PROVIDER: ["", "bulksmsbd", "console"],
  EMAIL_PROVIDER: ["", "smtp", "resend", "console"],
  PAYMENT_PROVIDER: ["", "sslcommerz"],
  SMTP_SECURE: ["", "true", "false"],
  SSLCOMMERZ_SANDBOX: ["", "true", "false"],
};

/** Brand, contact, posting rules, commission, maintenance mode, and encrypted API keys. */
export default async function AdminSettings() {
  await requireRole(["ADMIN"], "/admin/settings");
  const t = await getTranslations("adminCms");
  const tp = await getTranslations("panel");
  const [s, status] = await Promise.all([
    getSettings(["brand_name", "brand_name_bn", "contact_email", "contact_phone", "facebook_page_url", "commission_default_percent", "max_active_listings", "high_value_new_account_taka", "new_account_days", "require_phone_verified_to_post", "maintenance_mode"]),
    integrationStatus(),
  ]);
  const envMock = process.env.PAYMENT_PROVIDER === "mock";

  return (
    <div className="space-y-6">
      <PanelHeading title={tp("system")} subtitle={t("systemSubtitle")} />
      {s.maintenance_mode && <p className="card border-sun bg-sun/15 p-4 text-sm font-semibold" data-testid="maint-on">{t("maintOn")}</p>}

      <AdminForm action={saveSystemAction} className="space-y-6" testId="system-form">
        <section className="card space-y-3 p-5">
          <h2 className="font-display text-lg font-extrabold">{t("brandContact")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t("brandEn")} hint={t("brandHint")}><Input name="brand_name" defaultValue={s.brand_name} maxLength={40} data-testid="brand-en" /></Field>
            <Field label={t("brandBn")}><Input name="brand_name_bn" defaultValue={s.brand_name_bn} maxLength={40} /></Field>
            <Field label={t("contactEmail")}><Input type="email" name="contact_email" defaultValue={s.contact_email} /></Field>
            <Field label={t("contactPhone")}><Input name="contact_phone" defaultValue={s.contact_phone} maxLength={20} data-testid="contact-phone" /></Field>
            <Field label={t("fbPage")} className="md:col-span-2"><Input name="facebook_page_url" defaultValue={s.facebook_page_url} placeholder="https://facebook.com/yourpage" /></Field>
          </div>
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="font-display text-lg font-extrabold">{t("rules")}</h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Field label={t("commissionDefault")} hint={t("commissionHint")}><Input type="number" name="commission_default_percent" min={0} max={50} step="0.5" defaultValue={s.commission_default_percent} /></Field>
            <Field label={t("maxListings")}><Input type="number" name="max_active_listings" min={1} defaultValue={s.max_active_listings} /></Field>
            <Field label={t("highValue")} hint={t("highValueHint")}><Input type="number" name="high_value_new_account_taka" min={0} defaultValue={s.high_value_new_account_taka} /></Field>
            <Field label={t("newDays")}><Input type="number" name="new_account_days" min={0} max={365} defaultValue={s.new_account_days} /></Field>
          </div>
          <Check2 name="require_phone_verified_to_post" label={t("requirePhone")} defaultChecked={s.require_phone_verified_to_post} />
        </section>
        <section className="card space-y-2 border-danger/30 p-5">
          <h2 className="font-display text-lg font-extrabold">{t("maintenance")}</h2>
          <p className="text-sm text-muted">{t("maintHint")}</p>
          <Check2 name="maintenance_mode" label={t("maintToggle")} defaultChecked={s.maintenance_mode} testId="maint-toggle" />
        </section>
      </AdminForm>

      <AdminForm action={saveIntegrationsAction} className="space-y-6" testId="integrations-form" submit={t("saveKeys")}>
        <section className="card space-y-2 p-5">
          <h2 className="font-display text-lg font-extrabold">{t("integrations")}</h2>
          <p className="text-sm text-muted">{t("integrationsHint")}</p>
          {envMock && <p className="rounded-xl bg-sun/15 p-3 text-sm" data-testid="mock-warn">{t("mockWarn")}</p>}
        </section>
        {GROUPS.map((g) => (
          <section key={g.key} className="card space-y-3 p-5">
            <h3 className="font-bold">{t(`int_${g.key}`)}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              {g.keys.map((k) => {
                const st = status.find((x) => x.key === k)!;
                const hint = st.saved ? t("savedHere") : st.fromEnv ? t("fromEnv") : t("notSet");
                return (
                  <div key={k} className="space-y-1">
                    <Field label={k} hint={hint}>
                      {CHOICES[k] ? (
                        <Select name={k} defaultValue={st.saved ? st.value : ""}>{CHOICES[k]!.map((c) => <option key={c} value={c}>{c || t("useEnv")}</option>)}</Select>
                      ) : st.secret ? (
                        <Input name={k} type="password" autoComplete="new-password" placeholder={st.saved ? "••••••••  " + t("keepSecret") : ""} data-testid={`int-${k}`} />
                      ) : (
                        <Input name={k} defaultValue={st.saved ? st.value : ""} placeholder={st.fromEnv && !st.saved ? st.value : ""} data-testid={`int-${k}`} />
                      )}
                    </Field>
                    {st.saved && <Check2 name={`clear_${k}`} label={t("clearSaved")} />}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </AdminForm>
    </div>
  );
}
