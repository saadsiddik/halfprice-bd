import { z } from "zod";

/** Normalise Bangladeshi mobile numbers to 01XXXXXXXXX. Returns null if invalid. */
export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "").replace(/^\+/, "");
  const local = digits.startsWith("880") ? "0" + digits.slice(3) : digits;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}

export function isEmail(value: string) {
  return z.email().safeParse(value).success;
}

/** "identifier" = phone number or email. */
export function parseIdentifier(raw: string): { email: string } | { phone: string } | null {
  const v = raw.trim();
  if (isEmail(v)) return { email: v.toLowerCase() };
  const phone = normalizeBdPhone(v);
  return phone ? { phone } : null;
}

export const passwordSchema = z
  .string()
  .min(8, "password_min")
  .max(72, "password_max")
  .regex(/[A-Za-z]/, "password_letter")
  .regex(/\d/, "password_number");

export const registerSchema = z
  .object({
    name: z.string().trim().min(3, "name_min").max(80),
    identifier: z.string().trim().min(1, "identifier_required"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "password_mismatch" })
  .refine((d) => parseIdentifier(d.identifier) !== null, { path: ["identifier"], message: "identifier_invalid" });

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "identifier_required"),
  password: z.string().min(1, "password_required"),
});
