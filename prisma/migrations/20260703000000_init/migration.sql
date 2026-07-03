-- CreateTable
CREATE TABLE IF NOT EXISTS "BillItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "houseId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'CNY',
    "source" TEXT,
    "usageText" TEXT,
    "dueDate" TEXT,
    "paidDate" TEXT,
    "imagePath" TEXT,
    "imageHash" TEXT,
    "rawText" TEXT,
    "confidence" REAL,
    "needsReview" BOOLEAN NOT NULL DEFAULT false,
    "reviewReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "House" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "displayName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BillItem_houseId_month_idx" ON "BillItem"("houseId", "month");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BillItem_houseId_month_type_idx" ON "BillItem"("houseId", "month", "type");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "BillItem_houseId_imageHash_key" ON "BillItem"("houseId", "imageHash");
