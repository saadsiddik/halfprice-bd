import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { PanelShell } from "@/components/layout/panel-shell";
import { PanelNav } from "@/components/layout/panel-nav";
import { moderatorMenu } from "@/config/panels";

export const metadata = { robots: { index: false } };

export default async function ModeratorLayout({ children }: { children: ReactNode }) {
  await requireRole(["MODERATOR", "ADMIN"], "/moderator");
  const t = await getTranslations("nav");
  return <PanelShell title={t("moderator")} nav={<PanelNav variant="staff" items={moderatorMenu} />}>{children}</PanelShell>;
}
