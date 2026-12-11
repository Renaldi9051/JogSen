import "server-only";
import { PrismaClient } from "@prisma/client";

// Satu instance saja. Di dev, simpan di globalThis supaya hot reload
// tidak membuat koneksi baru terus-menerus.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
