import { getTranslations } from "next-intl/server";
import { LayoutDashboard, LogOut, ShieldCheck, Crown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/session";
import { buttonVariants } from "@/components/ui/button";
import { logoutAction } from "@/app/actions/auth";

export async function UserMenu() {
  const t = await getTranslations("nav");
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="hidden items-center gap-2 md:flex">
        <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>{t("login")}</Link>
        <Link href="/register" className={buttonVariants({ size: "sm" })}>{t("register")}</Link>
      </div>
    );
  }

  const initial = (user.name ?? user.email ?? "U").charAt(0).toUpperCase();
  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 pr-3 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <span className="grid size-8 place-items-center rounded-full bg-tier-60 font-display text-sm font-bold text-[#0B0B14]">{initial}</span>
        <span className="hidden max-w-28 truncate text-sm font-semibold md:inline">{user.name}</span>
      </summary>
      <div className="glass absolute right-0 z-50 mt-2 w-56 p-2 shadow-2xl">
        <MenuLink href="/dashboard" icon={<LayoutDashboard />} label={t("dashboard")} />
        {(user.role === "MODERATOR" || user.role === "ADMIN") && (
          <MenuLink href="/moderator" icon={<ShieldCheck />} label={t("moderator")} />
        )}
        {user.role === "ADMIN" && <MenuLink href="/admin" icon={<Crown />} label={t("admin")} />}
        <form action={logoutAction}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-danger hover:bg-surface [&_svg]:size-4">
            <LogOut /> {t("logout")}
          </button>
        </form>
      </div>
    </details>
  );
}

function MenuLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-surface [&_svg]:size-4">
      {icon} {label}
    </Link>
  );
}
