import { loadIntegrations } from "@/lib/integrations";
import { prisma } from "@/lib/prisma";
import { confirmOnlinePayment } from "@/lib/orders";

/**
 * Where the gateway sends the buyer back (POST from SSLCommerz, GET from the test gateway).
 * success → validate with the gateway, then show the result page. fail/cancel → mark failed.
 * Relative Location header so it works behind cPanel's proxy.
 */
async function handle(req: Request) {
  await loadIntegrations();
  const url = new URL(req.url);
  const r = url.searchParams.get("r");
  const code = url.searchParams.get("code") ?? "";
  const prefix = url.searchParams.get("l") === "bn" ? "/bn" : "";
  let valId = url.searchParams.get("val_id") ?? "";
  if (req.method === "POST") {
    const form = await req.formData().catch(() => null);
    valId = String(form?.get("val_id") ?? valId);
  }
  let outcome = "failed";
  if (r === "success" && valId && code) {
    const res = await confirmOnlinePayment(code, valId);
    outcome = res === "invalid" ? "invalid" : "paid";
  } else if (code) {
    await prisma.checkout.updateMany({ where: { code, status: "pending", method: "ONLINE" }, data: { status: "failed" } });
    outcome = r === "cancel" ? "cancelled" : "failed";
  }
  const safe = /^[A-Z0-9-]{6,30}$/.test(code) ? code : "";
  return new Response(null, { status: 303, headers: { Location: safe ? `${prefix}/checkout/done/${safe}?payment=${outcome}` : `${prefix}/dashboard/orders` } });
}

export const GET = handle;
export const POST = handle;
