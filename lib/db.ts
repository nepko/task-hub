import { PrismaClient } from "@prisma/client";
import { join } from "path";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const dbPath = join(process.cwd(), "prisma", "dev.db");

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    datasources: { db: { url: `file:${dbPath}` } },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
