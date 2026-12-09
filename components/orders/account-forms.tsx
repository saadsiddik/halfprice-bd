"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { DIVISIONS } from "@/config/locations";
import { saveAddressAction, deleteAddressAction, requestPayoutAction } from "@/app/actions/account";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Addr = { id?: string; label: string; name: string; phone: string; division: string; district: string; area: string; address: string };

export function AddressEditor({ initial, locale, onDone }: { initial: Addr; locale: string; onDone?: () => void }) {
  const t = useTranslations("addresses");
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [err, setErr] = useState<{ msg: string; field?: string }>();
  const [pending, start] = useTransition();
  const set = (k: keyof Addr) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const districts = DIVISIONS.find((d) => d.en === f.division)?.districts ?? [];
  const bn = locale === "bn";
  return (
    <form className="grid gap-3 sm:grid-cols-2" data-testid="address-form" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveAddressAction(f);
        if (r.ok) { onDone?.(); if (!f.id) setF({ ...initial, label: "" }); router.refresh(); }
        else setErr({ msg: t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_invalid"), field: r.field });
      });
    }}>
      <div><Label htmlFor="a-label">{t("label")}</Label><Input id="a-label" value={f.label} onChange={set("label")} placeholder={t("labelPh")} maxLength={30} /></div>
      <div><Label htmlFor="a-name">{t("name")}</Label><Input id="a-name" value={f.name} onChange={set("name")} /></div>
      <div><Label htmlFor="a-phone">{t("phone")}</Label><Input id="a-phone" value={f.phone} onChange={set("phone")} inputMode="tel" placeholder="01XXXXXXXXX" /></div>
      <div>
        <Label htmlFor="a-div">{t("division")}</Label>
        <Select id="a-div" value={f.division} onChange={(e) => setF((x) => ({ ...x, division: e.target.value, district: "" }))}>
          <option value="">—</option>{DIVISIONS.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="a-dis">{t("district")}</Label>
        <Select id="a-dis" value={f.district} onChange={set("district")} disabled={!districts.length}>
          <option value="">—</option>{districts.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
        </Select>
      </div>
      <div><Label htmlFor="a-area">{t("area")}</Label><Input id="a-area" value={f.area} onChange={set("area")} /></div>
      <div className="sm:col-span-2"><Label htmlFor="a-addr">{t("address")}</Label><Textarea id="a-addr" rows={2} value={f.address} onChange={set("address")} /></div>
      {err && <p className="text-sm text-danger sm:col-span-2" role="alert">{err.msg}{err.field ? ` (${t.has(err.field) ? t(err.field) : err.field})` : ""}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending} data-testid="address-save">{pending && <Loader2 className="animate-spin" />} {t("save")}</Button>
        {onDone && <Button type="button" variant="ghost" onClick={onDone}>{t("cancel")}</Button>}
      </div>
    </form>
  );
}

export function AddressCard({ a, locale }: { a: Addr & { id: string }; locale: string }) {
  const t = useTranslations("addresses");
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [pending, start] = useTransition();
  if (edit) return <div className="card p-5"><AddressEditor initial={a} locale={locale} onDone={() => setEdit(false)} /></div>;
  return (
    <div className="card flex gap-4 p-5" data-testid="address-card">
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-display text-base font-extrabold">{a.label}</p>
        <p className="font-semibold">{a.name} · <span className="font-mono">{a.phone}</span></p>
        <p>{a.address}</p>
        <p className="text-muted">{a.area}, {a.district}, {a.division}</p>
      </div>
      <div className="flex flex-col gap-1">
        <Button size="icon" variant="ghost" aria-label={t("edit")} onClick={() => setEdit(true)}><Pencil /></Button>
        <Button size="icon" variant="ghost" className="text-danger" aria-label={t("delete")} disabled={pending} data-testid="address-delete"
          onClick={() => start(async () => { if (confirm(t("confirmDelete"))) { await deleteAddressAction(a.id); router.refresh(); } })}><Trash2 /></Button>
      </div>
    </div>
  );
}

export function PayoutForm({ available, min }: { available: number; min: number }) {
  const t = useTranslations("earnings");
  const router = useRouter();
  const [f, setF] = useState({ amount: String(available), method: "bkash", account: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  return (
    <form className="grid gap-3 sm:grid-cols-[140px_140px_1fr_auto] sm:items-end" data-testid="payout-form" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await requestPayoutAction(f);
        if (r.ok) { setMsg({ ok: true, text: t("requested") }); router.refresh(); }
        else setMsg({ ok: false, text: t.has(`err_${r.error}`) ? t(`err_${r.error}`, { min }) : t("err_invalid") });
      });
    }}>
      <div><Label htmlFor="p-amt">{t("amount")}</Label><Input id="p-amt" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} /></div>
      <div>
        <Label htmlFor="p-m">{t("method")}</Label>
        <Select id="p-m" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
          <option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="bank">{t("bank")}</option>
        </Select>
      </div>
      <div><Label htmlFor="p-acc">{t("account")}</Label><Input id="p-acc" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })} placeholder={f.method === "bank" ? t("bankPh") : "01XXXXXXXXX"} /></div>
      <Button type="submit" disabled={pending} data-testid="payout-submit">{pending && <Loader2 className="animate-spin" />} {t("request")}</Button>
      {msg && <p className={msg.ok ? "text-sm text-leaf sm:col-span-4" : "text-sm text-danger sm:col-span-4"} role="status">{msg.text}</p>}
    </form>
  );
}
