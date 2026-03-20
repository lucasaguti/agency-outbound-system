import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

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
  const headerToken = request.headers.get("x-web-console-jwt");
  if (headerToken) return headerToken;

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!(pathname.startsWith("/admin") || pathname.startsWith("/operator") || pathname.startsWith("/client"))) {
    return NextResponse.next();
  }

  const token = readToken(request);
  if (!token) return NextResponse.next();

  const payload = decodePayload(token);
  if (!payload) {
    return NextResponse.next();
  }

  const principalType = payload.principalType;
  if (principalType === "client" && (pathname.startsWith("/admin") || pathname.startsWith("/operator"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/client";
    return NextResponse.redirect(url);
  }

  if (principalType === "operator" && pathname.startsWith("/client")) {
    const url = request.nextUrl.clone();
    url.pathname = "/operator";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/operator/:path*", "/client/:path*"]
};
