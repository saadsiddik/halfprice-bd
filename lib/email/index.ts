import "server-only";
import { conf } from "@/lib/integrations";
import nodemailer from "nodemailer";

/**
 * Email behind one interface.
 * EMAIL_PROVIDER = "console" (default) | "smtp" | "resend"
 *  smtp:   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE ("true" for port 465)
 *  resend: RESEND_API_KEY
 * EMAIL_FROM = "HalfPrice BD <no-reply@yourdomain.com>"
 */
export type Mail = { to: string; subject: string; html: string; text: string };

export interface EmailProvider {
  name: string;
  send(mail: Mail): Promise<void>;
}

const from = () => conf("EMAIL_FROM") || "HalfPrice BD <no-reply@localhost>";

const consoleProvider: EmailProvider = {
  name: "console",
  async send(mail) {
    console.log(`[email:console] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
  },
};

const smtpProvider: EmailProvider = {
  name: "smtp",
  async send(mail) {
    const port = Number(conf("SMTP_PORT") || 587);
    const transport = nodemailer.createTransport({
      host: conf("SMTP_HOST"),
      port,
      secure: conf("SMTP_SECURE") ? conf("SMTP_SECURE") === "true" : port === 465,
      auth: conf("SMTP_USER") ? { user: conf("SMTP_USER"), pass: conf("SMTP_PASS") } : undefined,
    });
    await transport.sendMail({ from: from(), ...mail });
  },
};

const resendProvider: EmailProvider = {
  name: "resend",
  async send(mail) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${conf("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: from(), to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) throw new Error(`Resend failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  },
};

const providers: Record<string, EmailProvider> = { console: consoleProvider, smtp: smtpProvider, resend: resendProvider };

export function getEmailProvider(): EmailProvider {
  return providers[conf("EMAIL_PROVIDER") || "console"] ?? consoleProvider;
}

export const isEmailTestMode = () => getEmailProvider().name === "console";

export function verifyEmailTemplate({ name, link, locale }: { name: string; link: string; locale: string }): Omit<Mail, "to"> {
  const bn = locale === "bn";
  const subject = bn ? "আপনার ইমেইল যাচাই করুন — হাফপ্রাইস বিডি" : "Verify your email — HalfPrice BD";
  const hi = bn ? `হ্যালো ${name},` : `Hi ${name},`;
  const body = bn ? "নিচের বাটনে ক্লিক করে আপনার ইমেইল যাচাই করুন। লিংকটি ২৪ ঘণ্টা কাজ করবে।" : "Click the button below to verify your email. The link works for 24 hours.";
  const cta = bn ? "ইমেইল যাচাই করুন" : "Verify email";
  const html = `<!doctype html><html><body style="margin:0;background:#FBFAF7;font-family:Arial,sans-serif;color:#16151F">
<div style="max-width:480px;margin:32px auto;background:#fff;border:1px solid #EBE8E1;border-radius:20px;padding:32px">
<div style="display:inline-block;background:#FF5A3C;color:#fff;font-weight:800;font-size:20px;border-radius:10px;padding:6px 12px">½</div>
<p style="font-size:16px;margin:24px 0 8px">${hi}</p><p style="font-size:15px;line-height:1.6;color:#6B6A7B">${body}</p>
<a href="${link}" style="display:inline-block;margin-top:16px;background:#FF5A3C;color:#fff;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:999px">${cta}</a>
<p style="font-size:12px;color:#6B6A7B;margin-top:24px;word-break:break-all">${link}</p></div></body></html>`;
  return { subject, html, text: `${hi}\n\n${body}\n\n${link}` };
}
