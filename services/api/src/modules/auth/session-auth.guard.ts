import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../../common/decorators/public.decorator";
import { AuthService } from "./auth.service";

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<{
      cookies?: Record<string, string | undefined>;
      authContext?: { userId: string; role: "ADMIN"; sessionId: string };
    }>();

    const cookieName = process.env.AUTH_COOKIE_NAME?.trim() || "agencyos_session";
    const sessionId = request.cookies?.[cookieName];
    const authContext = await this.authService.resolveContextFromSessionId(sessionId);
    if (!authContext) {
      throw new UnauthorizedException("Unauthorized");
    }

    request.authContext = authContext;
    return true;
  }
}
