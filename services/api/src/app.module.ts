import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { appEnvSchema } from "@repo/config";
import { PrismaModule } from "./infrastructure/prisma/prisma.module";
import { HealthModule } from "./modules/health/health.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => appEnvSchema.parse(env)
    }),
    PrismaModule,
    HealthModule
  ]
})
export class AppModule {}
