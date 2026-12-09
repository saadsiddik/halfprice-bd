import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { PaymentProvider } from "./types";

/**
 * Test gateway (PAYMENT_PROVIDER=mock) for trying checkout before SSLCommerz approves the shop.
 * Its "pay" button stores a random val_id on the checkout server-side; validation only accepts
 * that exact val_id, so a forged success/IPN request with a made-up val_id is rejected —
 * the same rule the real gateway follows. Never enable on a live site.
 */
export const mock: PaymentProvider = {
  name: "mock",
  async start(i) {
    return { redirectUrl: `/pay/test-gateway/${encodeURIComponent(i.code)}` };
  },
  async validate(valId) {
    if (!/^MOCK[a-f0-9]{24}$/.test(valId)) return { ok: false, reason: "unknown val_id" };
    const c = await prisma.checkout.findFirst({ where: { raw: { path: ["mockValId"], equals: valId } }, select: { code: true, amount: true } });
    if (!c) return { ok: false, reason: "unknown val_id" };
    return { ok: true, valId, tranId: c.code, amount: c.amount, currency: "BDT", raw: { mock: true } };
  },
};

/** Called by the test gateway page's "Pay" button. */
export async function mockApprove(code: string) {
  const valId = `MOCK${randomBytes(12).toString("hex")}`;
  const c = await prisma.checkout.updateMany({ where: { code, status: "pending", provider: "mock" }, data: { raw: { mockValId: valId } } });
  return c.count ? valId : null;
}
