import "server-only";
import { conf } from "@/lib/integrations";
import { mock } from "./mock";
import { sslcommerz } from "./sslcommerz";
import type { PaymentProvider } from "./types";

/**
 * Which advance-payment options the site offers (from .env):
 * - PAYMENT_PROVIDER=sslcommerz (needs SSLCOMMERZ_STORE_ID / _PASSWORD) or mock (testing only)
 * - MANUAL_PAYMENT_NUMBERS="bKash 01XXXXXXXXX, Nagad 01XXXXXXXXX" → manual TrxID option
 */
export function onlineProvider(): PaymentProvider | null {
  const p = conf("PAYMENT_PROVIDER");
  if (p === "sslcommerz" && conf("SSLCOMMERZ_STORE_ID") && conf("SSLCOMMERZ_STORE_PASSWORD")) return sslcommerz;
  // the fake gateway only ever comes from .env, never from the admin form
  if (p === "mock" && process.env.PAYMENT_PROVIDER === "mock") return mock;
  return null;
}
export const manualNumbers = () => conf("MANUAL_PAYMENT_NUMBERS");
export const isTestGateway = () => onlineProvider()?.name === "mock";

export function paymentOptions() {
  return { online: !!onlineProvider(), manual: !!manualNumbers(), testGateway: isTestGateway() };
}
export type { PaymentProvider } from "./types";
