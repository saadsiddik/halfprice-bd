import "server-only";
import { loadIntegrations } from "@/lib/integrations";
import { prisma } from "@/lib/prisma";
import { getSmsProvider } from "@/lib/sms";
import { getEmailProvider } from "@/lib/email";
import { siteConfig } from "@/config/site";

type Bi = { en: string; bn: string };
export type NotifyInput = {
  type: string;
  title: Bi;
  body: Bi;
  /** app path, e.g. "/dashboard/listings" (no locale prefix) */
  link?: string;
  /** also send by SMS / email (only to a verified phone / email) */
  sms?: boolean;
  email?: boolean;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Simple branded email for notifications. */
export function noticeEmail(title: string, body: string, link: string | undefined, locale: string) {
  const url = link ? `${siteUrl()}${locale === "bn" ? "/bn" : ""}${link}` : siteUrl();
  const cta = locale === "bn" ? "দেখুন" : "Open";
  const html = `<!doctype html><html><body style="margin:0;background:#FBFAF7;font-family:Arial,sans-serif;color:#16151F">
<div style="max-width:480px;margin:32px auto;background:#fff;border:1px solid #EBE8E1;border-radius:20px;padding:32px">
<div style="display:inline-block;background:#FF5A3C;color:#fff;font-weight:800;font-size:20px;border-radius:10px;padding:6px 12px">½</div>
<h1 style="font-size:20px;margin:24px 0 8px">${esc(title)}</h1><p style="font-size:15px;line-height:1.6;color:#6B6A7B;white-space:pre-line">${esc(body)}</p>
<a href="${url}" style="display:inline-block;margin-top:16px;background:#FF5A3C;color:#fff;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:999px">${cta}</a>
</div></body></html>`;
  return { subject: `${title} — ${siteConfig.name}`, html, text: `${title}\n\n${body}\n\n${url}` };
}

/**
 * In-app notification (always) + optional SMS/email. Text is stored in the user's language.
 * SMS/email failures are logged, never thrown: the decision that caused the notice already happened.
 */
export async function notify(userId: string, n: NotifyInput) {
  await loadIntegrations();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { locale: true, phone: true, phoneVerifiedAt: true, email: true, emailVerifiedAt: true, notifySms: true, notifyEmail: true, deletedAt: true },
  });
  if (!user || user.deletedAt) return;
  const lang = user.locale === "bn" ? "bn" : "en";
  const title = n.title[lang];
  const body = n.body[lang];
  await prisma.notification.create({ data: { userId, type: n.type, title, body, link: n.link } });

  if (n.sms && user.notifySms && user.phone && user.phoneVerifiedAt) {
    await getSmsProvider().send(user.phone, `${siteConfig.name}: ${title}. ${body}`.slice(0, 300)).catch((e) => console.error("[notify:sms]", e));
  }
  if (n.email && user.notifyEmail && user.email && user.emailVerifiedAt) {
    await getEmailProvider().send({ to: user.email, ...noticeEmail(title, body, n.link, lang) }).catch((e) => console.error("[notify:email]", e));
  }
}

/** Notify every user with one of the given roles (e.g. new item in the review queue). */
export async function notifyRoles(roles: ("MODERATOR" | "ADMIN")[], n: Omit<NotifyInput, "sms" | "email">, exceptUserId?: string) {
  const staff = await prisma.user.findMany({ where: { role: { in: roles }, status: "ACTIVE", NOT: exceptUserId ? { id: exceptUserId } : undefined }, select: { id: true, locale: true } });
  if (!staff.length) return;
  await prisma.notification.createMany({
    data: staff.map((s) => {
      const lang = s.locale === "bn" ? "bn" : "en";
      return { userId: s.id, type: n.type, title: n.title[lang], body: n.body[lang], link: n.link };
    }),
  });
}
