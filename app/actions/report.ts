"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { notify, notifyRoles } from "@/lib/notify";
import { limited } from "@/lib/rate-limit";
import { REPORT_ACTIONS, REPORT_REASONS, type ReportAction } from "@/lib/reports";

const REASON_EN: Record<(typeof REPORT_REASONS)[number], string> = {
  fake_discount: "Fake discount", wrong_item: "Wrong or different item", fraud: "Fraud or scam", abuse: "Abuse or harassment", other: "Other",
};

const reportSchema = z.object({
  listingId: z.string().max(40).optional(),
  userId: z.string().max(40).optional(),
  reason: z.enum(REPORT_REASONS),
  note: z.string().trim().max(1000).optional(),
}).refine((d) => !!d.listingId !== !!d.userId, { message: "target" });

export type ReportResult = { ok: true } | { ok: false; error: string };

/** A buyer reports a listing or a user. One open report per target per reporter; 10 a day. */
export async function submitReportAction(input: unknown): Promise<ReportResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const p = reportSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const d = p.data;
  if (d.reason === "other" && (d.note?.length ?? 0) < 5) return { ok: false, error: "note_required" };

  let targetName = "";
  if (d.listingId) {
    const l = await prisma.listing.findUnique({ where: { id: d.listingId }, select: { sellerId: true, title: true } });
    if (!l) return { ok: false, error: "not_found" };
    if (l.sellerId === user.id) return { ok: false, error: "own" };
    targetName = l.title;
  } else {
    const u = await prisma.user.findUnique({ where: { id: d.userId! }, select: { id: true, name: true } });
    if (!u) return { ok: false, error: "not_found" };
    if (u.id === user.id) return { ok: false, error: "own" };
    targetName = u.name ?? "user";
  }
  const dup = await prisma.report.count({ where: { reporterId: user.id, status: "open", listingId: d.listingId ?? null, userId: d.userId ?? null } });
  if (dup) return { ok: false, error: "already" };
  if (await limited(`report:${user.id}`, 10, 86400)) return { ok: false, error: "slow_down" };

  await prisma.report.create({ data: { reporterId: user.id, listingId: d.listingId, userId: d.userId, reason: d.reason, note: d.note || null } });
  await notifyRoles(["MODERATOR", "ADMIN"], {
    type: "report_new",
    title: { en: `New report: ${REASON_EN[d.reason]}`, bn: `নতুন রিপোর্ট: ${REASON_EN[d.reason]}` },
    body: { en: targetName, bn: targetName },
    link: "/moderator/reports",
  }, user.id);
  return { ok: true };
}


/**
 * Moderator/admin handles a report. All open reports on the same target are closed with it.
 * Staff can't act on their own listings or accounts, and moderators can't suspend staff.
 */
export async function handleReportAction(reportId: string, action: ReportAction, note: string): Promise<ReportResult> {
  const me = await getCurrentUser();
  if (!me || (me.role !== "MODERATOR" && me.role !== "ADMIN")) return { ok: false, error: "forbidden" };
  if (!(REPORT_ACTIONS as readonly string[]).includes(action)) return { ok: false, error: "invalid" };
  const reason = String(note ?? "").trim().slice(0, 500);
  if (action !== "dismiss" && reason.length < 5) return { ok: false, error: "reason_required" };

  const r = await prisma.report.findUnique({ where: { id: String(reportId) }, include: { listing: { select: { id: true, sellerId: true, title: true, status: true, approvedTierId: true } } } });
  if (!r || r.status !== "open") return { ok: false, error: "already" };
  const targetUserId = r.userId ?? r.listing?.sellerId ?? null;
  if (targetUserId === me.id) return { ok: false, error: "own" };
  if (action === "remove_listing" && !r.listing) return { ok: false, error: "invalid" };

  const target = targetUserId ? await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, role: true, status: true } }) : null;
  if ((action === "warn" || action.startsWith("suspend")) && !target) return { ok: false, error: "invalid" };
  if (action.startsWith("suspend") && target && target.role !== "USER" && me.role !== "ADMIN") return { ok: false, error: "forbidden" };

  const days = action === "suspend_7" ? 7 : action === "suspend_30" ? 30 : 0;
  const until = days ? new Date(Date.now() + days * 86400_000) : null;
  await prisma.$transaction(async (tx) => {
    const sameTarget = r.listingId ? { listingId: r.listingId } : { userId: r.userId };
    await tx.report.updateMany({ where: { status: "open", ...sameTarget }, data: { status: action === "dismiss" ? "dismissed" : "actioned", action, handledById: me.id, handledAt: new Date() } });
    if (action === "remove_listing" && r.listing) {
      await tx.listing.update({ where: { id: r.listing.id }, data: { status: "REMOVED", moderatorNote: reason } });
      await tx.moderationAction.create({ data: { listingId: r.listing.id, moderatorId: me.id, action: "remove", oldTierId: r.listing.approvedTierId, reason: `Report: ${reason}` } });
    }
    if (action === "warn" && target) await tx.user.update({ where: { id: target.id }, data: { warnCount: { increment: 1 } } });
    if (until && target && target.status !== "BANNED") await tx.user.update({ where: { id: target.id }, data: { status: "SUSPENDED", suspendedUntil: until, statusReason: reason } });
    await audit(me.id, `report.${action}`, "Report", r.id, { status: "open" }, { action, reason, targetUserId, listingId: r.listingId }, tx);
  });

  if (target && action !== "dismiss") {
    const msg = {
      remove_listing: { en: `Your listing “${r.listing?.title}” was removed`, bn: `আপনার বিজ্ঞাপন “${r.listing?.title}” সরানো হয়েছে` },
      warn: { en: "Warning from the HalfPrice team", bn: "HalfPrice টিমের সতর্কবার্তা" },
      suspend_7: { en: "Your account is suspended for 7 days", bn: "আপনার অ্যাকাউন্ট ৭ দিনের জন্য সাসপেন্ড" },
      suspend_30: { en: "Your account is suspended for 30 days", bn: "আপনার অ্যাকাউন্ট ৩০ দিনের জন্য সাসপেন্ড" },
    }[action];
    await notify(target.id, { type: `report_${action}`, title: msg, body: { en: `Reason: ${reason}`, bn: `কারণ: ${reason}` }, link: "/dashboard", sms: action !== "warn", email: true });
  }
  revalidatePath("/[locale]/moderator/reports", "page");
  return { ok: true };
}
