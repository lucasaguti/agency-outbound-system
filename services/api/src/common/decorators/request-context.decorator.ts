import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { TenantRequestContext } from "../types/request-context.type";
import { campaignTypeRequiresClientScope } from "../guards/tenant-scope.util";

export const RequestContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TenantRequestContext => {
    const request = ctx.switchToHttp().getRequest<{
      headers?: Record<string, string | undefined>;
      ip?: string;
      auth?: {
        sub?: string;
        email?: string;
        principalType?: "operator" | "client";
        role?: string;
        clientId?: string;
        rootTenantId?: string;
        scopedClientId?: string;
        ownershipAccountId?: string;
        ownershipAccountType?: "BUSINESS" | "AGENCY";
      };
    }>();
    const headers = request?.headers ?? {};
    const auth = request?.auth;
    const surfaceHeader = headers["x-console-surface"]?.toLowerCase();
    const requestedFromSurface: "admin" | "operator" | "unknown" =
      surfaceHeader === "admin" || surfaceHeader === "operator" ? surfaceHeader : "unknown";
    const campaignScopeTypeHeader = headers["x-campaign-type"];
    const campaignScopeType =
      campaignScopeTypeHeader === "BUSINESS" || campaignScopeTypeHeader === "AGENCY"
        ? campaignScopeTypeHeader
        : undefined;

    return {
      principalId: auth?.sub,
      principalEmail: auth?.email,
      principalType: auth?.principalType,
      role: auth?.role,
      clientId: auth?.clientId,
      tenantId: headers["x-tenant-id"],
      rootTenantId: auth?.rootTenantId,
      scopedClientId: auth?.scopedClientId,
      ownershipAccountId: auth?.ownershipAccountId,
      ownershipAccountType: auth?.ownershipAccountType,
      campaignScopeType,
      requiresClientScope: campaignTypeRequiresClientScope(campaignScopeType),
      operatorUserId: headers["x-operator-user-id"],
      ipAddress: request?.ip,
      userAgent: headers["user-agent"],
      requestedFromSurface,
      requestId: headers["x-request-id"]
    };
  }
);
