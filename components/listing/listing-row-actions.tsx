"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Copy, Loader2, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { deleteListingAction, pauseListingAction, resumeListingAction } from "@/app/actions/listing";

export function ListingRowActions({ id, status }: { id: string; status: string }) {
  const t = useTranslations("listing");
  const te = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState(false);

  const run = (fn: () => Promise<{ ok?: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else router.refresh();
    });

  const editable = status !== "REMOVED";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {editable && <Link href={`/dashboard/listings/${id}/edit`} className={buttonVariants({ size: "sm", variant: "outline" })}><Pencil /> {t("edit")}</Link>}
      {status === "LIVE" && <Button size="sm" variant="soft" disabled={pending} onClick={() => run(() => pauseListingAction(id))}><Pause /> {t("pause")}</Button>}
      {status === "PAUSED" && <Button size="sm" variant="leaf" disabled={pending} onClick={() => run(() => resumeListingAction(id))}><Play /> {t("resume")}</Button>}
      <Link href={`/dashboard/listings/new?from=${id}`} className={buttonVariants({ size: "sm", variant: "ghost" })}><Copy /> {t("duplicate")}</Link>
      {status !== "REMOVED" && (confirm ? (
        <span className="inline-flex items-center gap-1">
          <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => deleteListingAction(id))}>{pending ? <Loader2 className="animate-spin" /> : <Trash2 />} {t("confirmDelete")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>{t("cancel")}</Button>
        </span>
      ) : (
        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setConfirm(true)}><Trash2 /> {t("delete")}</Button>
      ))}
      {error && <span role="alert" className="text-xs font-medium text-danger">{te(error as never)}</span>}
    </div>
  );
}
