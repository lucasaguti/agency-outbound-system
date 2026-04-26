import type { AuthSession, RouteSurface } from "./types";

export function isOperatorRole(role: string): boolean {
  return role === "ADMIN" || role === "OPERATOR";
}

export function isClientPortalAllowed(session: AuthSession | null): boolean {
  if (!session) return false;
  if (session.principalType !== "client") return false;
  if (!session.clientId) return false;
  if (session.ownershipAccountType === "BUSINESS") return false;
  return true;
}

export function isFullClientAccountProductEnabled(): boolean {
  // v1.5 explicit boundary: no broad full client-account product track.
  // Client surfaces are intentionally retained for contained agency-managed transparency use-cases.
  return false;
}

export function canAccessSurface(session: AuthSession | null, surface: RouteSurface): boolean {
  if (!session) return false;

  if (session.principalType === "client") {
    return surface === "client" && isClientPortalAllowed(session);
  }

  if (session.principalType === "operator") {
    if (!isOperatorRole(session.role)) return false;
    return surface === "admin" || surface === "operator";
  }

  return false;
}

export function getDefaultSurface(session: AuthSession | null): RouteSurface {
  if (!session) return "operator";
  if (session.principalType === "client") return "client";
  if (session.principalType === "operator" && session.role === "ADMIN") return "admin";
  return "operator";
}

export function getDefaultRoute(session: AuthSession | null): `/${RouteSurface}` {
  return `/${getDefaultSurface(session)}`;
}

export function getVisibleSurfaces(session: AuthSession | null): RouteSurface[] {
  const surfaces: RouteSurface[] = ["admin", "operator", "client"];
  return surfaces.filter((surface) => canAccessSurface(session, surface));
}

export function getDeniedReason(surface: RouteSurface, session?: AuthSession | null): string {
  if (surface === "client") {
    if (session?.ownershipAccountType === "BUSINESS") {
      return "Client portal is agency-only in v1.5; business contexts are redirected to operator/admin surfaces.";
    }
    return "Client portal requires a client session.";
  }

  return "Admin/Operator surfaces require an operator session.";
}

export function getSurfaceFromPathname(pathname: string): RouteSurface | null {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/operator")) return "operator";
  if (pathname.startsWith("/client")) return "client";
  return null;
}

export function canAccessPathname(session: AuthSession | null, pathname: string): boolean {
  const surface = getSurfaceFromPathname(pathname);
  if (!surface) return true;
  return canAccessSurface(session, surface);
}

