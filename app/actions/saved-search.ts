"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { dealQueryString, parseDealQuery } from "@/lib/deal-query";
import { MAX_SAVED_SEARCHES } from "@/lib/saved-searches";

export type SavedResult = { ok: true; id?: string } | { ok: false; error: string };

/** Save the current search (its URL query). Re-saving the same search just turns alerts back on. */
export async function saveSearchAction(queryString: string, label?: string): Promise<SavedResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const q = parseDealQuery(Object.fromEntries(new URLSearchParams(String(queryString ?? "").slice(0, 2000))));
  const canonical = Object.fromEntries(new URLSearchParams(dealQueryString(q, ["sort"])));
  if (!Object.keys(canonical).length) return { ok: false, error: "empty" };
  const mine = await prisma.savedSearch.findMany({ where: { userId: user.id }, select: { id: true, query: true } });
  const same = mine.find((s) => JSON.stringify(s.query) === JSON.stringify(canonical));
  if (same) {
    await prisma.savedSearch.update({ where: { id: same.id }, data: { notify: true } });
    return { ok: true, id: same.id };
  }
  if (mine.length >= MAX_SAVED_SEARCHES) return { ok: false, error: "too_many" };
  const row = await prisma.savedSearch.create({ data: { userId: user.id, query: canonical, label: String(label ?? "").trim().slice(0, 60) || q.q || null, lastCheckedAt: new Date() } });
  revalidatePath("/[locale]/dashboard/saved-searches", "page");
  return { ok: true, id: row.id };
}

export async function updateSavedSearchAction(id: string, change: { notify?: boolean; remove?: boolean }): Promise<SavedResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  const row = await prisma.savedSearch.findFirst({ where: { id: String(id), userId: user.id } });
  if (!row) return { ok: false, error: "not_found" };
  if (change.remove) await prisma.savedSearch.delete({ where: { id: row.id } });
  else if (typeof change.notify === "boolean") await prisma.savedSearch.update({ where: { id: row.id }, data: { notify: change.notify, ...(change.notify ? { lastCheckedAt: new Date() } : {}) } });
  revalidatePath("/[locale]/dashboard/saved-searches", "page");
  return { ok: true };
}
