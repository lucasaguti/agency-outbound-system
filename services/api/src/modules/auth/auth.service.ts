import { HttpException, HttpStatus, Injectable, OnModuleInit, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { compareSync, hashSync } from "bcryptjs";
import type { Response } from "express";
import * as jwt from "jsonwebtoken";
import type { Prisma } from "@repo/db";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import type { SessionLoginDto } from "./dto/session-login.dto";
import type { AuthTokenPayload } from "./auth.types";
import type { RequestContext } from "./session-auth.types";

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly env = loadAppEnv();
  private readonly rateLimitStore = new Map<string, { count: number; firstAt: number }>();

  constructor(private readonly prismaService: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.ensureSeedAdmin();
  }

  private get authCookieName(): string {
    return process.env.AUTH_COOKIE_NAME?.trim() || "agencyos_session";
  }

  private get sessionTtlHours(): number {
    const raw = Number(process.env.AUTH_SESSION_TTL_HOURS ?? "12");
    return Number.isFinite(raw) && raw > 0 ? raw : 12;
  }

  private get loginWindowMs(): number {
    const raw = Number(process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_MS ?? String(10 * 60 * 1000));
    return Number.isFinite(raw) && raw >= 1000 ? raw : 10 * 60 * 1000;
  }

  private get loginMaxAttempts(): number {
    const raw = Number(process.env.AUTH_LOGIN_RATE_LIMIT_MAX_ATTEMPTS ?? "10");
    return Number.isFinite(raw) && raw >= 1 ? raw : 10;
  }

  private get seedAdminEmail(): string {
    return (process.env.SEED_ADMIN_EMAIL ?? "admin@agencyos.local").trim().toLowerCase();
  }

  private get seedAdminPassword(): string {
    return process.env.SEED_ADMIN_PASSWORD ?? "OperatorPass123!";
  }

  async ensureSeedAdmin(): Promise<void> {
    const email = this.seedAdminEmail;
    const passwordHash = hashSync(this.seedAdminPassword, 10);
    await this.prismaService.client.operatorUser.upsert({
      where: { email },
      update: {
        name: "Launch Admin",
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE"
      },
      create: {
        name: "Launch Admin",
        email,
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE"
      }
    });
  }

  async login(dto: SessionLoginDto, res: Response) {
    const email = dto.email.trim().toLowerCase();
    this.enforceRateLimit(email);
    const user = await this.prismaService.client.operatorUser.findUnique({ where: { email } });

    if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN" || !compareSync(dto.password, user.passwordHash)) {
      await this.writeAuthAuditEvent({
        eventType: "LOGIN_FAILED",
        userId: user?.id,
        payload: { email }
      });
      throw new UnauthorizedException("Invalid credentials");
    }

    const now = Date.now();
    const expiresAt = new Date(now + this.sessionTtlHours * 60 * 60 * 1000);
    const session = await this.prismaService.client.authSession.create({
      data: {
        userId: user.id,
        status: "ACTIVE",
        expiresAt,
        requestMeta: {
          source: "login"
        }
      }
    });

    await this.prismaService.client.operatorUser.update({
      where: { id: user.id },
      data: { updatedAt: new Date() }
    });

    this.setSessionCookie(res, session.id, expiresAt);
    await this.writeAuthAuditEvent({
      eventType: "LOGIN_SUCCEEDED",
      userId: user.id,
      sessionId: session.id,
      payload: { email: user.email }
    });

    return {
      session: {
        id: session.id,
        expiresAt: expiresAt.toISOString()
      },
      user: {
        id: user.id,
        email: user.email,
        role: "ADMIN"
      }
    };
  }

  getSessionEnvelope(context?: RequestContext) {
    if (!context) {
      return { authenticated: false, reason: "missing_session" };
    }

    return {
      authenticated: true,
      context,
      status: "ready"
    };
  }

  getMe(context?: RequestContext) {
    if (!context) {
      throw new UnauthorizedException("Unauthorized");
    }
    return {
      id: context.userId,
      role: context.role,
      sessionId: context.sessionId
    };
  }

  async logout(res: Response, context?: RequestContext) {
    if (context?.sessionId) {
      await this.prismaService.client.authSession.updateMany({
        where: { id: context.sessionId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: new Date() }
      });
      await this.writeAuthAuditEvent({
        eventType: "LOGOUT",
        userId: context.userId,
        sessionId: context.sessionId
      });
    }

    this.clearSessionCookie(res);
    return { ok: true };
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      return jwt.verify(token, this.env.JWT_SECRET) as AuthTokenPayload;
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }
  }

  async resolveContextFromSessionId(sessionId: string | undefined): Promise<RequestContext | null> {
    if (!sessionId) return null;
    const row = await this.prismaService.client.authSession.findUnique({
      where: { id: sessionId },
      include: { user: true }
    });
    if (!row) return null;
    if (row.status !== "ACTIVE") return null;
    if (row.revokedAt) return null;
    if (row.expiresAt.getTime() <= Date.now()) return null;
    if (row.user.status !== "ACTIVE" || row.user.role !== "ADMIN") return null;
    return {
      userId: row.userId,
      role: "ADMIN",
      sessionId: row.id
    };
  }

  async writeAuthAuditEvent(input: {
    eventType: string;
    userId?: string;
    sessionId?: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    await this.prismaService.client.authAuditEvent.create({
      data: {
        eventType: input.eventType,
        userId: input.userId,
        sessionId: input.sessionId,
        payload: (input.payload ?? undefined) as Prisma.InputJsonValue | undefined
      }
    });
  }

  private enforceRateLimit(email: string): void {
    const now = Date.now();
    const windowMs = this.loginWindowMs;
    const maxAttempts = this.loginMaxAttempts;
    const existing = this.rateLimitStore.get(email);
    if (!existing || now - existing.firstAt > windowMs) {
      this.rateLimitStore.set(email, { count: 1, firstAt: now });
      return;
    }

    if (existing.count >= maxAttempts) {
      throw new HttpException("Too many login attempts", HttpStatus.TOO_MANY_REQUESTS);
    }

    this.rateLimitStore.set(email, { count: existing.count + 1, firstAt: existing.firstAt });
  }

  private setSessionCookie(res: Response, sessionId: string, expiresAt: Date): void {
    const secure = this.env.NODE_ENV !== "development";
    res.cookie(this.authCookieName, sessionId, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      expires: expiresAt,
      path: "/"
    });
  }

  private clearSessionCookie(res: Response): void {
    res.clearCookie(this.authCookieName, {
      httpOnly: true,
      secure: this.env.NODE_ENV !== "development",
      sameSite: "lax",
      path: "/"
    });
  }

}
