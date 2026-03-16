import { PrismaClient } from "./generated/client";

declare global {
  // eslint-disable-next-line no-var
  var __repoPrisma__: PrismaClient | undefined;
}

export const prisma =
  global.__repoPrisma__ ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "info", "warn", "error"]
        : ["warn", "error"]
  });

if (process.env.NODE_ENV !== "production") {
  global.__repoPrisma__ = prisma;
}

export * from "./generated/client";