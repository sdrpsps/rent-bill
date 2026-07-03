import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MonthlyBillSummarySchema } from "../src/domain/schemas.js";
import { renderMonthlyBillHtml } from "../src/renderer/monthlyBillRenderer.js";

function loadFixture(name: string) {
  return MonthlyBillSummarySchema.parse(
    JSON.parse(readFileSync(resolve(process.cwd(), "examples", name), "utf8"))
  );
}

describe("real billing calibration case", () => {
  it("totals the June case exactly in RMB yuan", () => {
    const summary = loadFixture("calibration-real-bill.example.json");

    expect(summary.chargeMonth).toBe("2026-06");
    expect(summary.rentBillingMonth).toBe("2026-05");
    expect(summary.totalAmount).toBe(1886.09);
    expect(summary.items.find(item => item.type === "water")?.amount).toBe(11.07);
    expect(summary.items.find(item => item.type === "parking")?.amount).toBe(10);
    expect(summary.items.find(item => item.type === "property_management")?.amount).toBe(313);
    expect(summary.items.find(item => item.type === "electricity")?.amount).toBe(35.7);
    expect(summary.items.find(item => item.type === "gas")?.amount).toBe(16.32);
    expect(summary.items.find(item => item.type === "rent")?.amount).toBe(1500);
  });

  it("renders combined gas fee components clearly", () => {
    const html = renderMonthlyBillHtml(loadFixture("calibration-real-bill.example.json"));

    expect(html).toContain("燃气费");
    expect(html).toContain("¥16.32（¥10.20 + ¥6.12）");
  });

  it("represents property receipt as separate water, parking, and property management items", () => {
    const summary = loadFixture("calibration-real-bill.example.json");
    const propertyReceiptItems = summary.items.filter(item => item.sourceType === "property_receipt");

    expect(propertyReceiptItems.map(item => item.type).sort()).toEqual([
      "parking",
      "property_management",
      "water"
    ]);
  });

  it("renders mixed service periods without changing the total or adding cost-sharing fields", () => {
    const summary = loadFixture("calibration-real-bill.example.json");
    const html = renderMonthlyBillHtml(summary);
    const summaryJson = JSON.stringify(summary);

    expect(html).toContain("2026年6月收款账单");
    expect(html).toContain("服务期：2026-04-01 至 2026-05-31");
    expect(summary.totalAmount).toBe(1886.09);
    expect(summaryJson).not.toMatch(/splitCount|perPerson|roommates|sharedBy|payerCount|amountPerPerson|costSharing/i);
  });

  it("calibrates the July default rent-only case", () => {
    const summary = loadFixture("july-rent-only.example.json");
    const html = renderMonthlyBillHtml(summary);

    expect(summary.chargeMonth).toBe("2026-07");
    expect(summary.rentBillingMonth).toBe("2026-06");
    expect(summary.items).toHaveLength(1);
    expect(summary.items[0]).toMatchObject({
      type: "rent",
      label: "6月房租",
      amount: 1500
    });
    expect(summary.totalAmount).toBe(1500);
    expect(html).toContain("2026年7月收款账单");
    expect(html).toContain("¥1,500.00");
  });
});
