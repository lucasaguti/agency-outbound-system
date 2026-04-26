import type { TenantAccountType } from "@repo/db";

export type AuthPrincipalType = "operator" | "client";

export interface AuthTokenPayload {
  sub: string;
  // v1.5 product boundary note:
  // - operator principals (business/agency ownership) are the primary product personas.
  // - client principals are intentionally retained for agency-managed transparency surfaces,
  //   but are not expanded as a full third primary product track in this tranche.
  principalType: AuthPrincipalType;
  role: string;
  clientId?: string;
  rootTenantId?: string;
  scopedClientId?: string;
  ownershipAccountId?: string;
  ownershipAccountType?: TenantAccountType;
  email: string;
}
