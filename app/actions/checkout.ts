"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { isValidLocation } from "@/config/locations";
import { normalizeBdPhone } from "@/lib/validators";
import { createPhoneOtp, verifyPhoneOtp } from "@/lib/otp";
import { getSmsProvider, isSmsTestMode } from "@/lib/sms";
import { siteConfig } from "@/config/site";
import { OrderError, codBlocked, needsCodOtp, placeOrders, submitManualTrx, MAX_QTY } from "@/lib/orders";
import { onlineProvider } from "@/lib/payments";
import { mockApprove } from "@/lib/payments/mock";

const shipSchema = z.object({
  name: z.string().trim().min(2, "name_required").max(80),
  phone: z.string().trim().max(20),
  division: z.string().max(40),
  district: z.string().max(40),
  area: z.string().trim().min(2, "area_required").max(80),
  address: z.string().trim().min(5, "address_required").max(300),
  note: z.string().trim().max(300).optional(),
});
const placeSchema = z.object({
  source: z.union([z.literal("cart"), z.object({ listingId: z.string().max(40), qty: z.coerce.number().int().min(1).max(MAX_QTY) })]),
  ship: shipSchema,
  method: z.enum(["COD", "ONLINE", "MANUAL_MFS"]),
  otp: z.string().max(10).optional(),
  saveAddress: z.boolean().optional(),
  addressLabel: z.string().trim().max(30).optional(),
  locale: z.enum(["en", "bn"]).default("en"),
});

export type PlaceResult =
  | { ok: true; redirect: string }
  | { ok: false; error: string; field?: string; otpRequired?: boolean; listingId?: string };

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || siteConfig.url).replace(/\/$/, "");
}

/** Send the first-COD-order OTP to the checkout phone. In SMS test mode the code is returned for display. */
export async function sendCheckoutOtpAction(rawPhone: string): Promise<{ ok: boolean; error?: string; devCode?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const phone = normalizeBdPhone(String(rawPhone ?? ""));
  if (!phone) return { ok: false, error: "phone_invalid" };
  const code = await createPhoneOtp(phone, "cod_verify");
  if (!code) return { ok: false, error: "otp_rate_limited" };
  await getSmsProvider().send(phone, `${siteConfig.name}: your order code is ${code}. It expires in 5 minutes.`);
  return { ok: true, devCode: isSmsTestMode() ? code : undefined };
}

export async function placeOrderAction(input: unknown): Promise<PlaceResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  if (user.status !== "ACTIVE") return { ok: false, error: "suspended" };
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message.length < 30 ? issue.message : "invalid", field: String(issue.path.at(-1) ?? "") };
  }
  const d = parsed.data;
  const phone = normalizeBdPhone(d.ship.phone);
  if (!phone) return { ok: false, error: "phone_invalid", field: "phone" };
  if (!isValidLocation(d.ship.division, d.ship.district)) return { ok: false, error: "location_invalid", field: "district" };
  const ship = { ...d.ship, phone };

  const buyer = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { id: true, phone: true, phoneVerifiedAt: true, email: true } });
  const lines = d.source === "cart"
    ? (await prisma.cartItem.findMany({ where: { userId: user.id }, select: { listingId: true, qty: true } }))
    : [d.source];
  if (!lines.length) return { ok: false, error: "empty" };

  if (d.method === "COD") {
    if (await codBlocked(phone)) return { ok: false, error: "cod_blocked" };
    if (await needsCodOtp(buyer, phone)) {
      if (!d.otp) return { ok: false, error: "otp_required", otpRequired: true };
      const v = await verifyPhoneOtp(phone, d.otp, "cod_verify");
      if (v !== "ok") return { ok: false, error: `otp_${v}`, field: "otp", otpRequired: true };
    }
  }

  let placed;
  try {
    placed = await placeOrders(user.id, lines, ship, d.method, { clearCart: d.source === "cart" });
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.code, listingId: e.listingId };
    throw e;
  }

  if (d.saveAddress) {
    const same = await prisma.address.findFirst({ where: { userId: user.id, phone, address: ship.address, district: ship.district } });
    if (!same && (await prisma.address.count({ where: { userId: user.id } })) < 10) {
      await prisma.address.create({ data: { userId: user.id, label: d.addressLabel || "Home", name: ship.name, phone, division: ship.division, district: ship.district, area: ship.area, address: ship.address } });
    }
  }
  revalidatePath("/[locale]", "layout");

  const prefix = d.locale === "bn" ? "/bn" : "";
  if (d.method === "ONLINE") {
    const url = await startPayment(placed.checkout.code, { name: ship.name, phone, email: buyer.email, address: ship.address, city: ship.district }, d.locale);
    if (url) return { ok: true, redirect: url };
  }
  return { ok: true, redirect: `${prefix}/checkout/done/${placed.checkout.code}` };
}

