import { Injectable, UnauthorizedException } from "@nestjs/common";
import { compareSync } from "bcryptjs";
import { loadAppEnv } from "@repo/config";
import { prisma, TenantAccountType } from "@repo/db";
import * as jwt from "jsonwebtoken";
import type { LoginDto } from "./dto/login.dto";
import type { AuthTokenPayload } from "./auth.types";

@Injectable()
export class AuthService {
  private readonly env = loadAppEnv();

  async login(dto: LoginDto) {
    const principal = await this.validatePrincipal(dto);
    const token = this.signToken(principal);

    return {
      accessToken: token,
      principal
    };
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      return jwt.verify(token, this.env.JWT_SECRET) as AuthTokenPayload;
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }
  }

  private signToken(payload: AuthTokenPayload): string {
    const options: jwt.SignOptions = {
      expiresIn: this.env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"]
    };

    return jwt.sign(payload, this.env.JWT_SECRET as jwt.Secret, options);
  }

  private async validatePrincipal(dto: LoginDto): Promise<AuthTokenPayload> {
    if (dto.principalType === "operator") {
      const user = await prisma.operatorUser.findUnique({
        where: { email: dto.email }
      });

      if (!user || user.status !== "ACTIVE" || !compareSync(dto.password, user.passwordHash)) {
        throw new UnauthorizedException("Invalid credentials");
      }

      return {
        sub: user.id,
        principalType: "operator",
        role: user.role,
        email: user.email
      };
    }

    const user = await prisma.clientUser.findUnique({
      where: { email: dto.email }
    });

    if (!user || user.status !== "ACTIVE" || !compareSync(dto.password, user.passwordHash)) {
      throw new UnauthorizedException("Invalid credentials");
    }

    return {
      sub: user.id,
      principalType: "client",
      role: user.role,
      clientId: user.clientId,
      rootTenantId: user.clientId,
      scopedClientId: user.clientId,
      ownershipAccountId: user.clientId,
      ownershipAccountType: (await prisma.client.findUnique({
        where: { id: user.clientId },
        select: { tenantAccountType: true }
      }))?.tenantAccountType ?? TenantAccountType.AGENCY,
      email: user.email
    };
  }
}
