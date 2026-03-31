import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { TenantRequestContext } from "../types/request-context.type";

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
      };
    }>();
    const headers = request?.headers ?? {};
    const auth = request?.auth;
    const surfaceHeader = headers["x-console-surface"]?.toLowerCase();
    const requestedFromSurface: "admin" | "operator" | "unknown" =
      surfaceHeader === "admin" || surfaceHeader === "operator" ? surfaceHeader : "unknown";

    return {
      principalId: auth?.sub,
      principalEmail: auth?.email,
      principalType: auth?.principalType,
      role: auth?.role,
      clientId: auth?.clientId,
      tenantId: headers["x-tenant-id"],
      operatorUserId: headers["x-operator-user-id"],
      ipAddress: request?.ip,
      userAgent: headers["user-agent"],
      requestedFromSurface,
      requestId: headers["x-request-id"]
    };
  }
);
