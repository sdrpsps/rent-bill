import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { disconnectPrisma, prisma } from "./prisma.js";

function readMigrationSql(): string[] {
  const migrationsDir = resolve(process.cwd(), "prisma", "migrations");
  const sql = readdirSync(migrationsDir)
    .sort()
    .map(dir =>
      readFileSync(resolve(migrationsDir, dir, "migration.sql"), "utf8")
        .split("\n")
        .filter(line => !line.trimStart().startsWith("--"))
        .join("\n")
    )
    .join("\n");

  return sql
    .split(";")
    .map(statement => statement.trim())
    .filter(Boolean);
}

async function ensureAmountColumn(): Promise<void> {
  const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>('PRAGMA table_info("BillItem")');
  const hasBillItemTable = columns.length > 0;
  const hasAmountColumn = columns.some(column => column.name === "amount");

  if (hasBillItemTable && !hasAmountColumn) {
    await prisma.$executeRawUnsafe('ALTER TABLE "BillItem" ADD COLUMN "amount" REAL NOT NULL DEFAULT 0');
  }
}

async function ensureImageHashAllowsMultipleItems(): Promise<void> {
  await prisma.$executeRawUnsafe('DROP INDEX IF EXISTS "BillItem_houseId_imageHash_key"');
  await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS "BillItem_houseId_imageHash_idx" ON "BillItem"("houseId", "imageHash")');
}

async function main(): Promise<void> {
  for (const statement of readMigrationSql()) {
    try {
      await prisma.$executeRawUnsafe(statement);
    } catch (error) {
      if (error instanceof Error && /duplicate column name/i.test(error.message)) {
        continue;
      }
      throw error;
    }
  }

  await ensureAmountColumn();
  await ensureImageHashAllowsMultipleItems();

  process.stdout.write(JSON.stringify({ ok: true, databaseUrl: process.env.DATABASE_URL }, null, 2));
  process.stdout.write("\n");
}

try {
  await main();
} finally {
  await disconnectPrisma();
}
