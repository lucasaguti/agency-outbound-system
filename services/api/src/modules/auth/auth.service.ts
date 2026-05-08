import { HttpException, HttpStatus, Injectable, OnModuleInit, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { compareSync, hashSync } from "bcryptjs";
import type { Request, Response } from "express";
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

  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asDate(value: unknown): Date | undefined {
    return value instanceof Date ? value : undefined;
  }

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

    const existingAdmin = await this.prismaService.client.operatorUser.findFirst({
      where: { role: "ADMIN" },
      select: { id: true, email: true }
    });

    if (existingAdmin && existingAdmin.email !== email) {
      return;
    }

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

  async login(dto: SessionLoginDto, req: Request, res: Response) {
    const email = dto.email.trim().toLowerCase();
    this.enforceRateLimit(email, this.readIp(req));
    const user = await this.prismaService.client.operatorUser.findUnique({ where: { email } });

    const userId = this.asString(user?.id);
    const userEmail = this.asString(user?.email);
    const passwordHash = this.asString(user?.passwordHash);

    if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN" || !passwordHash || !compareSync(dto.password, passwordHash)) {
      await this.writeAuthAuditEvent({
        eventType: "LOGIN_FAILED",
        userId,
        emailTried: email,
        ipAddress: this.readIp(req),
        userAgent: this.readUserAgent(req) ?? undefined,
        payload: { reason: "invalid_credentials" }
      });
      throw new UnauthorizedException("Invalid email or password.");
    }

    const now = Date.now();
    const expiresAt = new Date(now + this.sessionTtlHours * 60 * 60 * 1000);
    const session = await this.prismaService.client.authSession.create({
      data: {
        userId: userId ?? "",
        status: "ACTIVE",
        expiresAt,
        requestMeta: {
          source: "login",
          issuedAt: new Date(now).toISOString(),
          ipAddress: this.readIp(req),
          userAgent: this.readUserAgent(req) ?? undefined
        }
      }
    });

    await this.prismaService.client.operatorUser.update({
      where: { id: userId ?? "" },
      data: { updatedAt: new Date() }
    });
    const sessionId = this.asString(session.id);
    this.setSessionCookie(res, sessionId ?? "", expiresAt);
    await this.writeAuthAuditEvent({
      eventType: "LOGIN_SUCCEEDED",
      userId,
      sessionId,
      emailTried: userEmail,
      ipAddress: this.readIp(req),
      userAgent: this.readUserAgent(req) ?? undefined,
      payload: { status: "ok" }
    });

    return {
      session: {
        id: sessionId,
        expiresAt: expiresAt.toISOString()
      },
      user: {
        id: userId,
        email: userEmail,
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

  async logout(req: Request, res: Response, context?: RequestContext) {
    this.assertSafeMutationOrigin(req);

    if (context?.sessionId) {
      await this.prismaService.client.authSession.updateMany({
        where: { id: context.sessionId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: new Date() }
      });
      await this.writeAuthAuditEvent({
        eventType: "LOGOUT",
        userId: context.userId,
        sessionId: context.sessionId,
        ipAddress: this.readIp(req),
        userAgent: this.readUserAgent(req) ?? undefined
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
    const expiresAt = this.asDate(row.expiresAt);
    if (!expiresAt || expiresAt.getTime() <= Date.now()) return null;
    const resolvedUserId = this.asString(row.userId);
    const resolvedSessionId = this.asString(row.id);
    if (!resolvedUserId || !resolvedSessionId) return null;
    if (row.user.status !== "ACTIVE" || row.user.role !== "ADMIN") return null;
    return {
      userId: resolvedUserId,
      role: "ADMIN",
      sessionId: resolvedSessionId
    };
  }

  async writeAuthAuditEvent(input: {
    eventType: string;
    userId?: string;
    sessionId?: string;
    emailTried?: string;
    ipAddress?: string;
    userAgent?: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    await this.prismaService.client.authAuditEvent.create({
      data: {
        eventType: input.eventType,
        userId: input.userId,
        sessionId: input.sessionId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        payload: (input.payload ?? undefined) as Prisma.InputJsonValue | undefined
      }
    });
  }

  private enforceRateLimit(email: string, ip: string): void {
    const now = Date.now();
    const windowMs = this.loginWindowMs;
    const maxAttempts = this.loginMaxAttempts;
    const key = `${ip}:${email}`;
    const existing = this.rateLimitStore.get(key);
    if (!existing || now - existing.firstAt > windowMs) {
      this.rateLimitStore.set(key, { count: 1, firstAt: now });
      return;
    }

    if (existing.count >= maxAttempts) {
      throw new HttpException("Too many login attempts", HttpStatus.TOO_MANY_REQUESTS);
    }

    this.rateLimitStore.set(key, { count: existing.count + 1, firstAt: existing.firstAt });
  }

  private readIp(req: Request): string {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      const first = forwarded.split(",")[0];
      return (first ?? forwarded).trim();
    }
    return req.ip || "unknown";
  }

  private readUserAgent(req: Request): string | null {
    const ua = req.headers["user-agent"];
    return typeof ua === "string" && ua.trim().length > 0 ? ua : null;
  }

  private assertSafeMutationOrigin(req: Request): void {
    const primary = (process.env.APP_BASE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
    const fallback = `http://localhost:${this.env.WEB_CONSOLE_PORT}`;
    const allowedOrigins = Array.from(new Set([primary, fallback]));
    const origin = req.headers.origin;
    const referer = req.headers.referer;

    const originOk =
      typeof origin === "string" ? allowedOrigins.some((allowed) => origin.startsWith(allowed)) : false;
    const refererOk =
      typeof referer === "string" ? allowedOrigins.some((allowed) => referer.startsWith(allowed)) : false;

    if (!originOk && !refererOk) {
      throw new UnauthorizedException("Invalid request origin");
    }
  }

  private setSessionCookie(res: Response, sessionId: string, expiresAt: Date): void {
    const secure = this.env.NODE_ENV !== "development";
    const sameSite = secure ? "none" : "lax";
    res.cookie(this.authCookieName, sessionId, {
      httpOnly: true,
      secure,
      sameSite,
      expires: expiresAt,
      path: "/"
    });
  }

  private clearSessionCookie(res: Response): void {
    const secure = this.env.NODE_ENV !== "development";
    const sameSite = secure ? "none" : "lax";
    res.clearCookie(this.authCookieName, {
      httpOnly: true,
      secure,
      sameSite,
      path: "/"
    });
  }

}
