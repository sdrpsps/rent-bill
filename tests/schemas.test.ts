import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ExtractedBillBatchSchema, ExtractedBillSchema, MonthlyBillSummarySchema } from "../src/domain/schemas.js";

describe("zod schemas", () => {
  it("validates yuan-based extracted bill output", () => {
    const bill = ExtractedBillSchema.parse({
      type: "electricity",
      label: "电费",
      chargeMonth: "2026-06",
      amount: 35.7,
      currency: "CNY",
      confidence: 0.92,
      needsReview: false
    });

    expect(bill.amount).toBe(35.7);
  });

  it("validates a multi-item extracted bill batch", () => {
    const batch = ExtractedBillBatchSchema.parse({
      items: [
        {
          type: "water",
          label: "水费",
          chargeMonth: "2026-06",
          amount: 11.07,
          currency: "CNY",
          confidence: 0.92,
          needsReview: false
        },
        {
          type: "parking",
          label: "车位费",
          chargeMonth: "2026-06",
          amount: 10,
          currency: "CNY",
          confidence: 0.9,
          needsReview: false
        }
      ]
    });

    expect(batch.items).toHaveLength(2);
  });

  it("rejects legacy cents fields", () => {
    expect(() =>
      ExtractedBillSchema.parse({
        type: "water",
        label: "水费",
        amount: 11.07,
        amountCents: 1107,
        currency: "CNY",
        confidence: 0.9
      })
    ).toThrow();
  });

  it("rejects split-count style fields", () => {
    expect(() =>
      MonthlyBillSummarySchema.parse({
        chargeMonth: "2026-06",
        title: "2026年6月收款账单",
        currency: "CNY",
        items: [],
        totalAmount: 0,
        generatedAt: "2026-07-03T12:00:00.000Z",
        splitCount: 3
      })
    ).toThrow();
  });

  it("validates the renderer example fixture", () => {
    const json = JSON.parse(
      readFileSync(resolve(process.cwd(), "examples/monthly-summary.example.json"), "utf8")
    );
    const summary = MonthlyBillSummarySchema.parse(json);

    expect(summary.items).toHaveLength(4);
    expect(summary.totalAmount).toBe(3429.7);
  });
});
