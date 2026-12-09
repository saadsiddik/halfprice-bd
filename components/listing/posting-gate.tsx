import { getTranslations } from "next-intl/server";
import { Lock, Phone, ShieldAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";

/** Shown instead of the wizard when the user can't post yet. */
export async function PostingGate({ reason, max }: { reason: "phone" | "limit" | "suspended"; max: number }) {
  const t = await getTranslations("listing");
  const cfg = {
    phone: { icon: <Phone className="size-7" />, color: "#12A150", href: "/dashboard/profile#phone", cta: t("gatePhoneCta") },
    limit: { icon: <Lock className="size-7" />, color: "#F26A00", href: "/dashboard/profile", cta: t("gateLimitCta") },
    suspended: { icon: <ShieldAlert className="size-7" />, color: "#E5383B", href: "/help", cta: t("gateSuspendedCta") },
  }[reason];
  return (
    <div className="card flex flex-col items-center gap-4 p-8 text-center sm:p-12">
      <IconTile color={cfg.color} className="size-16 rounded-3xl">{cfg.icon}</IconTile>
      <h2 className="font-display text-2xl font-extrabold">{t(`gate_${reason}_title`)}</h2>
      <p className="max-w-md text-muted">{t(`gate_${reason}_body`, { max })}</p>
      <Link href={cfg.href} className={buttonVariants({ size: "lg" })}>{cfg.cta}</Link>
    </div>
  );
}
