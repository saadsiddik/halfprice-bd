import createIntlMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { routing } from "@/i18n/routing";
import { getSetting } from "@/lib/settings";
import { GUEST_ONLY, canAccess, requiredRolesFor, stripLocale, type AppRole } from "@/lib/roles";

const intl = createIntlMiddleware(routing);

/**
 * Runs before every page and API request:
 * 1. Role checks for /admin, /moderator, /dashboard, /checkout (pages and /api/<area>).
 * 2. Locale routing (/bn/... vs /...).
 * Layouts, server actions and route handlers check roles again on the server.
 */
/** Pages a visitor can still open during maintenance (so staff can log in). */
const MAINTENANCE_OPEN = ["/login", "/maintenance", "/forbidden"];

export default auth(async (req) => {
  const { pathname, search } = req.nextUrl;
  const role = req.auth?.user?.role as AppRole | undefined;
  const status = req.auth?.user?.status;

  // ---- API routes: role-gate /api/admin/* and /api/moderator/*, skip i18n
  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/auth/")) return NextResponse.next();
    const area = pathname.replace(/^\/api/, "");
    if (requiredRolesFor(area) && !canAccess(role, area)) {
      return NextResponse.json({ error: role ? "forbidden" : "unauthorized" }, { status: role ? 403 : 401 });
    }
    return NextResponse.next();
  }

  const localePrefix = pathname.match(/^\/(bn|en)(?=\/|$)/)?.[0] ?? "";
  const path = stripLocale(pathname);
  const to = (p: string) => new URL(`${localePrefix === "/en" ? "" : localePrefix}${p}`, req.nextUrl);

  // ---- Maintenance mode: everyone except staff sees the maintenance page (503)
  if (role !== "ADMIN" && role !== "MODERATOR" && !MAINTENANCE_OPEN.includes(path) && (await getSetting("maintenance_mode").catch(() => false))) {
    const locale = localePrefix.slice(1) || routing.defaultLocale;
    return NextResponse.rewrite(new URL(`/${locale}/maintenance`, req.nextUrl), { status: 503, headers: { "Retry-After": "600" } });
  }

  // ---- Signed-in users don't need login/register
  if (role && GUEST_ONLY.includes(path)) {
    return NextResponse.redirect(to("/dashboard"));
  }

  // ---- Protected areas
  if (requiredRolesFor(path)) {
    if (!role) {
      const login = to("/login");
      login.searchParams.set("callbackUrl", pathname + search);
      return NextResponse.redirect(login);
    }
    if (!canAccess(role, path)) {
      // Rewrite straight to the internal [locale] route; URL in the browser stays the same.
      const locale = localePrefix.slice(1) || routing.defaultLocale;
      return NextResponse.rewrite(new URL(`/${locale}/forbidden`, req.nextUrl), { status: 403 });
    }
    // Suspended accounts cannot order (checkout). Posting is blocked in server actions.
    if (status === "SUSPENDED" && (path.startsWith("/checkout") || path.startsWith("/cart"))) {
      return NextResponse.redirect(to("/dashboard?suspended=1"));
    }
  }

  return intl(req);
});

export const config = {
  // Everything except Next internals and files with an extension (images, fonts, .glb …)
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
