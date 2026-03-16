import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { TenantRequestContext } from "../types/request-context.type";

export const RequestContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TenantRequestContext => {
    const request = ctx.switchToHttp().getRequest<{
      headers?: Record<string, string | undefined>;
      auth?: {
        sub?: string;
        principalType?: "operator" | "client";
        role?: string;
        clientId?: string;
      };
    }>();
    const headers = request?.headers ?? {};
    const auth = request?.auth;

    return {
      principalId: auth?.sub,
      principalType: auth?.principalType,
      role: auth?.role,
      clientId: auth?.clientId,
      tenantId: headers["x-tenant-id"],
      operatorUserId: headers["x-operator-user-id"],
      requestId: headers["x-request-id"]
    };
  }
);
