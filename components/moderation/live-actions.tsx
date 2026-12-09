"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Ban, Loader2, TrendingDown } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { removeListingAction } from "@/app/actions/moderation";
import { ReviewPanel } from "./review-panel";

type Tier = { percent: number; color: string; name: string | null; nameBn: string | null };

export function LiveActions(props: { listingId: string; status: string; originalPrice: number; offerPrice: number; verifiedOriginalPrice: number | null; claimed: number; tiers: Tier[] }) {
  const t = useTranslations("moderation");
  const te = useTranslations("errors");
  const router = useRouter();
  const [open, setOpen] = useState<null | "tier" | "remove">(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const remove = () =>
    start(async () => {
      const r = await removeListingAction(props.listingId, reason);
      if (r.ok) { setOpen(null); router.refresh(); }
      else setError(r.fieldErrors?.reason ?? r.error);
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {props.status === "LIVE" && <Button size="sm" variant={open === "tier" ? "sky" : "outline"} onClick={() => setOpen(open === "tier" ? null : "tier")}><TrendingDown /> {t("changeTier")}</Button>}
        <Button size="sm" variant={open === "remove" ? "danger" : "ghost"} className={open === "remove" ? "" : "text-danger"} onClick={() => setOpen(open === "remove" ? null : "remove")}><Ban /> {t("remove")}</Button>
      </div>
      {open === "tier" && <ReviewPanel live listingId={props.listingId} claimed={props.claimed} originalPrice={props.originalPrice} offerPrice={props.offerPrice} verifiedOriginalPrice={props.verifiedOriginalPrice} tiers={props.tiers} nextId={null} />}
      {open === "remove" && (
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-danger/30 bg-danger/5 p-3 sm:flex-row">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("removeReason")} aria-label={t("removeReason")} maxLength={500} className="h-10" autoFocus />
          <Button size="sm" variant="danger" className="h-10" disabled={pending} onClick={remove}>{pending && <Loader2 className="animate-spin" />} {t("confirmRemove")}</Button>
        </div>
      )}
      {error && <p role="alert" className="text-xs font-medium text-danger">{te(error as never)}</p>}
    </div>
  );
}
