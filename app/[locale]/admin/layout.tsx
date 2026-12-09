import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { PanelShell } from "@/components/layout/panel-shell";
import { PanelNav } from "@/components/layout/panel-nav";
import { adminMenu } from "@/config/panels";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole(["ADMIN"], "/admin");
  const t = await getTranslations("nav");
  return <PanelShell title={t("admin")} nav={<PanelNav variant="staff" items={adminMenu} />}>{children}</PanelShell>;
}
