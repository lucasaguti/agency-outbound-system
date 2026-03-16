import { PrismaClient } from "../src/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to initialize PrismaClient");
}

const adapter = new PrismaPg({ connectionString: databaseUrl });

declare global {
  // eslint-disable-next-line no-var
  var __repoPrisma__: PrismaClient | undefined;
}

export const prisma =
  global.__repoPrisma__ ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "info", "warn", "error"]
        : ["warn", "error"]
  });

if (process.env.NODE_ENV !== "production") {
  global.__repoPrisma__ = prisma;
}

export * from "../src/generated/client";
