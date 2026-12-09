import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * One-time codes. Spec: 6 digits, stored hashed, 5-minute expiry, max 5 attempts,
 * max 3 sends per phone per hour. Limits are enforced from the OtpCode table, so no
 * Redis is required (Upstash can replace this later for multi-server setups).
 */
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 3;
export const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const secret = () => process.env.AUTH_SECRET || "dev-secret";
const hash = (value: string, target: string) => createHmac("sha256", secret()).update(`${target}:${value}`).digest("hex");

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export type OtpPurpose = "phone_verify" | "email_verify" | "cod_verify";
type PhonePurpose = Exclude<OtpPurpose, "email_verify">;

export async function sendsInLastHour(target: string, purpose: OtpPurpose) {
  return prisma.otpCode.count({ where: { target, purpose, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
}

/** Create a 6-digit code (phone). Returns null if rate-limited. */
export async function createPhoneOtp(phone: string, purpose: PhonePurpose = "phone_verify") {
  if ((await sendsInLastHour(phone, purpose)) >= OTP_MAX_SENDS_PER_HOUR) return null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.otpCode.create({
    data: { target: phone, purpose, codeHash: hash(code, phone), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });
  return code;
}

export type VerifyResult = "ok" | "invalid" | "expired" | "too_many_attempts";

export async function verifyPhoneOtp(phone: string, code: string, purpose: PhonePurpose = "phone_verify"): Promise<VerifyResult> {
  const otp = await prisma.otpCode.findFirst({
    where: { target: phone, purpose },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return "invalid";
  if (otp.expiresAt < new Date()) return "expired";
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return "too_many_attempts";
  if (!/^\d{6}$/.test(code) || !safeEqual(otp.codeHash, hash(code, phone))) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    return otp.attempts + 1 >= OTP_MAX_ATTEMPTS ? "too_many_attempts" : "invalid";
  }
  // Single use: burn every code for this phone.
  await prisma.otpCode.deleteMany({ where: { target: phone, purpose } });
  return "ok";
}

/** Email link token. target = "<userId>:<email>" so a changed email invalidates old links. */
export async function createEmailToken(userId: string, email: string) {
  const target = `${userId}:${email}`;
  if ((await sendsInLastHour(target, "email_verify")) >= OTP_MAX_SENDS_PER_HOUR) return null;
  const token = randomBytes(32).toString("base64url");
  await prisma.otpCode.create({
    data: { target, purpose: "email_verify", codeHash: hash(token, "email"), expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS) },
  });
  return token;
}

/** Returns { userId, email } when valid; consumes the token. */
export async function consumeEmailToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const otp = await prisma.otpCode.findFirst({ where: { purpose: "email_verify", codeHash: hash(token, "email") } });
  if (!otp || otp.expiresAt < new Date()) return null;
  await prisma.otpCode.delete({ where: { id: otp.id } });
  const idx = otp.target.indexOf(":");
  return { userId: otp.target.slice(0, idx), email: otp.target.slice(idx + 1) };
}
