import "server-only";
import { conf } from "@/lib/integrations";

/**
 * SMS behind one interface so the gateway can change without touching app code.
 * SMS_PROVIDER = "console" (default: logs the message) | "bulksmsbd"
 */
export interface SmsProvider {
  name: string;
  send(to: string, message: string): Promise<void>;
}

const consoleProvider: SmsProvider = {
  name: "console",
  async send(to, message) {
    console.log(`[sms:console] to=${to} message="${message}"`);
  },
};

/** BulkSMSBD (bulksmsbd.net). Env: BULKSMSBD_API_KEY, BULKSMSBD_SENDER_ID */
const bulkSmsBd: SmsProvider = {
  name: "bulksmsbd",
  async send(to, message) {
    const apiKey = conf("BULKSMSBD_API_KEY");
    const senderId = conf("BULKSMSBD_SENDER_ID");
    if (!apiKey || !senderId) throw new Error("BULKSMSBD_API_KEY / BULKSMSBD_SENDER_ID not set");
    const url = new URL(process.env.BULKSMSBD_URL || "https://bulksmsbd.net/api/smsapi");
    url.search = new URLSearchParams({ api_key: apiKey, type: "text", number: "88" + to, senderid: senderId, message }).toString();
    const res = await fetch(url, { method: "GET", cache: "no-store" });
    const body = await res.text();
    // BulkSMSBD answers {"response_code":202,...} on success
    if (!res.ok || !/"response_code"\s*:\s*202/.test(body)) {
      throw new Error(`BulkSMSBD failed: ${res.status} ${body.slice(0, 200)}`);
    }
  },
};

const providers: Record<string, SmsProvider> = { console: consoleProvider, bulksmsbd: bulkSmsBd };

export function getSmsProvider(): SmsProvider {
  return providers[conf("SMS_PROVIDER") || "console"] ?? consoleProvider;
}

export const isSmsTestMode = () => getSmsProvider().name === "console";
