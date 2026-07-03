import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  QwenVisionProvider,
  normalizeQwenBaseUrl,
  type QwenChatClient
} from "../src/providers/qwenVisionProvider.js";
import { VisionProviderError } from "../src/providers/visionProvider.js";

function createImageFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "rent-bill-qwen-"));
  const imagePath = join(dir, "electricity.jpg");
  writeFileSync(imagePath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  return imagePath;
}

describe("Qwen vision provider", () => {
  it("sends image_url content and parses valid JSON response", async () => {
    const imagePath = createImageFixture();
    let capturedRequest: Awaited<Parameters<QwenChatClient["chat"]["completions"]["create"]>[0]> | undefined;
    const client: QwenChatClient = {
      chat: {
        completions: {
          create: async input => {
            capturedRequest = input;
            return {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      type: "electricity",
                      label: "电费",
                      chargeMonth: "2026-06",
                      amount: 35.7,
                      currency: "CNY",
                      confidence: 0.91,
                      needsReview: false
                    })
                  }
                }
              ]
            };
          }
        }
      }
    };

    const provider = new QwenVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
      model: "qwen3.6-plus",
      client
    });
    const result = await provider.extractBillFromImage({
      imagePath,
      hint: "6月电费",
      preferredMonth: "2026-06"
    });

    expect(result.type).toBe("electricity");
    expect(capturedRequest?.model).toBe("qwen3.6-plus");
    expect(capturedRequest?.response_format.type).toBe("json_schema");
    expect(capturedRequest?.response_format.json_schema.name).toBe("extracted_bill");
    expect(capturedRequest?.response_format.json_schema.strict).toBe(true);
    expect(capturedRequest?.response_format.json_schema.schema).toMatchObject({
      title: "ExtractedBill",
      additionalProperties: false
    });
    expect(capturedRequest?.enable_thinking).toBe(false);
    expect(capturedRequest?.messages[0]?.content[0]).toMatchObject({
      type: "image_url",
      image_url: {
        url: expect.stringMatching(/^data:image\/jpeg;base64,/)
      }
    });
    expect(capturedRequest?.messages[0]?.content[1]).toMatchObject({
      type: "text",
      text: expect.stringContaining("User hint: 6月电费")
    });
  });

  it("can request and parse multiple bill items from one screenshot", async () => {
    const imagePath = createImageFixture();
    let capturedRequest: Awaited<Parameters<QwenChatClient["chat"]["completions"]["create"]>[0]> | undefined;
    const client: QwenChatClient = {
      chat: {
        completions: {
          create: async input => {
            capturedRequest = input;
            return {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      items: [
                        {
                          type: "water",
                          label: "水费",
                          chargeMonth: "2026-06",
                          amount: 11.07,
                          currency: "CNY",
                          confidence: 0.91,
                          needsReview: false
                        },
                        {
                          type: "parking",
                          label: "车位费",
                          chargeMonth: "2026-06",
                          amount: 10,
                          currency: "CNY",
                          confidence: 0.88,
                          needsReview: false
                        }
                      ]
                    })
                  }
                }
              ]
            };
          }
        }
      }
    };

    const provider = new QwenVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
      model: "qwen3.6-plus",
      client
    });
    const result = await provider.extractBillsFromImage({ imagePath });

    expect(result.items.map(item => item.type)).toEqual(["water", "parking"]);
    expect(capturedRequest?.response_format.json_schema.name).toBe("extracted_bill_batch");
    expect(capturedRequest?.response_format.json_schema.schema).toMatchObject({
      title: "ExtractedBillBatch",
      additionalProperties: false,
      properties: {
        shared: {
          additionalProperties: false
        }
      }
    });
    expect(capturedRequest?.messages[0]?.content[1]).toMatchObject({
      type: "text",
      text: "Extract all bill items from the image. Use shared for fields that apply to the whole screenshot or receipt."
    });
  });

  it("raises a controlled schema validation error for invalid model JSON", async () => {
    const imagePath = createImageFixture();
    const client: QwenChatClient = {
      chat: {
        completions: {
          create: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    type: "electricity",
                    label: "电费",
                    currency: "CNY",
                    confidence: 0.91,
                    needsReview: false
                  })
                }
              }
            ]
          })
        }
      }
    };

    const provider = new QwenVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
      model: "qwen3.6-plus",
      client
    });

    await expect(provider.extractBillFromImage({ imagePath })).rejects.toMatchObject({
      code: "VISION_SCHEMA_VALIDATION_FAILED",
      provider: "qwen"
    } satisfies Partial<VisionProviderError>);
  });

  it("wraps Qwen request failures with actionable provider context", async () => {
    const imagePath = createImageFixture();
    const client: QwenChatClient = {
      chat: {
        completions: {
          create: async () => {
            const error = new Error("403 Invalid response body: Premature close");
            Object.assign(error, { status: 403, code: "invalid_response_body" });
            throw error;
          }
        }
      }
    };

    const provider = new QwenVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
      model: "qwen3.6-plus",
      client
    });

    await expect(provider.extractBillFromImage({ imagePath })).rejects.toMatchObject({
      code: "VISION_PROVIDER_REQUEST_FAILED",
      provider: "qwen",
      details: {
        status: 403,
        code: "invalid_response_body"
      }
    } satisfies Partial<VisionProviderError>);
  });

  it("rejects local images that exceed OpenAI-compatible Base64 limits before calling Qwen", async () => {
    const dir = mkdtempSync(join(tmpdir(), "rent-bill-qwen-large-"));
    const imagePath = join(dir, "large.jpg");
    writeFileSync(imagePath, Buffer.alloc(8 * 1024 * 1024));
    const client: QwenChatClient = {
      chat: {
        completions: {
          create: async () => {
            throw new Error("should not call provider");
          }
        }
      }
    };

    const provider = new QwenVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
      model: "qwen3.6-plus",
      client
    });

    await expect(provider.extractBillFromImage({ imagePath })).rejects.toMatchObject({
      code: "VISION_IMAGE_TOO_LARGE_FOR_BASE64"
    } satisfies Partial<VisionProviderError>);
  });

  it("passes remote image URLs through without base64 conversion", async () => {
    let capturedRequest: Awaited<Parameters<QwenChatClient["chat"]["completions"]["create"]>[0]> | undefined;
    const client: QwenChatClient = {
      chat: {
        completions: {
          create: async input => {
            capturedRequest = input;
            return {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      type: "water",
                      label: "水费",
                      chargeMonth: "2026-06",
                      amount: 11.07,
                      currency: "CNY",
                      confidence: 0.9,
                      needsReview: false
                    })
                  }
                }
              ]
            };
          }
        }
      }
    };

    const provider = new QwenVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
      model: "qwen3.6-plus",
      client
    });

    await provider.extractBillFromImage({
      imageUrl: "https://example.com/bills/water.jpg",
      hint: "6月水费"
    });

    expect(capturedRequest?.messages[0]?.content[0]).toMatchObject({
      type: "image_url",
      image_url: {
        url: "https://example.com/bills/water.jpg"
      }
    });
  });

  it("normalizes full chat completions endpoints to the OpenAI-compatible base URL", () => {
    expect(
      normalizeQwenBaseUrl("https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions")
    ).toBe("https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1");
  });
});
