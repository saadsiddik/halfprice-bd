"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { getLocale } from "next-intl/server";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { loginSchema, parseIdentifier, registerSchema } from "@/lib/validators";
import { recalculateProfileScore } from "@/lib/score";
import { clientIp, limited } from "@/lib/rate-limit";

export type AuthFormState = {
  error?: string;
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
};

/** Only allow same-site relative redirects (blocks open-redirects like //evil.com). */
function safeCallback(raw: FormDataEntryValue | null) {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/dashboard";
}

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0]);
    out[k] ??= i.message;
  }
  return out;
}

export async function loginAction(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { identifier: String(formData.get("identifier") ?? ""), password: String(formData.get("password") ?? "") };
  const values = { identifier: raw.identifier };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues), values };

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: safeCallback(formData.get("callbackUrl")) });
    return {};
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code;
      return { error: code === "banned" ? "banned" : code === "rateLimited" ? "rateLimited" : "invalidCredentials", values };
    }
    throw e; // NEXT_REDIRECT must propagate
  }
}

export async function registerAction(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    identifier: String(formData.get("identifier") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  const values = { name: raw.name, identifier: raw.identifier };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues), values };

  // 5 new accounts per IP per hour stops bulk sign-ups
  if (await limited(`register:${await clientIp()}`, 5, 3600)) return { error: "rateLimited", values };
  const where = parseIdentifier(parsed.data.identifier)!;
  const exists = await prisma.user.findUnique({ where, select: { id: true } });
  if (exists) return { error: "exists", values };

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      ...where,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      // texts, emails and notifications go out in the language they signed up in
      locale: (await getLocale()) === "bn" ? "bn" : "en",
    },
  });
  await recalculateProfileScore(user.id);

  try {
    // Phone accounts go to OTP verification next (built in Phase 2).
    const next = "phone" in where ? "/verify-phone" : "/verify-email";
    await signIn("credentials", { identifier: parsed.data.identifier, password: parsed.data.password, redirectTo: next });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { error: "generic", values };
    throw e;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
