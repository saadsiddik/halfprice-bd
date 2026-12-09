"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { adminUserAction, payoutAction, markRefundedAction, addModeratorAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Field = "reason" | "days" | "reference" | "note";
type Target =
  | { kind: "user"; id: string; payload: Record<string, unknown> }
  | { kind: "payout"; id: string; payload: { status: "approved" | "paid" | "rejected" } }
  | { kind: "refund"; id: string };

/**
 * One admin button. With fields it opens a small inline form (reason, days, reference…)
 * and asks before running. Errors are shown from the "adminX" namespace.
 */
export function AdminAction({ target, label, fields = [], danger, testId, confirm }: { target: Target; label: string; fields?: Field[]; danger?: boolean; testId: string; confirm?: boolean }) {
  const t = useTranslations("adminX");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<Field, string>>({ reason: "", days: "7", reference: "", note: "" });
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();

  const run = () => start(async () => {
    setErr(undefined);
    let r;
    if (target.kind === "user") r = await adminUserAction(target.id, { ...target.payload, reason: v.reason, days: v.days });
    else if (target.kind === "payout") r = await payoutAction(target.id, { ...target.payload, note: v.note || v.reason, reference: v.reference });
    else r = await markRefundedAction(target.id, v.reference);
    if (r.ok) { setOpen(false); router.refresh(); }
    else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
  });
  const needsForm = fields.length > 0 || confirm;

  return (
    <div className={cn(open && "basis-full")}>
      <Button size="sm" variant={danger ? "outline" : "default"} className={cn(danger && "text-danger")} disabled={pending}
        data-testid={testId} onClick={() => (needsForm ? setOpen(!open) : run())}>
        {pending && !open && <Loader2 className="animate-spin" />} {label}
      </Button>
      {open && (
        <form className="mt-2 space-y-2 rounded-2xl bg-background p-3" onSubmit={(e) => { e.preventDefault(); run(); }}>
          {fields.includes("days") && (
            <label className="block text-sm font-semibold">{t("days")}
              <Input type="number" min={1} max={365} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} data-testid={`${testId}-days`} className="mt-1 w-28" />
            </label>
          )}
          {fields.includes("reference") && (
            <label className="block text-sm font-semibold">{t("reference")}
              <Input value={v.reference} maxLength={80} onChange={(e) => setV({ ...v, reference: e.target.value })} placeholder={t("referencePh")} data-testid={`${testId}-ref`} className="mt-1" />
            </label>
          )}
          {(fields.includes("reason") || fields.includes("note")) && (
            <label className="block text-sm font-semibold">{t(fields.includes("reason") ? "reason" : "note")}
              <Textarea rows={2} maxLength={500} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} data-testid={`${testId}-reason`} className="mt-1" />
            </label>
          )}
          {confirm && !fields.length && <p className="text-sm">{t("sure")}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant={danger ? "outline" : "default"} className={cn(danger && "text-danger")} disabled={pending} data-testid={`${testId}-go`}>{pending && <Loader2 className="animate-spin" />} {label}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
          </div>
        </form>
      )}
      {err && <p className="mt-1 text-sm font-medium text-danger" role="alert" data-testid="admin-error">{err}</p>}
    </div>
  );
}

export function AddModerator() {
  const t = useTranslations("adminX");
  const router = useRouter();
  const [id, setId] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  return (
    <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await addModeratorAction(id);
        if (r.ok) { setId(""); setMsg({ ok: true, text: t("modAdded") }); router.refresh(); }
        else setMsg({ ok: false, text: t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic") });
      });
    }}>
      <label className="grow text-sm font-semibold">{t("addModLabel")}
        <Input value={id} onChange={(e) => setId(e.target.value)} placeholder={t("addModPh")} className="mt-1" data-testid="addmod-input" required />
      </label>
      <Button type="submit" disabled={pending} data-testid="addmod-submit">{pending && <Loader2 className="animate-spin" />} {t("addMod")}</Button>
      {msg && <p className={cn("basis-full text-sm font-medium", msg.ok ? "text-success" : "text-danger")} role="status" data-testid="addmod-msg">{msg.text}</p>}
    </form>
  );
}
