import { getTranslations } from "next-intl/server";
import { LayoutDashboard, LogOut, ShieldCheck, Crown, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/session";
import { buttonVariants } from "@/components/ui/button";
import { Avatar } from "@/components/profile/avatar";
import { logoutAction } from "@/app/actions/auth";

export async function UserMenu() {
  const t = await getTranslations("nav");
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="hidden items-center gap-2 md:flex">
        <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>{t("login")}</Link>
        <Link href="/register" className={buttonVariants({ variant: "ink", size: "sm" })}>{t("register")}</Link>
      </div>
    );
  }

  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-transparent p-1 pr-3 hover:border-border hover:bg-surface [&::-webkit-details-marker]:hidden">
        <Avatar src={user.image} name={user.name} size={32} />
        <span className="hidden max-w-28 truncate text-sm font-semibold md:inline">{user.name}</span>
      </summary>
      <div className="card absolute right-0 z-50 mt-2 w-60 p-2">
        <MenuLink href="/dashboard" icon={<LayoutDashboard className="text-brand" />} label={t("dashboard")} />
        <MenuLink href={`/seller/${user.id}`} icon={<UserRound className="text-sky" />} label={t("myProfile")} />
        {(user.role === "MODERATOR" || user.role === "ADMIN") && (
          <MenuLink href="/moderator" icon={<ShieldCheck className="text-leaf" />} label={t("moderator")} />
        )}
        {user.role === "ADMIN" && <MenuLink href="/admin" icon={<Crown className="text-tangerine" />} label={t("admin")} />}
        <div className="my-1 h-px bg-border" />
        <form action={logoutAction}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-danger hover:bg-danger/5 [&_svg]:size-4">
            <LogOut /> {t("logout")}
          </button>
        </form>
      </div>
    </details>
  );
}

function MenuLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-foreground/5 [&_svg]:size-4">
      {icon} {label}
    </Link>
  );
}
