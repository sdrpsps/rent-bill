import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { PrismaClient } from "@prisma/client";
import { getConfig } from "../config.js";

function ensureDatabaseDirectory(): void {
  const databaseUrl = getConfig().databaseUrl;
  process.env.DATABASE_URL = databaseUrl;

  if (!databaseUrl.startsWith("file:")) {
    return;
  }

  const dbPath = databaseUrl.slice("file:".length);
  mkdirSync(dirname(dbPath), { recursive: true });
}

ensureDatabaseDirectory();

export const prisma = new PrismaClient();

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
