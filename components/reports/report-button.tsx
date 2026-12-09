"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Flag, Loader2, X } from "lucide-react";
import { submitReportAction } from "@/app/actions/report";
import { REPORT_REASONS, type ReportReason } from "@/lib/reports";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** "Report" link + dialog. Guests are sent to login and come back to the same page. */
export function ReportButton({ listingId, userId, loginHref, className }: { listingId?: string; userId?: string; loginHref?: string; className?: string }) {
  const t = useTranslations("reports");
  const dlg = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason>();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  const trigger = cn("inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-danger", className);

  if (loginHref) return <a href={loginHref} className={trigger} data-testid="report-open"><Flag className="size-4" /> {t(listingId ? "reportListing" : "reportUser")}</a>;

  return (
    <>
      <button type="button" className={trigger} onClick={() => { setMsg(undefined); dlg.current?.showModal(); }} data-testid="report-open">
        <Flag className="size-4" /> {t(listingId ? "reportListing" : "reportUser")}
      </button>
      <dialog ref={dlg} className="m-auto w-[min(92vw,440px)] rounded-3xl border border-border bg-white p-0 text-foreground shadow-2xl backdrop:bg-black/30" data-testid="report-dialog">
        <form method="dialog" className="space-y-4 p-6" onSubmit={(e) => {
          e.preventDefault();
          if (!reason) return;
          start(async () => {
            const r = await submitReportAction({ listingId, userId, reason, note });
            if (r.ok) { setMsg({ ok: true, text: t("thanks") }); setReason(undefined); setNote(""); }
            else setMsg({ ok: false, text: t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic") });
          });
        }}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-xl font-extrabold">{t(listingId ? "reportListing" : "reportUser")}</h2>
            <button type="button" onClick={() => dlg.current?.close()} className="rounded-full p-1 hover:bg-background" aria-label={t("close")}><X className="size-5" /></button>
          </div>
          {msg?.ok ? <p className="rounded-2xl bg-leaf/10 p-4 text-sm" role="status" data-testid="report-done">{msg.text}</p> : (
            <>
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm text-muted">{t("why")}</legend>
                {REPORT_REASONS.map((r) => (
                  <label key={r} className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition", reason === r ? "border-foreground bg-foreground/[0.03]" : "border-border hover:border-border-strong")}>
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--brand)]" data-testid={`report-reason-${r}`} />
                    {t(`r_${r}`)}
                  </label>
                ))}
              </fieldset>
              <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder={t("notePh")} aria-label={t("note")} data-testid="report-note" />
              {msg && <p className="text-sm text-danger" role="alert">{msg.text}</p>}
              <Button type="submit" className="w-full" disabled={!reason || pending} data-testid="report-submit">{pending && <Loader2 className="animate-spin" />} {t("send")}</Button>
            </>
          )}
        </form>
      </dialog>
    </>
  );
}
