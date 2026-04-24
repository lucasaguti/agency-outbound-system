import type { CampaignType } from "@repo/db";
import type { AuthTokenPayload } from "../../modules/auth/auth.types";
import type { TenantRequestContext } from "../types/request-context.type";

export function resolveEffectiveClientScopeFromAuth(auth: AuthTokenPayload): string | undefined {
  return auth.scopedClientId ?? auth.clientId ?? auth.rootTenantId;
}

export function resolveEffectiveClientScopeFromContext(context: TenantRequestContext): string | undefined {
  return context.scopedClientId ?? context.clientId ?? context.rootTenantId ?? context.tenantId;
}

export function campaignTypeRequiresClientScope(campaignType?: CampaignType): boolean {
  return campaignType === "AGENCY";
}

