export type PrincipalType = "operator" | "client";

export interface TenantRequestContext {
  principalId?: string;
  principalType?: PrincipalType;
  role?: string;
  clientId?: string;
  tenantId?: string;
  operatorUserId?: string;
  requestId?: string;
}
