export type PrincipalType = "operator" | "client";

export interface TenantRequestContext {
  principalId?: string;
  principalEmail?: string;
  principalType?: PrincipalType;
  role?: string;
  clientId?: string;
  tenantId?: string;
  operatorUserId?: string;
  ipAddress?: string;
  userAgent?: string;
  requestedFromSurface?: "admin" | "operator" | "unknown";
  requestId?: string;
}
