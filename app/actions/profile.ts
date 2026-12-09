"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { updateSession } from "@/auth";
import { getCurrentUser } from "@/lib/session";
import { recalculateProfileScore } from "@/lib/score";
import { getSetting } from "@/lib/settings";
import { deleteStored, keyFromUrl, publicUrl, saveImage, UploadError } from "@/lib/storage";
import { createEmailToken, createPhoneOtp, verifyPhoneOtp } from "@/lib/otp";
import { getSmsProvider, isSmsTestMode } from "@/lib/sms";
import { getEmailProvider, isEmailTestMode, verifyEmailTemplate } from "@/lib/email";
import { isValidLocation } from "@/config/locations";
import { isEmail, normalizeBdPhone, passwordSchema } from "@/lib/validators";
import { siteConfig } from "@/config/site";

/** Every profile action returns this. scoreBefore/After drive the "+10%" celebration. */
export type ActionResult = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  scoreBefore?: number;
  scoreAfter?: number;
  /** Only in SMS/email test mode (no gateway configured): shown on screen so you can test. */
  devCode?: string;
  devLink?: string;
  /** Step of a multi-step form, e.g. "code_sent" for phone OTP. */
  stage?: string;
  ts?: number;
};

async function activeUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("unauthorized");
  return user;
}

async function finish(userId: string, extra: ActionResult = {}): Promise<ActionResult> {
  const { before, after } = await recalculateProfileScore(userId);
  await updateSession({});
  revalidatePath("/[locale]/dashboard", "layout");
  revalidatePath(`/[locale]/seller/${userId}`, "page");
  return { ok: true, scoreBefore: before, scoreAfter: after, ts: Date.now(), ...extra };
}

function firstErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
}

// ---------------------------------------------------------------- basics

const basicsSchema = z.object({
  name: z.string().trim().min(3, "name_min").max(80, "name_max"),
  bio: z.string().trim().max(500, "bio_max"),
});

export async function updateBasicsAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const parsed = basicsSchema.safeParse({ name: fd.get("name") ?? "", bio: fd.get("bio") ?? "" });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error.issues) };
  await prisma.user.update({ where: { id: user.id }, data: { name: parsed.data.name, bio: parsed.data.bio || null } });
  return finish(user.id);
}

// ---------------------------------------------------------------- location

export async function updateLocationAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const division = String(fd.get("division") ?? "");
  const district = String(fd.get("district") ?? "");
  const area = String(fd.get("area") ?? "").trim();
  const fieldErrors: Record<string, string> = {};
  if (!isValidLocation(division, district)) fieldErrors.district = "location_invalid";
  if (area.length < 2 || area.length > 80) fieldErrors.area = "area_invalid";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  await prisma.user.update({ where: { id: user.id }, data: { division, district, area } });
  return finish(user.id);
}

// ---------------------------------------------------------------- avatar

export async function uploadAvatarAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const file = fd.get("avatar");
  if (!(file instanceof File)) return { error: "upload_empty" };
  try {
    const key = await saveImage(file, "avatars");
    const old = await prisma.user.findUnique({ where: { id: user.id }, select: { avatarUrl: true } });
    await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: publicUrl(key) } });
    await deleteStored(keyFromUrl(old?.avatarUrl));
    return finish(user.id);
  } catch (e) {
    if (e instanceof UploadError) return { error: `upload_${e.code}` };
    throw e;
  }
}

export async function removeAvatarAction(): Promise<ActionResult> {
  const user = await activeUser();
  const old = await prisma.user.findUnique({ where: { id: user.id }, select: { avatarUrl: true } });
  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: null } });
  await deleteStored(keyFromUrl(old?.avatarUrl));
  return finish(user.id);
}

// ---------------------------------------------------------------- phone OTP

export async function sendPhoneOtpAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const phone = normalizeBdPhone(String(fd.get("phone") ?? ""));
  if (!phone) return { fieldErrors: { phone: "phone_invalid" } };

  const taken = await prisma.user.findFirst({ where: { phone, NOT: { id: user.id } }, select: { id: true } });
  if (taken) return { fieldErrors: { phone: "phone_taken" } };

  const code = await createPhoneOtp(phone);
  if (!code) return { error: "otp_rate_limited" };

  const locale = await getLocale();
  const brand = locale === "bn" ? siteConfig.nameBn : siteConfig.name;
  const message = locale === "bn"
    ? `${brand}: আপনার যাচাই কোড ${code}। ৫ মিনিট কাজ করবে। কাউকে বলবেন না।`
    : `${brand}: your verification code is ${code}. Valid for 5 minutes. Don't share it.`;
  try {
    await getSmsProvider().send(phone, message);
  } catch (e) {
    console.error("[sms] send failed", e);
    return { error: "sms_failed" };
  }
  return { ok: true, stage: "code_sent", ts: Date.now(), devCode: isSmsTestMode() ? code : undefined };
}

