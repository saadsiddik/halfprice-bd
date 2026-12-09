"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { handleReportAction } from "@/app/actions/report";
import type { ReportAction } from "@/lib/reports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ReportActions({ reportId, hasListing, canSuspend }: { reportId: string; hasListing: boolean; canSuspend: boolean }) {
  const t = useTranslations("reports");
  const router = useRouter();
  const [act, setAct] = useState<ReportAction | null>(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const actions: ReportAction[] = ["dismiss", ...(hasListing ? (["remove_listing"] as const) : []), "warn", ...(canSuspend ? (["suspend_7", "suspend_30"] as const) : [])];
  const run = (a: ReportAction, n: string) => start(async () => {
    const r = await handleReportAction(reportId, a, n);
    if (r.ok) router.refresh(); else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
  });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a} size="sm" variant={a === "dismiss" ? "outline" : a === "warn" ? "default" : "outline"} className={a.startsWith("suspend") || a === "remove_listing" ? "text-danger" : undefined}
            disabled={pending} data-testid={`ra-${a}`} onClick={() => (a === "dismiss" ? run(a, "") : setAct(act === a ? null : a))}>
            {t(`a_${a}`)}
          </Button>
        ))}
      </div>
      {act && (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(act, note); }}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("reasonPh")} className="h-9 min-w-0 flex-1" maxLength={500} data-testid="ra-reason" />
          <Button size="sm" type="submit" disabled={pending || note.trim().length < 5} data-testid="ra-confirm">{pending && <Loader2 className="animate-spin" />} {t(`a_${act}`)}</Button>
        </form>
      )}
      {err && <p className="text-sm text-danger" role="alert">{err}</p>}
    </div>
  );
}
