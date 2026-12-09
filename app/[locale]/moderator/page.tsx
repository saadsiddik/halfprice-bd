import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { formatNumber, hoursAgo } from "@/lib/utils";

export default async function ModeratorHome() {
  await requireRole(["MODERATOR", "ADMIN"], "/moderator");
  const locale = await getLocale();
  const t = await getTranslations("panel");
  const dayAgo = hoursAgo(24);
  const [pending, changes, old] = await Promise.all([
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.listing.count({ where: { status: "CHANGES_REQUESTED" } }),
    prisma.listing.count({ where: { status: "PENDING", updatedAt: { lt: dayAgo } } }),
  ]);
  const counters = [
    { label: "Pending", value: pending, color: "var(--tier-60)" },
    { label: "Changes requested", value: changes, color: "var(--tier-80)" },
    { label: "Over 24 hours", value: old, color: "var(--tier-70)" },
  ];
  return (
    <>
      <PanelHeading title={t("reviewQueue")} subtitle={t("placeholder")} />
      <div className="grid gap-4 sm:grid-cols-3">
        {counters.map((c) => (
          <div key={c.label} className="card p-6" style={{ boxShadow: `inset 0 -3px 0 ${c.color}` }}>
            <p className="text-sm text-muted">{c.label}</p>
            <p className="mt-2 font-display text-4xl font-extrabold">{formatNumber(c.value, locale)}</p>
          </div>
        ))}
      </div>
    </>
  );
}
