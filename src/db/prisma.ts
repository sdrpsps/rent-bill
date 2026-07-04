import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../../prisma/generated/index.js";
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

export const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: getConfig().databaseUrl })
});

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
