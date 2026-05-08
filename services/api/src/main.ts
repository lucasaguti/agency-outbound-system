import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser";
import { NestFactory } from "@nestjs/core";
import { assertCriticalEnv, loadAppEnv } from "@repo/config";
import { AppModule } from "./app.module";
import { ApiResponseInterceptor } from "./common/interceptors/api-response.interceptor";
import { GlobalValidationPipe } from "./common/pipes/global-validation.pipe";

async function bootstrap() {
  const env = loadAppEnv();
  assertCriticalEnv("api", env);

  const appBaseUrl = env.APP_BASE_URL.replace(/\/+$/, "");
  const appBaseOrigin = new URL(appBaseUrl).origin;
  const localConsoleOrigin = `http://localhost:${env.WEB_CONSOLE_PORT}`;
  const allowedOrigins = Array.from(new Set([appBaseOrigin, localConsoleOrigin]));

  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS blocked origin: ${origin}`), false);
      },
      credentials: true,
      methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-Request-Id"],
      optionsSuccessStatus: 204
    },
    rawBody: true
  });

  app.enableShutdownHooks();
  app.use(cookieParser());

  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = req.header("x-request-id")?.trim() || randomUUID();
    const start = Date.now();
    res.setHeader("x-request-id", requestId);

    res.on("finish", () => {
      // eslint-disable-next-line no-console
      console.log(
        JSON.stringify({
          service: "api",
          event: "request_completed",
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
          timestamp: new Date().toISOString()
        })
      );
    });

    next();
  });

  app.getHttpAdapter().getInstance().get("/", (_req: Request, res: Response) => {
    res.status(200).json({
      service: "api",
      status: "ok",
      message: "API service is running",
      basePath: "/api"
    });
  });

  app.getHttpAdapter().getInstance().get("/favicon.ico", (_req: Request, res: Response) => {
    res.status(204).send();
  });

  app.setGlobalPrefix("api");
  app.useGlobalPipes(new GlobalValidationPipe());
  app.useGlobalInterceptors(new ApiResponseInterceptor());

  await app.listen(env.API_PORT);

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: "api",
      event: "bootstrap_complete",
      apiBaseUrl: `http://localhost:${env.API_PORT}/api`,
      timestamp: new Date().toISOString()
    })
  );
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(
    JSON.stringify({
      service: "api",
      event: "bootstrap_failed",
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString()
    })
  );
  process.exit(1);
});
