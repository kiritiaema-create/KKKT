export type AdminRouteAccess = "loading" | "login" | "catalog" | "allowed";

export function getAdminRouteAccess(
  loading: boolean,
  authenticated: boolean,
  isAdmin: boolean,
): AdminRouteAccess {
  if (loading) return "loading";
  if (!authenticated) return "login";
  if (!isAdmin) return "catalog";
  return "allowed";
}
