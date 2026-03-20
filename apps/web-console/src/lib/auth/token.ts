import type { AuthSession } from "./types";

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  return atob(padded);
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const segments = token.split(".");
  if (segments.length < 2) return null;
  const payloadSegment = segments[1];
  if (!payloadSegment) return null;

  try {
    const payload = decodeBase64Url(payloadSegment);
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function parseSessionFromToken(token: string): AuthSession | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;

  const principalType = payload.principalType;
  const role = payload.role;

  if ((principalType !== "operator" && principalType !== "client") || typeof role !== "string") {
    return null;
  }

  return {
    token,
    role,
    principalType,
    email: typeof payload.email === "string" ? payload.email : undefined,
    exp: typeof payload.exp === "number" ? payload.exp : undefined
  };
}
