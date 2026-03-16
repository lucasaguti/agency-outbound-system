import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";

@Controller("health")
export class HealthController {
  constructor(private readonly prismaService: PrismaService) {}

  @Get()
  async getHealth() {
    await this.prismaService.client.$queryRaw`SELECT 1`;

    return {
      status: "ok",
      service: "api",
      timestamp: new Date().toISOString()
    };
  }
}