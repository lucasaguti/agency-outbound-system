import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { TenantRequestContext } from "../types/request-context.type";

export const RequestContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TenantRequestContext => {
    const request = ctx.switchToHttp().getRequest<{ headers?: Record<string, string | undefined> }>();
    const headers = request?.headers ?? {};

    return {
      tenantId: headers["x-tenant-id"],
      operatorUserId: headers["x-operator-user-id"],
      requestId: headers["x-request-id"]
    };
  }
);
