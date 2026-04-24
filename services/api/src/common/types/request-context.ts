import type { CampaignType, TenantAccountType } from "@repo/db";

export type PrincipalType = "operator" | "client";

export interface TenantRequestContext {
  principalId?: string;
  principalEmail?: string;
  principalType?: PrincipalType;
  role?: string;
  clientId?: string;
  tenantId?: string;
  rootTenantId?: string;
  scopedClientId?: string;
  ownershipAccountId?: string;
  ownershipAccountType?: TenantAccountType;
  campaignScopeType?: CampaignType;
  requiresClientScope?: boolean;
  operatorUserId?: string;
  ipAddress?: string;
  userAgent?: string;
  requestedFromSurface?: "admin" | "operator" | "unknown";
  requestId?: string;
}
