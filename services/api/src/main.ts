import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { loadAppEnv } from "@repo/config";
import { AppModule } from "./app.module";

async function bootstrap() {
  const env = loadAppEnv();

  const app = await NestFactory.create(AppModule, {
    cors: true
  });

  app.setGlobalPrefix("api");

  await app.listen(env.API_PORT);

  // eslint-disable-next-line no-console
  console.log(`[api] listening on http://localhost:${env.API_PORT}/api`);
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("[api] bootstrap failed", error);
  process.exit(1);
});