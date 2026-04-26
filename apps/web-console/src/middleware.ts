import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { RouteSurface } from "@/lib/auth/types";

const ACCESS_TOKEN_COOKIE = "web-console.access-token";

function decodePayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  const payloadPart = parts[1];
  if (!payloadPart) return null;

  try {
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const raw = atob(padded);
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function readToken(request: NextRequest): string | null {
  const cookieToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (cookieToken) return cookieToken;

  const headerToken = request.headers.get("x-web-console-jwt");
  if (headerToken) return headerToken;

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function getSurfaceFromPathname(pathname: string): RouteSurface | null {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/operator")) return "operator";
  if (pathname.startsWith("/client")) return "client";
  return null;
}

function isClientPortalAllowedFromPayload(payload: Record<string, unknown>): boolean {
  const principalType = payload.principalType;
  const ownershipAccountType = payload.ownershipAccountType;
  const clientId = payload.clientId;

  if (principalType !== "client") return false;
  if (ownershipAccountType === "BUSINESS") return false;
  if (typeof clientId !== "string" || !clientId.trim()) return false;
  return true;
}

function canAccess(payload: Record<string, unknown>, surface: RouteSurface): boolean {
  const principalType = payload.principalType;
  const role = payload.role;

  if (principalType === "client") {
    return surface === "client" && isClientPortalAllowedFromPayload(payload);
  }

  if (principalType === "operator") {
    if (role !== "ADMIN" && role !== "OPERATOR") return false;
    return surface === "admin" || surface === "operator";
  }

  return false;
}

function getDefaultRoute(principalType: unknown, role: unknown): string {
  if (principalType === "client") return "/client";
  if (principalType === "operator" && role === "ADMIN") return "/admin";
  return "/operator";
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const surface = getSurfaceFromPathname(pathname);
  const isLogin = pathname === "/login";

  if (!surface && !isLogin) {
    return NextResponse.next();
  }

  const token = readToken(request);
  if (!token) {
    if (!surface) return NextResponse.next();

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const payload = decodePayload(token);
  if (!payload) {
    if (!surface) return NextResponse.next();

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("reason", "invalid");
    return NextResponse.redirect(loginUrl);
  }

  const principalType = payload.principalType;
  const role = payload.role;

  if (isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = getDefaultRoute(principalType, role);
    return NextResponse.redirect(url);
  }

  if (surface && !canAccess(payload, surface)) {
    const url = request.nextUrl.clone();
    url.pathname = getDefaultRoute(principalType, role);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/admin/:path*", "/operator/:path*", "/client/:path*"]
};
