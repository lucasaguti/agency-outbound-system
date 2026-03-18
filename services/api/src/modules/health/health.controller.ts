import { Controller, Get } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import Redis from "ioredis";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";

@Controller("health")
export class HealthController {
  private readonly env = loadAppEnv();

  constructor(private readonly prismaService: PrismaService) {}

  @Get()
  async getHealth() {
    const checks = {
      database: false,
      redis: false,
      objectStorage: false
    };

    let redis: Redis | null = null;

    try {
      await this.prismaService.client.$queryRaw`SELECT 1`;
      checks.database = true;

      redis = new Redis(this.env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1
      });
      await redis.connect();
      await redis.ping();
      checks.redis = true;

      const storageProbe = await fetch(this.env.S3_ENDPOINT, { method: "GET" });
      checks.objectStorage = storageProbe.ok || storageProbe.status < 500;
    } finally {
      if (redis) {
        await redis.quit().catch(() => undefined);
      }
    }

    const healthy = checks.database && checks.redis && checks.objectStorage;

    return {
      status: healthy ? "ok" : "degraded",
      service: "api",
      checks,
      timestamp: new Date().toISOString()
    };
  }
}
