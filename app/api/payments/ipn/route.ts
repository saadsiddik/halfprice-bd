import { loadIntegrations } from "@/lib/integrations";
import { NextResponse } from "next/server";
import { confirmOnlinePayment } from "@/lib/orders";

/**
 * SSLCommerz IPN (server-to-server). The posted fields are only a hint: the order is
 * marked paid only after the gateway's validation API confirms val_id, tran_id and amount.
 * Idempotent — repeated IPNs are fine.
 */
export async function POST(req: Request) {
  await loadIntegrations();
  const form = await req.formData().catch(() => null);
  const valId = String(form?.get("val_id") ?? "");
  const tranId = String(form?.get("tran_id") ?? "");
  if (!valId || !tranId) return NextResponse.json({ ok: false }, { status: 400 });
  const r = await confirmOnlinePayment(tranId, valId);
  return NextResponse.json({ ok: r !== "invalid" }, { status: r === "invalid" ? 400 : 200 });
}
