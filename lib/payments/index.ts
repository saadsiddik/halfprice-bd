import "server-only";
import { mock } from "./mock";
import { sslcommerz } from "./sslcommerz";
import type { PaymentProvider } from "./types";

/**
 * Which advance-payment options the site offers (from .env):
 * - PAYMENT_PROVIDER=sslcommerz (needs SSLCOMMERZ_STORE_ID / _PASSWORD) or mock (testing only)
 * - MANUAL_PAYMENT_NUMBERS="bKash 01XXXXXXXXX, Nagad 01XXXXXXXXX" → manual TrxID option
 */
export function onlineProvider(): PaymentProvider | null {
  const p = process.env.PAYMENT_PROVIDER;
  if (p === "sslcommerz" && process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD) return sslcommerz;
  if (p === "mock") return mock;
  return null;
}
export const manualNumbers = () => (process.env.MANUAL_PAYMENT_NUMBERS ?? "").trim();
export const isTestGateway = () => onlineProvider()?.name === "mock";

export function paymentOptions() {
  return { online: !!onlineProvider(), manual: !!manualNumbers(), testGateway: isTestGateway() };
}
export type { PaymentProvider } from "./types";
