export type StartInput = {
  code: string; // our transaction id (Checkout.code)
  amount: number;
  customer: { name: string; phone: string; email: string | null; address: string; city: string };
  productName: string;
  urls: { success: string; fail: string; cancel: string; ipn: string };
};

export type ValidationResult =
  | { ok: true; valId: string; tranId: string; amount: number; currency: string; raw: unknown }
  | { ok: false; reason: string; raw?: unknown };

/** A payment gateway. Validation must ask the gateway itself — never trust what the browser posted. */
export interface PaymentProvider {
  name: "sslcommerz" | "mock";
  start(input: StartInput): Promise<{ redirectUrl: string }>;
  validate(valId: string): Promise<ValidationResult>;
}
