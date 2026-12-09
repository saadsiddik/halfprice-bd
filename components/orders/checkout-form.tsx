"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { Banknote, CreditCard, Loader2, MapPin, ShieldCheck, Smartphone, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { DIVISIONS } from "@/config/locations";
import { placeOrderAction, sendCheckoutOtpAction } from "@/app/actions/checkout";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatPrice } from "@/lib/utils";

export type CheckoutGroup = {
  seller: string;
  items: { id: string; title: string; price: number; qty: number; tier: number; color: string; cover: string | null }[];
  insideDhaka: number;
  outsideDhaka: number;
};
type Method = "COD" | "ONLINE" | "MANUAL_MFS";
type Addr = { id: string; label: string; name: string; phone: string; division: string; district: string; area: string; address: string };

export function CheckoutForm({ locale, source, groups, methods, testGateway, manualNumbers, addresses, defaults }: {
  locale: string;
  source: "cart" | { listingId: string; qty: number };
  groups: CheckoutGroup[];
  methods: Method[];
  testGateway: boolean;
  manualNumbers: string;
  addresses: Addr[];
  defaults: { name: string; phone: string; division: string; district: string; area: string };
}) {
  const t = useTranslations("checkout");
  const bn = locale === "bn";
  const first = addresses[0];
  const [f, setF] = useState({
    name: first?.name ?? defaults.name, phone: first?.phone ?? defaults.phone, division: first?.division ?? defaults.division,
    district: first?.district ?? defaults.district, area: first?.area ?? defaults.area, address: first?.address ?? "", note: "",
  });
  const [addrId, setAddrId] = useState(first?.id ?? "");
  const [save, setSave] = useState(!addresses.length);
  const [label, setLabel] = useState("Home");
  const [method, setMethod] = useState<Method | undefined>(methods[0]);
  const [otpNeeded, setOtpNeeded] = useState(false);
  const [otp, setOtp] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [error, setError] = useState<{ msg: string; field?: string }>();
  const [pending, start] = useTransition();
  const [sending, startSend] = useTransition();

  const set = (k: keyof typeof f, v: string) => { setF((x) => ({ ...x, [k]: v })); setAddrId(""); };
  const districts = DIVISIONS.find((d) => d.en === f.division)?.districts ?? [];
  const inside = f.district === "Dhaka";
  const totals = useMemo(() => groups.map((g) => {
    const subtotal = g.items.reduce((s, i) => s + i.price * i.qty, 0);
    const delivery = f.district ? (inside ? g.insideDhaka : g.outsideDhaka) : null;
    return { subtotal, delivery, total: subtotal + (delivery ?? 0) };
  }), [groups, f.district, inside]);
  const grand = totals.reduce((s, x) => s + x.total, 0);

  function pick(a: Addr) {
    setF({ name: a.name, phone: a.phone, division: a.division, district: a.district, area: a.area, address: a.address, note: f.note });
    setAddrId(a.id);
    setSave(false);
  }
  function sendOtp() {
    startSend(async () => {
      const r = await sendCheckoutOtpAction(f.phone);
      if (r.ok) setDevCode(r.devCode);
      else setError({ msg: t(`err_${r.error}`), field: "otp" });
    });
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!method) return;
    setError(undefined);
    start(async () => {
      const r = await placeOrderAction({ source, ship: f, method, otp: otpNeeded ? otp : undefined, saveAddress: save, addressLabel: label, locale });
      if (r.ok) {
        window.location.assign(r.redirect); // may be an external gateway URL
        return;
      }
      if (r.otpRequired) {
        setOtpNeeded(true);
        if (r.error === "otp_required") { setError({ msg: t("otpExplain"), field: "otp" }); return; }
      }
      setError({ msg: t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"), field: r.field });
    });
  }

  const methodInfo: Record<Method, { icon: React.ReactNode; color: string; title: string; text: string }> = {
    COD: { icon: <Banknote className="size-5" />, color: "#12A150", title: t("cod"), text: t("codText") },
    ONLINE: { icon: <CreditCard className="size-5" />, color: "#2F6BFF", title: t("online"), text: t("onlineText") },
    MANUAL_MFS: { icon: <Smartphone className="size-5" />, color: "#E0337E", title: t("manual"), text: t("manualText", { numbers: manualNumbers }) },
  };
  const err = (field: string) => error?.field === field ? <p className="mt-1 text-xs font-medium text-danger">{error.msg}</p> : null;

  return (
    <form onSubmit={submit} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" data-testid="checkout-form" noValidate>
      <div className="space-y-6">
        {/* ---------------- address */}
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><MapPin className="size-5 text-tangerine" /> {t("deliverTo")}</h2>
          {addresses.length > 0 && (
            <div className="flex flex-wrap gap-2" data-testid="saved-addresses">
              {addresses.map((a) => (
                <button key={a.id} type="button" onClick={() => pick(a)} aria-pressed={addrId === a.id}
                  className={cn("rounded-2xl border px-3 py-2 text-left text-xs transition", addrId === a.id ? "border-foreground bg-foreground text-white" : "border-border-strong hover:border-foreground")}>
                  <span className="block font-bold">{a.label}</span><span className="opacity-80">{a.area}, {a.district}</span>
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="name">{t("name")}</Label><Input id="name" value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" required />{err("name")}</div>
            <div><Label htmlFor="phone">{t("phone")}</Label><Input id="phone" value={f.phone} onChange={(e) => { set("phone", e.target.value); setOtpNeeded(false); }} inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" required />{err("phone")}</div>
            <div>
              <Label htmlFor="division">{t("division")}</Label>
              <Select id="division" value={f.division} onChange={(e) => setF((x) => ({ ...x, division: e.target.value, district: "" }))} required>
                <option value="">—</option>
                {DIVISIONS.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="district">{t("district")}</Label>
              <Select id="district" value={f.district} onChange={(e) => set("district", e.target.value)} disabled={!districts.length} required>
                <option value="">—</option>
                {districts.map((d) => <option key={d.en} value={d.en}>{bn ? d.bn : d.en}</option>)}
              </Select>
              {err("district")}
            </div>
            <div className="sm:col-span-2"><Label htmlFor="area">{t("area")}</Label><Input id="area" value={f.area} onChange={(e) => set("area", e.target.value)} placeholder={t("areaPh")} required />{err("area")}</div>
            <div className="sm:col-span-2"><Label htmlFor="address">{t("address")}</Label><Textarea id="address" rows={2} value={f.address} onChange={(e) => set("address", e.target.value)} placeholder={t("addressPh")} required />{err("address")}</div>
            <div className="sm:col-span-2"><Label htmlFor="note">{t("note")}</Label><Input id="note" value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} placeholder={t("notePh")} /></div>
          </div>
          {!addrId && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="size-4 accent-[var(--brand)]" />
              {t("saveAddress")}
              {save && <Input value={label} onChange={(e) => setLabel(e.target.value)} className="h-9 w-32" aria-label={t("addressLabel")} maxLength={30} />}
            </label>
          )}
        </section>

        {/* ---------------- payment */}
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><ShieldCheck className="size-5 text-leaf" /> {t("payment")}</h2>
          {!methods.length && <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger" data-testid="no-methods">{t("noMethods")}</p>}
          <div className="grid gap-3" role="radiogroup">
            {methods.map((m) => (
              <label key={m} className={cn("flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition", method === m ? "border-foreground bg-foreground/[0.02]" : "border-border hover:border-border-strong")} data-testid={`method-${m}`}>
                <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="sr-only" />
                <span className="icon-tile size-10 shrink-0 rounded-xl" style={{ ["--c" as string]: methodInfo[m].color }}>{methodInfo[m].icon}</span>
                <span className="min-w-0">
                  <span className="block font-semibold">{methodInfo[m].title}{m === "ONLINE" && testGateway && <span className="ml-2 rounded-full bg-sun/30 px-2 py-0.5 text-[10px] font-bold uppercase">{t("testMode")}</span>}</span>
                  <span className="block text-sm text-muted">{methodInfo[m].text}</span>
                </span>
              </label>
            ))}
          </div>
          {otpNeeded && method === "COD" && (
            <div className="space-y-2 rounded-2xl bg-sky/10 p-4" data-testid="otp-box">
              <p className="text-sm font-medium">{t("otpExplain")}</p>
              <div className="flex flex-wrap gap-2">
                <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="••••••" className="w-36 tracking-[0.4em]" aria-label={t("otpCode")} data-testid="otp-input" />
                <Button type="button" variant="outline" onClick={sendOtp} disabled={sending} data-testid="otp-send">{sending && <Loader2 className="animate-spin" />} {t("sendCode")}</Button>
              </div>
              {devCode && <p className="text-xs text-muted" data-testid="otp-dev">{t("testCode", { code: devCode })}</p>}
              {err("otp")}
            </div>
          )}
        </section>
      </div>

      {/* ---------------- summary */}
      <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-extrabold">{t("summary")}</h2>
        {groups.length > 1 && <p className="rounded-xl bg-sky/10 p-3 text-xs">{t("splitNote", { n: groups.length })}</p>}
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-2 border-b border-dashed border-border-strong pb-3 last:border-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Store className="size-3.5" /> {g.seller}</p>
            {g.items.map((i) => (
              <div key={i.id} className="flex gap-3 text-sm">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-background">{i.cover && <Image src={`/api/files/${i.cover}`} alt="" fill sizes="48px" className="object-cover" unoptimized />}</span>
                <span className="min-w-0 flex-1"><span className="line-clamp-2">{i.title}</span><span className="text-xs text-muted">× {i.qty}</span></span>
                <span className="font-semibold">{formatPrice(i.price * i.qty, locale)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm text-muted"><span>{t("delivery")} {f.district ? `(${inside ? t("insideDhaka") : t("outsideDhaka")})` : ""}</span><span>{totals[gi].delivery == null ? t("pickDistrict") : formatPrice(totals[gi].delivery!, locale)}</span></div>
          </div>
        ))}
        <div className="flex items-baseline justify-between"><span className="font-semibold">{t("total")}</span><span className="font-display text-2xl font-extrabold" data-testid="grand-total">{formatPrice(grand, locale)}</span></div>
        {error && !error.field && <p className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger" role="alert" data-testid="checkout-error">{error.msg}</p>}
        {error?.field && error.field !== "otp" && <p className="text-sm font-medium text-danger" role="alert" data-testid="checkout-error">{error.msg}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending || !method} data-testid="place-order">
          {pending && <Loader2 className="animate-spin" />} {method === "ONLINE" ? t("payNow", { amount: formatPrice(grand, locale) }) : t("placeOrder")}
        </Button>
        <p className="text-center text-xs text-muted">{t("safeNote")}</p>
      </aside>
    </form>
  );
}
