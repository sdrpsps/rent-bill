import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GeminiVisionProvider,
  type GeminiClient,
  type GeminiGenerateContentInput
} from "../src/providers/geminiVisionProvider.js";

function createImageFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "rent-bill-gemini-"));
  const imagePath = join(dir, "gas.jpg");
  writeFileSync(imagePath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  return imagePath;
}

describe("Gemini vision provider", () => {
  it("sends the extracted bill JSON schema as the response contract", async () => {
    const imagePath = createImageFixture();
    let capturedRequest: GeminiGenerateContentInput | undefined;
    const client: GeminiClient = {
      models: {
        generateContent: async input => {
          capturedRequest = input;
          return {
            text: JSON.stringify({
              type: "gas",
              label: "燃气费",
              chargeMonth: "2026-05",
              amount: 6.12,
              currency: "CNY",
              confidence: 0.95,
              needsReview: false
            })
          };
        }
      }
    };

    const provider = new GeminiVisionProvider({
      apiKey: "test-key",
      model: "gemini-2.5-flash",
      client
    });

    const result = await provider.extractBillFromImage({
      imagePath,
      hint: "5月燃气费"
    });

    expect(result.type).toBe("gas");
    expect(capturedRequest?.config.responseMimeType).toBe("application/json");
    expect(capturedRequest?.config.temperature).toBe(0);
    expect(capturedRequest?.config.responseJsonSchema).toMatchObject({
      title: "ExtractedBill",
      additionalProperties: false
    });
    expect(capturedRequest?.contents[0]?.parts[0]).toMatchObject({
      text: "User hint: 5月燃气费"
    });
  });

  it("sends the batch JSON schema with shared fields for multi-item extraction", async () => {
    const imagePath = createImageFixture();
    let capturedRequest: GeminiGenerateContentInput | undefined;
    const client: GeminiClient = {
      models: {
        generateContent: async input => {
          capturedRequest = input;
          return {
            text: JSON.stringify({
              shared: {
                sourceType: "property_receipt",
                receiptDate: "2026-05-06"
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
            })
          };
        }
      }
    };

    const provider = new GeminiVisionProvider({
      apiKey: "test-key",
      model: "gemini-2.5-flash",
      client
    });

    const result = await provider.extractBillsFromImage({ imagePath });

    expect(result.shared?.sourceType).toBe("property_receipt");
    expect(capturedRequest?.config.temperature).toBe(0);
    expect(capturedRequest?.config.responseJsonSchema).toMatchObject({
      title: "ExtractedBillBatch",
      properties: {
        shared: {
          additionalProperties: false
        }
      }
    });
  });
});
