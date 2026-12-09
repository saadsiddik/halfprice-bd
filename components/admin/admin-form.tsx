"use client";

import { useActionState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Loader2 } from "lucide-react";
import type { FormState } from "@/app/actions/cms";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A plain <form> posted to a server action, with "Saving… / Saved / error" feedback.
 * Inputs stay as normal named fields so the page can be a server component.
 */
export function AdminForm({ action, children, submit, className, testId, danger, multipart, resetOnSave }: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  children: ReactNode; submit?: string; className?: string; testId?: string; danger?: boolean; multipart?: boolean; resetOnSave?: boolean;
}) {
  const t = useTranslations("adminCms");
  const [state, run, pending] = useActionState(action, undefined);
  const missing = (state as { missing?: string[] } | undefined)?.missing;
  return (
    <form action={run} className={cn("space-y-3", className)} data-testid={testId} encType={multipart ? "multipart/form-data" : undefined}
      key={resetOnSave && state?.ok ? state.at : undefined}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" variant={danger ? "outline" : "default"} className={cn(danger && "text-danger")} disabled={pending} data-testid={testId ? `${testId}-save` : undefined}>
          {pending && <Loader2 className="animate-spin" />} {submit ?? t("save")}
        </Button>
        {state?.ok && !pending && <span className="flex items-center gap-1 text-sm font-medium text-success" role="status" data-testid="form-saved"><Check className="size-4" /> {t("saved")}</span>}
        {state?.ok === false && !pending && (
          <span className="text-sm font-medium text-danger" role="alert" data-testid="form-error">
            {t.has(`err_${state.error}`) ? t(`err_${state.error}`) : t("err_generic")}{missing?.length ? `: ${missing.join(", ")}` : ""}
          </span>
        )}
      </div>
    </form>
  );
}

/** Labelled field wrapper used across admin forms. */
export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cn("block text-sm font-semibold", className)}>
      {label}
      <div className="mt-1 font-normal">{children}</div>
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Check2({ name, label, defaultChecked, testId }: { name: string; label: string; defaultChecked?: boolean; testId?: string }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-[var(--brand)]" data-testid={testId} /> {label}
    </label>
  );
}
