import { z } from "zod";

const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((value) => {
    if (typeof value === "boolean") return value;
    return ["1", "true", "yes", "on"].includes(value.toLowerCase());
  });

export const appEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ENV: z.enum(["local", "staging", "production"]).default("local"),

  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ADMIN_PORT: z.coerce.number().int().positive().default(3001),
  WEB_OPERATOR_PORT: z.coerce.number().int().positive().default(3002),
  WEB_CLIENT_PORT: z.coerce.number().int().positive().default(3003),
  NEXT_PUBLIC_API_BASE_URL: z.string().min(1).default("http://localhost:4000/api"),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),

  S3_ENDPOINT: z.string().min(1),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_FORCE_PATH_STYLE: booleanFromString.default(true),

  SENDGRID_API_KEY: z.string().optional(),
  SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY: z.string().optional(),
  SENDGRID_PARSE_WEBHOOK_TOKEN: z.string().optional(),

  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_ALERT_CHAT_ID: z.string().optional(),

  JWT_SECRET: z.string().min(1).default("dev-jwt-secret-change-me"),
  JWT_EXPIRES_IN: z.string().min(1).default("8h")
});

export type AppEnv = z.infer<typeof appEnvSchema>;

export function loadAppEnv(input: NodeJS.ProcessEnv = process.env): AppEnv {
  return appEnvSchema.parse(input);
}

export function assertCriticalEnv(service: "api" | "worker" | "scheduler", env: AppEnv): void {
  const missing: string[] = [];

  const requireValue = (key: keyof AppEnv) => {
    const value = env[key];
    if (value === null || value === undefined || (typeof value === "string" && value.trim().length === 0)) {
      missing.push(String(key));
    }
  };

  requireValue("REDIS_URL");

  if (service === "api" || service === "worker") {
    requireValue("DATABASE_URL");
  }

  if (service === "api") {
    requireValue("S3_ENDPOINT");
    requireValue("S3_BUCKET");
  }

  if (service === "worker") {
    requireValue("SENDGRID_API_KEY");
  }

  if (missing.length > 0) {
    throw new Error(`[config] Missing critical env for ${service}: ${missing.join(", ")}`);
  }
}
