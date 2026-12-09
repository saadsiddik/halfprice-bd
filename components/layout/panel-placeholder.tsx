import { getTranslations } from "next-intl/server";
import { Construction } from "lucide-react";
import { allPanelItems } from "@/config/panels";
import { PanelHeading } from "./panel-shell";

/** Shown for panel sections that later phases fill in. */
export async function PanelPlaceholder({ href }: { href: string }) {
  const t = await getTranslations("panel");
  const item = allPanelItems.find((i) => i.href === href);
  return (
    <>
      <PanelHeading title={item ? t(item.key as never) : href} />
      <div className="glass flex flex-col items-center gap-3 px-6 py-16 text-center">
        <Construction className="size-10 text-tier-80" />
        <p className="text-muted">{t("placeholder")}</p>
      </div>
    </>
  );
}
