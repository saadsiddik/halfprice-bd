import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { PanelShell } from "@/components/layout/panel-shell";
import { PanelNav } from "@/components/layout/panel-nav";
import { userBuyingMenu, userSellingMenu, userSharedMenu } from "@/config/panels";

export const metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser("/dashboard");
  const t = await getTranslations("nav");
  return (
    <PanelShell title={t("dashboard")} nav={<PanelNav variant="user" selling={userSellingMenu} buying={userBuyingMenu} shared={userSharedMenu} />}>
      {children}
    </PanelShell>
  );
}
