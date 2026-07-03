import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("database schema", () => {
  it("keeps the bill item schema free of cost-sharing fields", () => {
    const schema = readFileSync(resolve(process.cwd(), "prisma/schema.prisma"), "utf8");

    expect(schema).toContain("model BillItem");
    expect(schema).toContain("amount       Float");
    expect(schema).not.toContain("amountCents");
    expect(schema).toContain("@@index([houseId, imageHash])");
    expect(schema).not.toContain("@@unique([houseId, imageHash])");
    expect(schema).not.toMatch(/splitCount|perPerson|roommates|sharedBy|payerCount|amountPerPerson|costSharing/i);
  });
});
