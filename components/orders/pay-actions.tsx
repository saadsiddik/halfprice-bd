"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { retryOnlinePaymentAction, submitTrxAction, testGatewayAction } from "@/app/actions/checkout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RetryPay({ code, locale }: { code: string; locale: string }) {
  const t = useTranslations("checkout");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <div className="space-y-2">
      <Button size="lg" disabled={pending} data-testid="retry-pay" onClick={() => start(async () => {
        const r = await retryOnlinePaymentAction(code, locale);
        if (r.redirect) window.location.assign(r.redirect);
        else setErr(t(`err_${r.error ?? "generic"}`));
      })}>{pending && <Loader2 className="animate-spin" />} {t("payAgain")}</Button>
      {err && <p className="text-sm text-danger">{err}</p>}
    </div>
  );
}

export function TrxForm({ code, rejected }: { code: string; rejected: boolean }) {
  const t = useTranslations("checkout");
  const router = useRouter();
  const [trx, setTrx] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form className="space-y-2" data-testid="trx-form" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await submitTrxAction(code, trx.trim().toUpperCase());
        if (r === "ok") router.refresh();
        else setErr(t(`trx_${r}`));
      });
    }}>
      {rejected && <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{t("trxRejected")}</p>}
      <label htmlFor="trx" className="text-sm font-semibold">{t("trxLabel")}</label>
      <div className="flex flex-wrap gap-2">
        <Input id="trx" value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 14))} placeholder="8N7A6D5C4B" className="w-56 font-mono tracking-wider" data-testid="trx-input" />
        <Button type="submit" disabled={pending || trx.length < 8} data-testid="trx-submit">{pending && <Loader2 className="animate-spin" />} {t("trxSubmit")}</Button>
      </div>
      {err && <p className="text-sm text-danger" role="alert">{err}</p>}
    </form>
  );
}

export function TestGatewayButtons({ code, locale }: { code: string; locale: string }) {
  const t = useTranslations("checkout");
  const [pending, start] = useTransition();
  const go = (o: "pay" | "fail" | "cancel") => start(async () => {
    const url = await testGatewayAction(code, o, locale);
    if (url) window.location.assign(url);
  });
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Button size="lg" disabled={pending} onClick={() => go("pay")} data-testid="gw-pay">{t("gwPay")}</Button>
      <Button size="lg" variant="outline" disabled={pending} onClick={() => go("fail")} data-testid="gw-fail">{t("gwFail")}</Button>
      <Button size="lg" variant="ghost" disabled={pending} onClick={() => go("cancel")} data-testid="gw-cancel">{t("gwCancel")}</Button>
    </div>
  );
}
