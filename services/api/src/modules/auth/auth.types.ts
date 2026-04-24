import type { TenantAccountType } from "@repo/db";

export type AuthPrincipalType = "operator" | "client";

export interface AuthTokenPayload {
  sub: string;
  principalType: AuthPrincipalType;
  role: string;
  clientId?: string;
  rootTenantId?: string;
  scopedClientId?: string;
  ownershipAccountId?: string;
  ownershipAccountType?: TenantAccountType;
  email: string;
}
