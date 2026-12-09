"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2, MessageSquareWarning, SkipForward, TrendingDown, XCircle } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TierTag } from "@/components/ui/tier-tag";
import { allowedTiers, realDiscount } from "@/lib/discount";
import { cn, formatNumber, formatPrice } from "@/lib/utils";
import {
  approveListingAction, approveWithTierAction, changeLiveTierAction, rejectListingAction, requestChangesAction, type ModResult,
} from "@/app/actions/moderation";

type Tier = { percent: number; color: string; name: string | null; nameBn: string | null };
type Mode = null | "tier" | "changes" | "reject";
const REASONS = ["fake_discount", "wrong_price_proof", "poor_photos", "wrong_category", "prohibited_item", "expired_stock", "duplicate", "other"] as const;

/**
 * Decision panel. Pending listings: approve · approve with new tier · request changes · reject.
 * Live listings (`live`): change tier only. Shortcuts: A approve, T tier, R reject, N next.
 */
export function ReviewPanel({
  listingId, claimed, originalPrice, offerPrice, verifiedOriginalPrice, tiers, nextId, live = false,
}: {
  listingId: string; claimed: number; originalPrice: number; offerPrice: number; verifiedOriginalPrice: number | null;
  tiers: Tier[]; nextId: string | null; live?: boolean;
}) {
  const t = useTranslations("moderation");
  const te = useTranslations("errors");
  const locale = useLocale();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(live ? "tier" : null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ModResult>({});
  const [tierPercent, setTierPercent] = useState<number | null>(null);
  const [verified, setVerified] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [note, setNote] = useState("");

  const base = Number(verified) || verifiedOriginalPrice || originalPrice;
  const real = realDiscount(base, offerPrice);
  const allowed = allowedTiers(tiers, real);

  const after = (r: ModResult) => {
    setResult(r);
    if (r.ok) {
      if (live) router.refresh();
      else router.push(r.nextId ? `/moderator/review/${r.nextId}` : "/moderator?done=1");
    }
  };
  const approve = () => start(async () => after(await approveListingAction(listingId)));
  const submitTier = () =>
    start(async () => {
      const input = { tierPercent: tierPercent ?? 0, verifiedOriginalPrice: verified, reason };
      after(await (live ? changeLiveTierAction(listingId, input) : approveWithTierAction(listingId, input)));
    });
  const submitChanges = () => start(async () => after(await requestChangesAction(listingId, message)));
  const submitReject = () => start(async () => after(await rejectListingAction(listingId, rejectReason, note)));

  // keyboard shortcuts (ignored while typing)
  useEffect(() => {
    if (live) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === "a") { e.preventDefault(); approve(); }
      else if (k === "t") { e.preventDefault(); setMode("tier"); }
      else if (k === "r") { e.preventDefault(); setMode("reject"); }
      else if (k === "n" && nextId) { e.preventDefault(); router.push(`/moderator/review/${nextId}`); }
      else if (k === "escape") setMode(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, nextId, listingId]);

  const fe = result.fieldErrors ?? {};
  const err = (k: string) => (fe[k] ? <p className="text-xs font-medium text-danger">{te(fe[k] as never)}</p> : null);
  const kbd = (k: string) => <kbd className="ml-1 hidden rounded-md border border-current/30 px-1.5 text-[10px] font-bold opacity-70 sm:inline">{k}</kbd>;

  return (
    <div className="space-y-4">
      {result.error && <p role="alert" className="rounded-2xl bg-danger/8 px-4 py-3 text-sm font-medium text-danger">{te(result.error as never)}</p>}

      {!live && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="leaf" size="lg" onClick={approve} disabled={pending} className="col-span-2" data-testid="approve">
            {pending && mode === null ? <Loader2 className="animate-spin" /> : <Check />} {t("approveAsClaimed", { p: formatNumber(claimed, locale) })} {kbd("A")}
          </Button>
          <Button variant={mode === "tier" ? "sky" : "outline"} onClick={() => setMode(mode === "tier" ? null : "tier")} data-testid="mode-tier"><TrendingDown /> {t("newTier")} {kbd("T")}</Button>
          <Button variant={mode === "changes" ? "sun" : "outline"} onClick={() => setMode(mode === "changes" ? null : "changes")} data-testid="mode-changes"><MessageSquareWarning /> {t("requestChanges")}</Button>
          <Button variant={mode === "reject" ? "danger" : "outline"} onClick={() => setMode(mode === "reject" ? null : "reject")} className="col-span-2" data-testid="mode-reject"><XCircle /> {t("reject")} {kbd("R")}</Button>
        </div>
      )}

      {mode === "tier" && (
        <div className="space-y-4 rounded-3xl border-2 border-sky/40 bg-sky/5 p-4">
          <p className="font-display font-bold">{live ? t("changeTierTitle") : t("newTierTitle")}</p>
          <div className="space-y-1.5">
            <Label htmlFor="verifiedOriginalPrice">{t("verifiedOriginal")} <span className="font-normal text-muted">({t("optional")})</span></Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-muted">৳</span>
              <Input
                id="verifiedOriginalPrice"
                autoFocus
                inputMode="numeric"
                className="pl-9"
                value={verified}
                onChange={(e) => setVerified(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
                placeholder={String(verifiedOriginalPrice ?? originalPrice)}
              />
            </div>
            <p className="text-xs text-muted">{t("recalc", { n: formatNumber(real, locale), offer: formatPrice(offerPrice, locale) })}</p>
            {err("verifiedOriginalPrice")}
          </div>
          <div className="space-y-1.5">
            <Label>{t("pickTier")}</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {tiers.map((x) => {
                const ok = allowed.some((a) => a.percent === x.percent);
                return (
                  <button
                    key={x.percent}
                    type="button"
                    role="radio"
                    aria-checked={tierPercent === x.percent}
                    disabled={!ok}
                    onClick={() => setTierPercent(x.percent)}
                    data-tier={x.percent}
                    className={cn("rounded-2xl border-2 p-1.5 transition disabled:cursor-not-allowed disabled:opacity-35 disabled:grayscale", tierPercent === x.percent ? "border-foreground" : "border-transparent")}
                  >
                    <TierTag percent={x.percent} color={x.color} locale={locale} size="sm" />
                  </button>
                );
              })}
            </div>
            {real < 50 && <p className="text-xs font-medium text-danger">{te("verified_below_min")}</p>}
            {err("tierPercent")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reason">{t("reasonForSeller")}</Label>
            <Textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("reasonPlaceholder")} maxLength={500} />
            {err("reason")}
          </div>
          <Button variant="sky" onClick={submitTier} disabled={pending || tierPercent === null} className="w-full" data-testid="submit-tier">
            {pending && <Loader2 className="animate-spin" />} {live ? t("saveTier") : t("approveWithTier", { p: tierPercent === null ? "…" : formatNumber(tierPercent, locale) })}
          </Button>
        </div>
      )}

      {mode === "changes" && (
        <div className="space-y-3 rounded-3xl border-2 border-sun bg-sun/10 p-4">
          <Label htmlFor="message">{t("changesMessage")}</Label>
          <Textarea id="message" autoFocus rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("changesPlaceholder")} maxLength={1000} />
          {err("message")}
          <Button variant="sun" onClick={submitChanges} disabled={pending} className="w-full" data-testid="submit-changes">{pending && <Loader2 className="animate-spin" />} {t("sendToSeller")}</Button>
        </div>
      )}

      {mode === "reject" && (
        <div className="space-y-3 rounded-3xl border-2 border-danger/30 bg-danger/5 p-4">
          <Label htmlFor="rejectReason">{t("rejectReason")}</Label>
          <Select id="rejectReason" autoFocus value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}>
            <option value="" disabled>{t("choose")}</option>
            {REASONS.map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}
          </Select>
          {err("reason")}
          <Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} maxLength={1000} aria-label={t("note")} />
          {err("note")}
          <Button variant="danger" onClick={submitReject} disabled={pending || !rejectReason} className="w-full" data-testid="submit-reject">{pending && <Loader2 className="animate-spin" />} {t("confirmReject")}</Button>
        </div>
      )}

      {!live && nextId && (
        <Button variant="ghost" className="w-full" onClick={() => router.push(`/moderator/review/${nextId}`)}><SkipForward /> {t("skip")} {kbd("N")}</Button>
      )}
    </div>
  );
}
