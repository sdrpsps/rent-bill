-- Allow one screenshot to produce multiple bill items while retaining lookup by image hash.
DROP INDEX IF EXISTS "BillItem_houseId_imageHash_key";

CREATE INDEX IF NOT EXISTS "BillItem_houseId_imageHash_idx" ON "BillItem"("houseId", "imageHash");
