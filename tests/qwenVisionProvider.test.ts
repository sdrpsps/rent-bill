import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  QwenVisionProvider,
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
    expect(capturedRequest?.response_format).toEqual({ type: "json_object" });
    expect(capturedRequest?.messages[0]?.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("JSON")
    });
    expect(capturedRequest?.messages[0]?.content[1]).toMatchObject({
      type: "image_url",
      image_url: {
        url: expect.stringMatching(/^data:image\/jpeg;base64,/)
      }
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
});
