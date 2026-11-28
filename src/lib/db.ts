import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const rawDatabaseUrl = process.env.DATABASE_URL;
if (rawDatabaseUrl) {
  const databaseUrl = new URL(rawDatabaseUrl);
  if (databaseUrl.protocol === "mysql:" && databaseUrl.hostname.endsWith(".tidbcloud.com")) {
    databaseUrl.searchParams.set("sslaccept", "strict");
    process.env.DATABASE_URL = databaseUrl.toString();
  }
}

const log: Prisma.LogLevel[] = process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];
export const db = globalForPrisma.prisma ?? new PrismaClient({ log });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
