import { describe, expect, it } from "vitest";
import {
  parseExtractedBillJson,
  renderExtractionContext,
  VisionProviderError
} from "../src/providers/visionProvider.js";

const extractedBill = {
  type: "electricity",
  label: "电费",
  chargeMonth: "2026-06",
  amount: 35.7,
  currency: "CNY",
  confidence: 0.91,
  needsReview: false
};

describe("vision provider JSON parsing", () => {
  it("parses a single extracted bill object", () => {
    const result = parseExtractedBillJson(JSON.stringify(extractedBill), "gemini");

    expect(result.type).toBe("electricity");
    expect(result.amount).toBe(35.7);
  });

  it("rejects a top-level array because schema requires one object", () => {
    expect(() => parseExtractedBillJson(JSON.stringify([extractedBill]), "gemini")).toThrow(
      VisionProviderError
    );
  });

  it("rejects an items wrapper because it is not the output schema", () => {
    expect(() =>
      parseExtractedBillJson(JSON.stringify({ items: [extractedBill] }), "gemini")
    ).toThrow(VisionProviderError);
  });

  it("rejects provider-specific aliases instead of normalizing them", () => {
    expect(() =>
      parseExtractedBillJson(
        JSON.stringify({
          billType: "electricity",
          billTypeZh: "电费",
          amount: 35.7,
          confidence: 1,
          needsReview: false
        }),
        "gemini"
      )
    ).toThrow(VisionProviderError);
  });

  it("rejects non-schema component detail fields", () => {
    expect(() =>
      parseExtractedBillJson(
        JSON.stringify({
          type: "gas",
          label: "燃气费",
          amount: 6.12,
          currency: "CNY",
          chargeMonth: "2026-05",
          confidence: 1,
          needsReview: false,
          components: [
            {
              description: "本期用气",
              unitPrice: 3.4,
              quantity: 1.8,
              unit: "m3"
            }
          ]
        }),
        "gemini"
      )
    ).toThrow(VisionProviderError);
  });

  it("parses valid schema-native components", () => {
    const result = parseExtractedBillJson(
      JSON.stringify({
        type: "gas",
        label: "燃气费",
        amount: 6.12,
        currency: "CNY",
        chargeMonth: "2026-05",
        confidence: 1,
        needsReview: false,
        components: [
          {
            label: "本期用气",
            amount: 6.12,
            currency: "CNY",
            usage: "1.8 m3 x 3.4 元/m3"
          }
        ]
      }),
      "gemini"
    );

    expect(result).toMatchObject({
      type: "gas",
      label: "燃气费",
      components: [
        {
          label: "本期用气",
          usage: "1.8 m3 x 3.4 元/m3"
        }
      ]
    });
  });

  it("renders only extraction context, not schema instructions", () => {
    expect(renderExtractionContext({ hint: "5月燃气费", preferredMonth: "2026-05" })).toBe(
      "User hint: 5月燃气费\nPreferred month: 2026-05"
    );
  });
});
