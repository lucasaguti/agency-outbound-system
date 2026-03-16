import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import { PRINCIPAL_TYPES_KEY } from "../decorators/principal-types.decorator";
import { ROLES_KEY } from "../decorators/roles.decorator";
import { TENANT_SCOPED_KEY } from "../decorators/tenant-scoped.decorator";
import { AuthService } from "../../modules/auth/auth.service";
import type { PrincipalType } from "../types/request-context";
import type { AuthTokenPayload } from "../../modules/auth/auth.types";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | undefined>;
      auth?: unknown;
    }>();

    const authorization = request.headers?.authorization;
    if (!authorization?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer token");
    }

    const token = authorization.slice("Bearer ".length);
    const auth = this.authService.verifyToken(token);

    const allowedPrincipalTypes = this.reflector.getAllAndOverride<PrincipalType[]>(
      PRINCIPAL_TYPES_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (allowedPrincipalTypes?.length && !allowedPrincipalTypes.includes(auth.principalType)) {
      throw new ForbiddenException("Principal type is not allowed for this route");
    }

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    if (requiredRoles?.length && !requiredRoles.includes(auth.role)) {
      throw new ForbiddenException("Insufficient role");
    }

    const requiresTenantScope = this.reflector.getAllAndOverride<boolean>(TENANT_SCOPED_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    if (requiresTenantScope) {
      this.enforceTenantScope(context, auth);
    }

    request.auth = auth;
    return true;
  }

  private enforceTenantScope(context: ExecutionContext, auth: AuthTokenPayload): void {
    if (auth.principalType !== "client") {
      return;
    }

    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | undefined>;
      body?: { payload?: { clientId?: string } };
    }>();

    const headerTenantId = request.headers?.["x-tenant-id"];
    const payloadClientId = request.body?.payload?.clientId;
    const requestedClientId = headerTenantId ?? payloadClientId;

    if (requestedClientId && auth.clientId && requestedClientId !== auth.clientId) {
      throw new ForbiddenException("Cross-tenant access is forbidden");
    }
  }
}

