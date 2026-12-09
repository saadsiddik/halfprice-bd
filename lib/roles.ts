/** Pure role rules — safe to import from proxy, server and client code. */
export type AppRole = "USER" | "MODERATOR" | "ADMIN";

/** Which roles may open each protected area. Order matters: first match wins. */
export const AREA_ROLES: { prefix: string; roles: AppRole[] }[] = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/moderator", roles: ["MODERATOR", "ADMIN"] },
  { prefix: "/dashboard", roles: ["USER", "MODERATOR", "ADMIN"] },
  { prefix: "/checkout", roles: ["USER", "MODERATOR", "ADMIN"] },
  { prefix: "/cart", roles: ["USER", "MODERATOR", "ADMIN"] },
  { prefix: "/order", roles: ["USER", "MODERATOR", "ADMIN"] },
  { prefix: "/pay", roles: ["USER", "MODERATOR", "ADMIN"] },
];

/** Pages only for signed-out visitors. */
export const GUEST_ONLY = ["/login", "/register"];

export function requiredRolesFor(pathname: string): AppRole[] | null {
  const hit = AREA_ROLES.find((a) => pathname === a.prefix || pathname.startsWith(a.prefix + "/"));
  return hit ? hit.roles : null;
}

export function canAccess(role: AppRole | undefined, pathname: string) {
  const roles = requiredRolesFor(pathname);
  if (!roles) return true;
  return !!role && roles.includes(role);
}

/** Strip a leading /bn or /en locale prefix. */
export function stripLocale(pathname: string) {
  return pathname.replace(/^\/(en|bn)(?=\/|$)/, "") || "/";
}
