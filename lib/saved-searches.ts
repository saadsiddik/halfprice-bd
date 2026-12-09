import "server-only";
import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notify";
import { newMatches } from "@/lib/data/deals";
import { dealQueryString, parseDealQuery } from "@/lib/deal-query";

export const MAX_SAVED_SEARCHES = 20;

let running = false;
let again = false; // a forced run asked for while another was going: do one more pass afterwards
let lastRun = 0;
/**
 * Saved-search alerts. Each saved search remembers when it was last checked, so a run only
 * looks at deals approved since then and nothing is missed or sent twice.
 * Called after a moderator approves a deal and lazily from listing pages (at most every 2 minutes; no cron needed).
 */
export async function runSavedSearchAlerts(force = false): Promise<number> {
  if (running) { if (force) again = true; return 0; }
  if (!force && Date.now() - lastRun < 120_000) return 0;
  running = true;
  lastRun = Date.now();
  let sent = 0;
  try {
    const searches = await prisma.savedSearch.findMany({
      where: { notify: true, user: { deletedAt: null, status: "ACTIVE" } },
      select: { id: true, userId: true, query: true, label: true, lastCheckedAt: true },
      orderBy: { lastCheckedAt: "asc" },
      take: 2000,
    });
    for (const s of searches) {
      const checkedAt = new Date();
      const q = parseDealQuery(s.query as Record<string, string>);
      const m = await newMatches(q, s.lastCheckedAt);
      await prisma.savedSearch.update({ where: { id: s.id }, data: { lastCheckedAt: checkedAt } });
      if (!m.count) continue;
      const name = s.label || q.q || "";
      const list = m.titles.slice(0, 3).join(", ");
      await notify(s.userId, {
        type: "saved_search",
        title: { en: `${m.count} new deal${m.count > 1 ? "s" : ""} for “${name || "your search"}”`, bn: `“${name || "আপনার খোঁজ"}” এর জন্য ${m.count}টি নতুন ডিল` },
        body: { en: list, bn: list },
        link: `/search?${dealQueryString(q)}`,
        email: true,
      });
      sent++;
    }
  } finally {
    running = false;
  }
  if (again) { again = false; sent += await runSavedSearchAlerts(true); }
  return sent;
}
