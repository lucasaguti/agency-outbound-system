import type { AuthSession, PrincipalType } from "./types";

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
    return JSON.parse(decodeBase64Url(payloadSegment)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function parseClaimsFromToken(token: string): AuthSession | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;

  const principalType = payload.principalType;
  const role = payload.role;
  const sub = payload.sub;
  const email = payload.email;

  if (
    (principalType !== "operator" && principalType !== "client") ||
    typeof role !== "string" ||
    typeof sub !== "string" ||
    typeof email !== "string"
  ) {
    return null;
  }

  return {
    accessToken: token,
    principalType: principalType as PrincipalType,
    role,
    sub,
    email,
    clientId: typeof payload.clientId === "string" ? payload.clientId : undefined,
    ownershipAccountType:
      payload.ownershipAccountType === "BUSINESS" || payload.ownershipAccountType === "AGENCY"
        ? payload.ownershipAccountType
        : undefined,
    rootTenantId: typeof payload.rootTenantId === "string" ? payload.rootTenantId : undefined,
    scopedClientId: typeof payload.scopedClientId === "string" ? payload.scopedClientId : undefined,
    exp: typeof payload.exp === "number" ? payload.exp : undefined
  };
}

