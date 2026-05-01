import { Controller, Get } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";

@Controller("health")
export class HealthController {
  constructor(private readonly prismaService: PrismaService) {}

  @Public()
  @Get()
  async getHealth() {
    let dbStatus: "ok" | "degraded" = "ok";
    try {
      await this.prismaService.client.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = "degraded";
    }

    return {
      status: dbStatus === "ok" ? "ok" : "degraded",
      service: "api",
      db: dbStatus,
      timestamp: new Date().toISOString()
    };
  }
}
