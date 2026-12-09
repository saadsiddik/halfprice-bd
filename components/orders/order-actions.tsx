"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Star } from "lucide-react";
import { orderAction, manualPaymentAction } from "@/app/actions/orders";
import { submitReviewAction } from "@/app/actions/review";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Key = "confirm" | "ship" | "deliver" | "complete" | "buyer_cancel" | "seller_cancel" | "request_return" | "accept_return" | "decline_return";
const NEEDS_REASON: Key[] = ["seller_cancel", "request_return", "decline_return", "buyer_cancel"];
const DANGER: Key[] = ["seller_cancel", "buyer_cancel", "decline_return", "request_return"];

export function OrderActions({ orderId, actions }: { orderId: string; actions: Key[] }) {
  const t = useTranslations("orders");
  const router = useRouter();
  const [open, setOpen] = useState<Key | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  if (!actions.length) return null;

  const run = (key: Key, extra: { reason?: string; tracking?: string } = {}) => start(async () => {
    setErr(undefined);
    const r = await orderAction(orderId, key, extra);
    if (r.ok) { setOpen(null); setText(""); router.refresh(); }
    else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
  });
  const needsInput = (k: Key) => NEEDS_REASON.includes(k) || k === "ship";

  return (
    <div className="space-y-3" data-testid="order-actions">
      <div className="flex flex-wrap gap-2">
        {actions.map((k) => (
          <Button key={k} variant={DANGER.includes(k) ? "outline" : "default"} className={cn(DANGER.includes(k) && "text-danger")} disabled={pending}
            data-testid={`act-${k}`} onClick={() => (needsInput(k) ? setOpen(open === k ? null : k) : run(k))}>
            {pending && !open && <Loader2 className="animate-spin" />} {t(`a_${k}`)}
          </Button>
        ))}
      </div>
      {open && (
        <form className="space-y-2 rounded-2xl bg-background p-4" onSubmit={(e) => { e.preventDefault(); run(open, open === "ship" ? { tracking: text } : { reason: text }); }}>
          <label className="text-sm font-semibold" htmlFor="act-input">{open === "ship" ? t("trackingLabel") : t(open === "buyer_cancel" ? "reasonOptional" : "reasonLabel")}</label>
          {open === "ship"
            ? <Input id="act-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder={t("trackingPh")} data-testid="act-input" />
            : <Textarea id="act-input" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} data-testid="act-input" />}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending || (open !== "ship" && open !== "buyer_cancel" && !text.trim())} data-testid="act-submit">{pending && <Loader2 className="animate-spin" />} {t(`a_${open}`)}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(null)}>{t("back")}</Button>
          </div>
        </form>
      )}
      {err && <p className="text-sm font-medium text-danger" role="alert" data-testid="act-error">{err}</p>}
    </div>
  );
}

export function ManualPaymentReview({ checkoutId, trxId }: { checkoutId: string; trxId: string }) {
  const t = useTranslations("orders");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const go = (approve: boolean) => start(async () => {
    const r = await manualPaymentAction(checkoutId, approve);
    if (r.ok) router.refresh(); else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
  });
  return (
    <div className="space-y-2 rounded-2xl bg-sky/10 p-4" data-testid="manual-review">
      <p className="text-sm">{t("manualCheck")} <span className="font-mono font-bold">{trxId}</span></p>
      <div className="flex gap-2">
        <Button size="sm" disabled={pending} onClick={() => go(true)} data-testid="manual-approve">{t("manualApprove")}</Button>
        <Button size="sm" variant="outline" className="text-danger" disabled={pending} onClick={() => go(false)} data-testid="manual-reject">{t("manualReject")}</Button>
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
    </div>
  );
}

export function ReviewForm({ orderId }: { orderId: string }) {
  const t = useTranslations("reviews");
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form className="space-y-3" data-testid="review-form" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await submitReviewAction({ orderId, rating, text });
        if (r.ok) router.refresh(); else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
      });
    }}>
      <div className="flex gap-1" role="radiogroup" aria-label={t("rating")} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n}`} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} data-testid={`star-${n}`}
            className="rounded-lg p-1 transition hover:scale-110">
            <Star className={cn("size-8", (hover || rating) >= n ? "fill-sun text-sun" : "text-border-strong")} />
          </button>
        ))}
      </div>
      <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={t("textPh")} aria-label={t("text")} data-testid="review-text" />
      <Button type="submit" disabled={pending || !rating} data-testid="review-submit">{pending && <Loader2 className="animate-spin" />} {t("submit")}</Button>
      {err && <p className="text-sm text-danger" role="alert">{err}</p>}
    </form>
  );
}
