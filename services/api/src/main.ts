import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { loadAppEnv } from "@repo/config";
import { AppModule } from "./app.module";
import { ApiResponseInterceptor } from "./common/interceptors/api-response.interceptor";
import { GlobalValidationPipe } from "./common/pipes/global-validation.pipe";

async function bootstrap() {
  const env = loadAppEnv();

  const app = await NestFactory.create(AppModule, {
    cors: true,
    rawBody: true
  });

  app.setGlobalPrefix("api");
  app.useGlobalPipes(new GlobalValidationPipe());
  app.useGlobalInterceptors(new ApiResponseInterceptor());

  await app.listen(env.API_PORT);

  // eslint-disable-next-line no-console
  console.log(`[api] listening on http://localhost:${env.API_PORT}/api`);
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("[api] bootstrap failed", error);
  process.exit(1);
});
