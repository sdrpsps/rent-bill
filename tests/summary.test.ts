import { describe, expect, it } from "vitest";
import { buildDefaultRentSummary, buildMonthlySummary } from "../src/services/summaryService.js";
import type { BillItem } from "../src/domain/schemas.js";

function bill(overrides: Partial<BillItem>): BillItem {
  const now = new Date("2026-07-03T12:00:00.000Z");
  return {
    id: "item-1",
    houseId: "apt-001",
    month: "2026-06",
    type: "rent",
    label: "房租",
    amount: 1500,
    currency: "CNY",
    needsReview: false,
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

describe("monthly summary", () => {
  it("totals only confirmed items in yuan", () => {
    const summary = buildMonthlySummary({
      houseId: "apt-001",
      houseName: "Apt 302",
      chargeMonth: "2026-06",
      generatedAt: "2026-07-03T12:00:00.000Z",
      items: [
        bill({ id: "rent", amount: 1500 }),
        bill({ id: "review", type: "electricity", label: "电费", amount: 35.7, needsReview: true })
      ]
    });

    expect(summary.totalAmount).toBe(1500);
    expect(summary.items).toHaveLength(1);
  });

  it("builds rent-only default summary without automatic non-rent fees", () => {
    const summary = buildDefaultRentSummary({
      chargeMonth: "2026-07",
      rentBillingMonth: "2026-06",
      rentAmount: 1500,
      generatedAt: "2026-07-31T12:00:00.000Z"
    });

    expect(summary.title).toBe("2026年7月收款账单");
    expect(summary.items).toEqual([
      expect.objectContaining({
        type: "rent",
        label: "6月房租",
        amount: 1500
      })
    ]);
    expect(summary.items).toHaveLength(1);
    expect(summary.items.some(item => item.type !== "rent")).toBe(false);
    expect(summary.totalAmount).toBe(1500);
  });
});