async function startPayment(code: string, customer: { name: string; phone: string; email: string | null; address: string; city: string }, locale: string) {
  const provider = onlineProvider();
  if (!provider) return null;
  const c = await prisma.checkout.findUnique({ where: { code }, include: { orders: { include: { items: { take: 1 } } } } });
  if (!c) return null;
  const base = siteUrl();
  const back = (r: string) => `${base}/api/payments/return?r=${r}&code=${encodeURIComponent(code)}&l=${locale}`;
  try {
    const { redirectUrl } = await provider.start({
      code, amount: c.amount, customer,
      productName: c.orders.flatMap((o) => o.items.map((i) => i.titleSnapshot)).join(", ") || "Order",
      urls: { success: back("success"), fail: back("fail"), cancel: back("cancel"), ipn: `${base}/api/payments/ipn` },
    });
    return redirectUrl;
  } catch (e) {
    console.error("[payment:start]", e);
    return null;
  }
}

/** "Pay now" again for an unpaid online checkout (e.g. after the buyer closed the gateway). */
export async function retryOnlinePaymentAction(code: string, locale: string): Promise<{ redirect?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!user || typeof code !== "string") return { error: "login" };
  const c = await prisma.checkout.findUnique({ where: { code }, include: { orders: { take: 1 } } });
  if (!c || c.buyerId !== user.id || c.method !== "ONLINE" || !["pending", "failed"].includes(c.status)) return { error: "wrong_state" };
  const o = c.orders[0];
  const url = await startPayment(code, { name: o.name, phone: o.phone, email: null, address: o.address, city: o.district }, locale === "bn" ? "bn" : "en");
  return url ? { redirect: url } : { error: "gateway_unavailable" };
}

export async function submitTrxAction(code: string, trxId: string) {
  const user = await getCurrentUser();
  if (!user) return "invalid" as const;
  const r = await submitManualTrx(user.id, String(code), String(trxId ?? ""));
  revalidatePath("/[locale]/checkout/done/[code]", "page");
  return r;
}

/** Test gateway only (PAYMENT_PROVIDER=mock). Returns the URL the "gateway" sends the browser back to. */
export async function testGatewayAction(code: string, outcome: "pay" | "fail" | "cancel", locale: string) {
  const user = await getCurrentUser();
  if (!user || onlineProvider()?.name !== "mock") return null;
  const c = await prisma.checkout.findUnique({ where: { code }, select: { buyerId: true } });
  if (!c || c.buyerId !== user.id) return null;
  const l = locale === "bn" ? "bn" : "en";
  if (outcome !== "pay") return `/api/payments/return?r=${outcome}&code=${encodeURIComponent(code)}&l=${l}`;
  const valId = await mockApprove(code);
  if (!valId) return null;
  // the real gateway also calls the IPN server-to-server; the test gateway relies on the return URL (validated the same way)
  return `/api/payments/return?r=success&code=${encodeURIComponent(code)}&l=${l}&val_id=${valId}`;
}
