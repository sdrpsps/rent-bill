import { describe, expect, it } from "vitest";
import { inheritSharedExtractionFields } from "../src/services/extractionNormalizer.js";
import type { ExtractedBillBatch } from "../src/domain/schemas.js";

describe("extraction normalizer", () => {
  it("applies explicit shared fields to every item", () => {
    const batch: ExtractedBillBatch = {
      shared: {
        sourceType: "property_receipt",
        receiptDate: "2026-05-06",
        paymentDate: "2026-05-06",
        chargeMonth: "2026-05"
      },
      items: [
        {
          type: "water",
          label: "水费",
          amount: 11.07,
          currency: "CNY",
          confidence: 0.9,
          needsReview: false
        }
      ]
    };

    const normalized = inheritSharedExtractionFields(batch);

    expect(normalized.items[0]).toMatchObject({
      chargeMonth: "2026-05",
      sourceType: "property_receipt",
      receiptDate: "2026-05-06",
      paymentDate: "2026-05-06"
    });
  });

  it("inherits shared receipt fields across items from the same screenshot", () => {
    const batch: ExtractedBillBatch = {
      items: [
        {
          type: "parking",
          label: "摩托车位管理费",
          amount: 10,
          currency: "CNY",
          chargeMonth: "2026-05",
          sourceType: "property_receipt",
          receiptDate: "2026-05-06",
          paymentDate: "2026-05-06",
          confidence: 0.92,
          needsReview: false
        },
        {
          type: "water",
          label: "水费",
          amount: 11.07,
          currency: "CNY",
          chargeMonth: "2026-05",
          confidence: 0.9,
          needsReview: false
        },
        {
          type: "property_management",
          label: "物业管理费",
          amount: 313,
          currency: "CNY",
          chargeMonth: "2026-05",
          sourceType: "property_receipt",
          receiptDate: "2026-05-06",
          paymentDate: "2026-05-06",
          confidence: 0.93,
          needsReview: false
        }
      ]
    };

    const normalized = inheritSharedExtractionFields(batch);
    const water = normalized.items.find(item => item.type === "water");

    expect(water).toMatchObject({
      sourceType: "property_receipt",
      receiptDate: "2026-05-06",
      paymentDate: "2026-05-06"
    });
  });

  it("does not inherit conflicting shared fields", () => {
    const batch: ExtractedBillBatch = {
      items: [
        {
          type: "water",
          label: "水费",
          amount: 11.07,
          currency: "CNY",
          chargeMonth: "2026-05",
          receiptDate: "2026-05-06",
          confidence: 0.9,
          needsReview: false
        },
        {
          type: "electricity",
          label: "电费",
          amount: 35.7,
          currency: "CNY",
          chargeMonth: "2026-06",
          receiptDate: "2026-06-06",
          confidence: 0.9,
          needsReview: false
        },
        {
          type: "gas",
          label: "燃气费",
          amount: 16.32,
          currency: "CNY",
          confidence: 0.9,
          needsReview: false
        }
      ]
    };

    const normalized = inheritSharedExtractionFields(batch);
    const gas = normalized.items.find(item => item.type === "gas");

    expect(gas?.chargeMonth).toBeUndefined();
    expect(gas?.receiptDate).toBeUndefined();
  });
});
