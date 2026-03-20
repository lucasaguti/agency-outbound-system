import type { AuthSession, RouteSurface } from "./types";

export function canAccessSurface(session: AuthSession | null, surface: RouteSurface): boolean {
  if (!session) return false;

  if (session.principalType === "client") {
    return surface === "client";
  }

  if (session.principalType === "operator") {
    if (surface === "operator") return true;
    if (surface === "admin") return true;
    return false;
  }

  return false;
}

export function getDeniedReason(surface: RouteSurface): string {
  if (surface === "client") {
    return "Client portal requires a client token.";
  }

  return "Admin/Operator surfaces require an operator token.";
}
