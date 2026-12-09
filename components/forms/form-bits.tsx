"use client";

import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function SubmitButton({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending && <Loader2 className="animate-spin" />} {children}
    </Button>
  );
}

export function Field({
  id, label, error, hint, children, className,
}: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  const te = useTranslations("errors");
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">{te(error as never)}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/** Top-of-form message: error (red) or saved (green). */
export function FormStatus({ error, ok, okText }: { error?: string; ok?: boolean; okText?: string }) {
  const te = useTranslations("errors");
  const tp = useTranslations("profile");
  if (error) return <p role="alert" className="rounded-2xl bg-danger/8 px-4 py-3 text-sm font-medium text-danger">{te(error as never)}</p>;
  if (ok) return <p role="status" className="flex items-center gap-2 text-sm font-semibold text-leaf"><CheckCircle2 className="size-4" /> {okText ?? tp("saved")}</p>;
  return null;
}

/** Yellow "test mode" note shown when no SMS/email gateway is configured yet. */
export function DevNote({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-sun bg-sun/15 px-4 py-3 text-sm">{children}</div>;
}
