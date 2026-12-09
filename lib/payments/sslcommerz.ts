import "server-only";
import { conf } from "@/lib/integrations";
import type { PaymentProvider } from "./types";

/**
 * SSLCommerz v4 (cards, bKash, Nagad, Rocket).
 * Docs: https://developer.sslcommerz.com/doc/v4/
 * Env: SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD, SSLCOMMERZ_SANDBOX=true|false
 */
const base = () => (conf("SSLCOMMERZ_SANDBOX") === "false" ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com");
const creds = () => ({ store_id: conf("SSLCOMMERZ_STORE_ID"), store_passwd: conf("SSLCOMMERZ_STORE_PASSWORD") });

export const sslcommerz: PaymentProvider = {
  name: "sslcommerz",

  async start(i) {
    const form = new URLSearchParams({
      ...creds(),
      total_amount: String(i.amount),
      currency: "BDT",
      tran_id: i.code,
      success_url: i.urls.success,
      fail_url: i.urls.fail,
      cancel_url: i.urls.cancel,
      ipn_url: i.urls.ipn,
      cus_name: i.customer.name,
      cus_email: i.customer.email || "noemail@example.com",
      cus_add1: i.customer.address.slice(0, 100),
      cus_city: i.customer.city,
      cus_country: "Bangladesh",
      cus_phone: i.customer.phone,
      shipping_method: "NO",
      product_name: i.productName.slice(0, 100),
      product_category: "general",
      product_profile: "general",
      value_a: i.code,
    });
    const res = await fetch(`${base()}/gwprocess/v4/api.php`, { method: "POST", body: form, signal: AbortSignal.timeout(20_000) });
    const data = (await res.json().catch(() => null)) as { status?: string; GatewayPageURL?: string; failedreason?: string } | null;
    if (data?.status !== "SUCCESS" || !data.GatewayPageURL) throw new Error(`SSLCommerz init failed: ${data?.failedreason ?? res.status}`);
    return { redirectUrl: data.GatewayPageURL };
  },

  /** Order Validation API: the only source of truth for "paid". */
  async validate(valId) {
    const q = new URLSearchParams({ val_id: valId, ...creds(), format: "json", v: "1" });
    try {
      const res = await fetch(`${base()}/validator/api/validationserverAPI.php?${q}`, { signal: AbortSignal.timeout(20_000) });
      const raw = (await res.json()) as { status?: string; tran_id?: string; amount?: string; currency?: string; val_id?: string; risk_level?: string };
      if (raw.status !== "VALID" && raw.status !== "VALIDATED") return { ok: false, reason: `status ${raw.status}`, raw };
      if (raw.risk_level === "1") return { ok: false, reason: "risky transaction held by gateway", raw };
      return { ok: true, valId: raw.val_id ?? valId, tranId: raw.tran_id ?? "", amount: Math.round(Number(raw.amount)), currency: raw.currency ?? "", raw };
    } catch (e) {
      return { ok: false, reason: `validation request failed: ${(e as Error).message}` };
    }
  },
};
