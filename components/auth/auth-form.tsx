"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { AuthFormState } from "@/app/actions/auth";

type Field = { name: string; type?: string; autoComplete?: string; hint?: string };

export function AuthForm({
  action, fields, submitLabel, callbackUrl,
}: {
  action: (s: AuthFormState, f: FormData) => Promise<AuthFormState>;
  fields: Field[];
  submitLabel: string;
  callbackUrl?: string;
}) {
  const t = useTranslations("auth");
  const te = useTranslations("errors");
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}
      {state.error && (
        <p role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {t(state.error as never)}
        </p>
      )}
      {fields.map((f) => {
        const err = state.fieldErrors?.[f.name];
        return (
          <div key={f.name} className="space-y-1.5">
            <Label htmlFor={f.name}>{t(f.name as never)}</Label>
            <Input
              id={f.name}
              name={f.name}
              type={f.type ?? "text"}
              autoComplete={f.autoComplete}
              defaultValue={state.values?.[f.name]}
              aria-invalid={!!err}
              aria-describedby={err ? `${f.name}-error` : f.hint ? `${f.name}-hint` : undefined}
              required
            />
            {err ? (
              <p id={`${f.name}-error`} className="text-xs text-danger">{te(err as never)}</p>
            ) : f.hint ? (
              <p id={`${f.name}-hint`} className="text-xs text-muted">{f.hint}</p>
            ) : null}
          </div>
        );
      })}
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}
