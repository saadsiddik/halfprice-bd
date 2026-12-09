import "server-only";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import type { AppRole } from "@/lib/roles";

/** Current session user or null. */
export async function getCurrentUser() {
  const session = await auth();
  return session?.user ?? null;
}

/**
 * Server-side guard for layouts, pages and server actions.
 * The proxy also checks roles, but every server entry point checks again.
 */
export async function requireRole(roles: AppRole[], returnTo?: string) {
  const user = await getCurrentUser();
  const locale = await getLocale();
  if (!user) {
    const href = returnTo ? `/login?callbackUrl=${encodeURIComponent(returnTo)}` : "/login";
    return redirect({ href, locale });
  }
  if (!roles.includes(user.role)) {
    return redirect({ href: "/forbidden", locale });
  }
  return user;
}

export async function requireUser(returnTo?: string) {
  return requireRole(["USER", "MODERATOR", "ADMIN"], returnTo);
}