export async function verifyPhoneOtpAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const phone = normalizeBdPhone(String(fd.get("phone") ?? ""));
  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  if (!phone) return { fieldErrors: { phone: "phone_invalid" }, stage: "code_sent" };

  const result = await verifyPhoneOtp(phone, code);
  if (result !== "ok") return { fieldErrors: { code: `otp_${result}` }, stage: "code_sent" };

  const taken = await prisma.user.findFirst({ where: { phone, NOT: { id: user.id } }, select: { id: true } });
  if (taken) return { fieldErrors: { phone: "phone_taken" } };

  await prisma.user.update({ where: { id: user.id }, data: { phone, phoneVerifiedAt: new Date() } });
  return finish(user.id, { stage: "verified" });
}

// ---------------------------------------------------------------- email verification

async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function sendEmailVerificationAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!isEmail(email)) return { fieldErrors: { email: "email_invalid" } };

  const taken = await prisma.user.findFirst({ where: { email, NOT: { id: user.id } }, select: { id: true } });
  if (taken) return { fieldErrors: { email: "email_taken" } };

  const current = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, name: true } });
  if (current.email !== email) {
    // New/changed email starts unverified.
    await prisma.user.update({ where: { id: user.id }, data: { email, emailVerifiedAt: null } });
  }

  const token = await createEmailToken(user.id, email);
  if (!token) return { error: "otp_rate_limited" };

  const locale = await getLocale();
  const prefix = locale === "bn" ? "/bn" : "";
  const link = `${await siteOrigin()}${prefix}/verify-email?token=${token}`;
  try {
    await getEmailProvider().send({ to: email, ...verifyEmailTemplate({ name: current.name ?? "", link, locale }) });
  } catch (e) {
    console.error("[email] send failed", e);
    return { error: "email_failed" };
  }
  const res = await finish(user.id, { stage: "link_sent" });
  return { ...res, devLink: isEmailTestMode() ? link : undefined };
}

// ---------------------------------------------------------------- facebook step

export async function updateFacebookAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const raw = String(fd.get("facebookUrl") ?? "").trim();
  if (raw === "") {
    await prisma.user.update({ where: { id: user.id }, data: { facebookUrl: null } });
    return finish(user.id);
  }
  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return { fieldErrors: { facebookUrl: "facebook_invalid" } };
  }
  const host = url.hostname.replace(/^(www|m|web)\./, "");
  if (!["facebook.com", "fb.com"].includes(host) || url.pathname.length < 2) {
    return { fieldErrors: { facebookUrl: "facebook_invalid" } };
  }
  url.protocol = "https:";
  await prisma.user.update({ where: { id: user.id }, data: { facebookUrl: url.toString() } });
  return finish(user.id);
}

/** Honor-system "follow our page" click (only when admin picked follow_click mode). */
export async function markFacebookFollowAction(): Promise<ActionResult> {
  const user = await activeUser();
  if ((await getSetting("facebook_step_mode")) !== "follow_click") return { error: "generic" };
  await prisma.user.update({ where: { id: user.id }, data: { facebookStepDone: true } });
  return finish(user.id);
}

// ---------------------------------------------------------------- ID document

export async function submitIdDocAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const file = fd.get("idDoc");
  if (!(file instanceof File)) return { error: "upload_empty" };
  const current = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { idDocKey: true, idVerifiedAt: true } });
  if (current.idVerifiedAt) return { error: "id_already_verified" };
  try {
    const key = await saveImage(file, "id-docs");
    await prisma.user.update({ where: { id: user.id }, data: { idDocKey: key, idSubmittedAt: new Date() } });
    await deleteStored(current.idDocKey);
    // Let admins know there's a document to check.
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (admins.length) {
      await prisma.notification.createMany({
        data: admins.map((a) => ({ userId: a.id, type: "id_review", title: "ID document submitted", body: `User ${user.name ?? user.id} uploaded an ID for review.`, link: "/admin/users" })),
      });
    }
    return finish(user.id, { stage: "submitted" });
  } catch (e) {
    if (e instanceof UploadError) return { error: `upload_${e.code}` };
    throw e;
  }
}

// ---------------------------------------------------------------- settings

export async function changePasswordAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const current = String(fd.get("currentPassword") ?? "");
  const next = String(fd.get("newPassword") ?? "");
  const confirm = String(fd.get("confirmPassword") ?? "");
  const parsed = passwordSchema.safeParse(next);
  if (!parsed.success) return { fieldErrors: { newPassword: parsed.error.issues[0].message } };
  if (next !== confirm) return { fieldErrors: { confirmPassword: "password_mismatch" } };

  const db = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (db.passwordHash && !(await bcrypt.compare(current, db.passwordHash))) {
    return { fieldErrors: { currentPassword: "password_wrong" } };
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 12) } });
  return { ok: true, ts: Date.now() };
}

export async function updateLanguageAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await activeUser();
  const locale = String(fd.get("locale"));
  if (!["en", "bn"].includes(locale)) return { error: "generic" };
  await prisma.user.update({ where: { id: user.id }, data: { locale } });
  return { ok: true, ts: Date.now() };
}

/** Header language switch: remember it for signed-in people, so SMS, emails and notifications follow. */
export async function rememberLocaleAction(locale: string) {
  if (locale !== "en" && locale !== "bn") return;
  const user = await getCurrentUser();
  if (!user) return;
  await prisma.user.updateMany({ where: { id: user.id, locale: { not: locale } }, data: { locale } });
}

