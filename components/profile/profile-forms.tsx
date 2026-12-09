"use client";

import { useActionState, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, ExternalLink, FileCheck2, Mail, Phone, Trash2, Upload } from "lucide-react";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DevNote, Field, FormStatus, SubmitButton } from "@/components/forms/form-bits";
import { ScoreGainToast, useCelebrate } from "./celebrate";
import { Avatar } from "./avatar";
import { DIVISIONS } from "@/config/locations";
import {
  type ActionResult, changePasswordAction, markFacebookFollowAction, removeAvatarAction, sendEmailVerificationAction,
  sendPhoneOtpAction, submitIdDocAction, updateBasicsAction, updateFacebookAction, updateLanguageAction,
  updateLocationAction, uploadAvatarAction, verifyPhoneOtpAction,
} from "@/app/actions/profile";

const init: ActionResult = {};

function Celebrate({ state }: { state: ActionResult }) {
  const gain = useCelebrate(state);
  return <ScoreGainToast gain={gain} />;
}

// ---------------------------------------------------------------- basics
export function BasicsForm({ name, bio }: { name: string; bio: string }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(updateBasicsAction, init);
  const [len, setLen] = useState(bio.length);
  return (
    <form action={action} className="space-y-4">
      <Celebrate state={state} />
      <Field id="name" label={t("name")} error={state.fieldErrors?.name}>
        <Input id="name" name="name" defaultValue={name} autoComplete="name" aria-invalid={!!state.fieldErrors?.name} />
      </Field>
      <Field id="bio" label={t("bio")} error={state.fieldErrors?.bio} hint={t("bioHint", { count: len })}>
        <Textarea id="bio" name="bio" defaultValue={bio} maxLength={500} onChange={(e) => setLen(e.target.value.trim().length)} placeholder={t("bioPlaceholder")} />
      </Field>
      <div className="flex items-center gap-4">
        <SubmitButton>{t("save")}</SubmitButton>
        <FormStatus error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- avatar
export function AvatarForm({ avatarUrl, name }: { avatarUrl: string | null; name: string }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(uploadAvatarAction, init);
  const [removeState, removeAction] = useActionState(removeAvatarAction, init);
  // Local preview while uploading; dropped automatically once the server sends the new avatarUrl.
  const [preview, setPreview] = useState<{ url: string; base: string | null } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const shown = preview && preview.base === avatarUrl && !state.error ? preview.url : avatarUrl;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <Celebrate state={state} />
      <div className="relative">
        <Avatar src={shown} name={name} size={96} className="ring-4" />
        <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-sky text-white ring-4 ring-surface"><Camera className="size-4" /></span>
      </div>
      <form ref={formRef} action={action} className="space-y-2">
        <input
          id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setPreview({ url: URL.createObjectURL(f), base: avatarUrl });
            formRef.current?.requestSubmit();
          }}
        />
        <div className="flex flex-wrap gap-2">
          <label htmlFor="avatar" className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-sky px-5 text-sm font-semibold text-white shadow-[0_3px_0_#1f4fcc] active:translate-y-[3px] active:shadow-none">
            <Upload className="size-4" /> {avatarUrl ? t("changePhoto") : t("uploadPhoto")}
          </label>
          {avatarUrl && (
            <Button type="button" variant="outline" onClick={() => { setPreview(null); removeAction(); }}>
              <Trash2 /> {t("remove")}
            </Button>
          )}
        </div>
        <p className="text-xs text-muted">{t("photoHint")}</p>
        <FormStatus error={state.error ?? removeState.error} ok={state.ok} />
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- location
export function LocationForm({ division, district, area }: { division: string; district: string; area: string }) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const [state, action] = useActionState(updateLocationAction, init);
  const [div, setDiv] = useState(division);
  const districts = DIVISIONS.find((d) => d.en === div)?.districts ?? [];
  return (
    <form action={action} className="space-y-4">
      <Celebrate state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="division" label={t("division")}>
          <Select id="division" name="division" value={div} onChange={(e) => setDiv(e.target.value)} required>
            <option value="" disabled>{t("choose")}</option>
            {DIVISIONS.map((d) => <option key={d.en} value={d.en}>{locale === "bn" ? d.bn : d.en}</option>)}
          </Select>
        </Field>
        <Field id="district" label={t("district")} error={state.fieldErrors?.district}>
          <Select id="district" name="district" defaultValue={districts.some((x) => x.en === district) ? district : ""} key={div} required disabled={!div}>
            <option value="" disabled>{t("choose")}</option>
            {districts.map((d) => <option key={d.en} value={d.en}>{locale === "bn" ? d.bn : d.en}</option>)}
          </Select>
        </Field>
      </div>
      <Field id="area" label={t("area")} error={state.fieldErrors?.area} hint={t("areaHint")}>
        <Input id="area" name="area" defaultValue={area} maxLength={80} placeholder={t("areaPlaceholder")} />
      </Field>
      <div className="flex items-center gap-4">
        <SubmitButton>{t("save")}</SubmitButton>
        <FormStatus error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- phone
export function PhoneVerifyForm({ phone, verified, autoFocus }: { phone: string; verified: boolean; autoFocus?: boolean }) {
  const t = useTranslations("profile");
  const [sendState, sendAction] = useActionState(sendPhoneOtpAction, init);
  const [verifyState, verifyAction] = useActionState(verifyPhoneOtpAction, init);
  const [value, setValue] = useState(phone);
  const [editing, setEditing] = useState(!verified);
  const codeSent = sendState.stage === "code_sent" && verifyState.stage !== "verified";
  const done = verifyState.stage === "verified" || (verified && !editing);

  if (done) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Celebrate state={verifyState} />
        <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-4 py-2 text-sm font-semibold text-leaf"><Phone className="size-4" /> {value} · {t("verified")}</span>
        <Button variant="link" type="button" onClick={() => { setEditing(true); }}>{t("changeNumber")}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form action={sendAction} className="flex flex-wrap items-end gap-3">
        <Field id="phoneNumber" label={t("phone")} error={sendState.fieldErrors?.phone ?? verifyState.fieldErrors?.phone} className="min-w-56 flex-1">
          <Input id="phoneNumber" name="phone" inputMode="tel" placeholder="01XXXXXXXXX" value={value} onChange={(e) => setValue(e.target.value)} autoFocus={autoFocus} />
        </Field>
        <SubmitButton variant={codeSent ? "outline" : "default"}>{codeSent ? t("resendCode") : t("sendCode")}</SubmitButton>
      </form>
      <FormStatus error={sendState.error} />
      {codeSent && (
        <form action={verifyAction} className="space-y-3">
          <input type="hidden" name="phone" value={value} />
          {sendState.devCode && <DevNote>{t("smsTestMode")} <b className="font-display text-lg tracking-widest">{sendState.devCode}</b></DevNote>}
          <div className="flex flex-wrap items-end gap-3">
            <Field id="code" label={t("enterCode")} error={verifyState.fieldErrors?.code} hint={t("codeHint")} className="w-48">
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" className="text-center font-display text-xl tracking-[0.4em]" autoFocus />
            </Field>
            <SubmitButton variant="leaf">{t("verify")}</SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- email
export function EmailVerifyForm({ email, verified }: { email: string; verified: boolean }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(sendEmailVerificationAction, init);
  const [value, setValue] = useState(email);
  if (verified && value === email && !state.stage) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-4 py-2 text-sm font-semibold text-leaf"><Mail className="size-4" /> {email} · {t("verified")}</span>
        <Button variant="link" type="button" onClick={() => setValue("")}>{t("changeEmail")}</Button>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field id="emailAddress" label={t("email")} error={state.fieldErrors?.email} className="min-w-56 flex-1">
          <Input id="emailAddress" name="email" type="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} placeholder="you@example.com" />
        </Field>
        <SubmitButton variant={state.stage === "link_sent" ? "outline" : "default"}>{state.stage === "link_sent" ? t("resendLink") : t("sendLink")}</SubmitButton>
      </div>
      <FormStatus error={state.error} ok={state.stage === "link_sent"} okText={t("linkSent")} />
      {state.devLink && (
        <DevNote>
          {t("emailTestMode")}{" "}
          <a href={state.devLink} className="font-semibold underline">{t("openLink")}</a>
        </DevNote>
      )}
    </form>
  );
}

// ---------------------------------------------------------------- facebook
export function FacebookForm({ mode, facebookUrl, stepDone, pageUrl }: { mode: "connect" | "follow_click" | "off"; facebookUrl: string; stepDone: boolean; pageUrl: string }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(updateFacebookAction, init);
  const [followState, followAction] = useActionState(markFacebookFollowAction, init);

  if (mode === "follow_click") {
    const done = stepDone || followState.ok;
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Celebrate state={followState} />
        {done ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-4 py-2 text-sm font-semibold text-leaf">{t("followed")}</span>
        ) : (
          <Button
            variant="sky"
            onClick={() => { if (pageUrl) window.open(pageUrl, "_blank", "noopener"); followAction(); }}
          >
            <ExternalLink /> {t("followPage")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <Celebrate state={state} />
      <div className="flex flex-wrap items-end gap-3">
        <Field id="facebookUrl" label={t("facebookLink")} error={state.fieldErrors?.facebookUrl} hint={t("facebookHint")} className="min-w-56 flex-1">
          <Input id="facebookUrl" name="facebookUrl" defaultValue={facebookUrl} placeholder="https://facebook.com/yourname" inputMode="url" />
        </Field>
        <SubmitButton variant="sky">{t("save")}</SubmitButton>
      </div>
      <FormStatus error={state.error} ok={state.ok} />
    </form>
  );
}

// ---------------------------------------------------------------- ID document
export function IdDocForm({ status }: { status: "none" | "pending" | "verified" }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(submitIdDocAction, init);
  const formRef = useRef<HTMLFormElement>(null);
  const current = state.stage === "submitted" ? "pending" : status;

  if (current === "verified") {
    return <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-4 py-2 text-sm font-semibold text-leaf"><FileCheck2 className="size-4" /> {t("idVerified")}</span>;
  }
  return (
    <form ref={formRef} action={action} className="space-y-3">
      {current === "pending" && <p className="rounded-2xl bg-sun/15 px-4 py-3 text-sm font-medium">{t("idPending")}</p>}
      <input id="idDoc" name="idDoc" type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" onChange={() => formRef.current?.requestSubmit()} />
      <label htmlFor="idDoc" className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-sm font-semibold hover:border-foreground">
        <Upload className="size-4 text-grape" /> {current === "pending" ? t("idReplace") : t("idUpload")}
      </label>
      <p className="text-xs text-muted">{t("idHint")}</p>
      <FormStatus error={state.error} />
    </form>
  );
}

// ---------------------------------------------------------------- settings
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(changePasswordAction, init);
  return (
    <form action={action} className="max-w-md space-y-4" key={state.ts}>
      {hasPassword && (
        <Field id="currentPassword" label={t("currentPassword")} error={state.fieldErrors?.currentPassword}>
          <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" />
        </Field>
      )}
      <Field id="newPassword" label={t("newPassword")} error={state.fieldErrors?.newPassword} hint={t("passwordHint")}>
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" />
      </Field>
      <Field id="confirmPassword" label={t("confirmPassword")} error={state.fieldErrors?.confirmPassword}>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" />
      </Field>
      <div className="flex items-center gap-4">
        <SubmitButton variant="ink">{t("updatePassword")}</SubmitButton>
        <FormStatus error={state.error} ok={state.ok} okText={t("passwordUpdated")} />
      </div>
    </form>
  );
}

export function LanguageForm({ current }: { current: string }) {
  const t = useTranslations("profile");
  const [state, action] = useActionState(updateLanguageAction, init);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <Field id="locale" label={t("language")} className="w-56">
        <Select id="locale" name="locale" defaultValue={current}>
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
        </Select>
      </Field>
      <SubmitButton variant="outline">{t("save")}</SubmitButton>
      <FormStatus ok={state.ok} />
    </form>
  );
}
