import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { appEnvSchema } from "@repo/config";
import { PrismaModule } from "./infrastructure/prisma/prisma.module";
import { HealthModule } from "./modules/health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { SessionAuthGuard } from "./modules/auth/session-auth.guard";
import { PreflightModule } from "./modules/preflight/preflight.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => appEnvSchema.parse(env)
    }),
    PrismaModule,
    AuthModule,
    HealthModule,
    PreflightModule
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard
    }
  ]
})
export class AppModule {}
