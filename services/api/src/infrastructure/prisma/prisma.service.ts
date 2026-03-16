import { INestApplication, Injectable, OnModuleInit } from "@nestjs/common";
import { prisma } from "@repo/db";

@Injectable()
export class PrismaService implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    await prisma.$connect();
  }

  async enableShutdownHooks(app: INestApplication): Promise<void> {
    process.on("beforeExit", async () => {
      await app.close();
    });
  }

  get client() {
    return prisma;
  }
}