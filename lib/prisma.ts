import { PrismaClient } from "@prisma/client";

// WHAT THIS IS
// Prisma opens a connection pool to Postgres. In development Next.js reloads
// your code on every save; if we created a new PrismaClient each time we'd leak
// connections until Postgres refuses new ones. Caching the client on the global
// object survives hot reloads. In production the module is only evaluated once,
// so this is effectively just `new PrismaClient()`.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
