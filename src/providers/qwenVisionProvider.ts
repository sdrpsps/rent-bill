import OpenAI from "openai";
import {
  getExtractedBillBatchResponseFormat,
  getExtractedBillResponseFormat
} from "../domain/extractedBillJsonSchema.js";
import type { ExtractedBill, ExtractedBillBatch } from "../domain/schemas.js";
import {
  parseExtractedBillBatchJson,
  parseExtractedBillJson,
  resolveImageUrlForProvider,
  renderExtractionContext,
  VisionProviderError,
  type ExtractBillInput,
  type VisionProvider
} from "./visionProvider.js";

export type QwenChatClient = {
  chat: {
    completions: {
      create(input: {
        model: string;
        messages: Array<{
          role: "user";
          content: Array<
            | { type: "text"; text: string }
            | { type: "image_url"; image_url: { url: string } }
          >;
        }>;
        response_format:
          | ReturnType<typeof getExtractedBillResponseFormat>
          | ReturnType<typeof getExtractedBillBatchResponseFormat>;
        temperature: number;
        enable_thinking: false;
      }): Promise<{
        choices: Array<{
          message?: {
            content?: string | null;
          };
        }>;
      }>;
    };
  };
};

export type QwenVisionProviderOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  client?: QwenChatClient;
};

export function normalizeQwenBaseUrl(baseUrl: string): string {
  return baseUrl
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/chat\/completions$/i, "");
}

function qwenRequestFailureDetails(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const status = "status" in error ? error.status : undefined;
    const code = "code" in error ? error.code : undefined;
    const requestId = "request_id" in error ? error.request_id : undefined;
    return {
      message: error.message,
      ...(typeof status === "number" || typeof status === "string" ? { status } : {}),
      ...(typeof code === "string" ? { code } : {}),
      ...(typeof requestId === "string" ? { requestId } : {})
    };
  }

  return { message: String(error) };
}

export class QwenVisionProvider implements VisionProvider {
  readonly provider = "qwen";
  readonly model: string;
  private readonly client: QwenChatClient;

  constructor(options: QwenVisionProviderOptions) {
    this.model = options.model;
    this.client =
      options.client ??
      new OpenAI({
        apiKey: options.apiKey,
        baseURL: normalizeQwenBaseUrl(options.baseUrl)
      });
  }

  async extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill> {
    const context = renderExtractionContext(input);
    const imageUrl = await resolveImageUrlForProvider(input);
    const response = await this.createCompletion(context, imageUrl, getExtractedBillResponseFormat());

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new VisionProviderError(
        "Qwen returned an empty extraction response.",
        "VISION_EMPTY_RESPONSE",
        this.provider
      );
    }

    return parseExtractedBillJson(content, this.provider);
  }

  async extractBillsFromImage(input: ExtractBillInput): Promise<ExtractedBillBatch> {
    const context = renderExtractionContext(input, { multiple: true });
    const imageUrl = await resolveImageUrlForProvider(input);
    const response = await this.createCompletion(context, imageUrl, getExtractedBillBatchResponseFormat());

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new VisionProviderError(
        "Qwen returned an empty extraction response.",
        "VISION_EMPTY_RESPONSE",
        this.provider
      );
    }

    return parseExtractedBillBatchJson(content, this.provider);
  }

  private async createCompletion(
    context: string,
    imageUrl: string,
    responseFormat: ReturnType<typeof getExtractedBillResponseFormat> | ReturnType<typeof getExtractedBillBatchResponseFormat>
  ): Promise<{
    choices: Array<{
      message?: {
        content?: string | null;
      };
    }>;
  }> {
    try {
      return await this.client.chat.completions.create({
        model: this.model,
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: imageUrl } },
              { type: "text", text: context }
            ]
          }
        ],
        response_format: responseFormat,
        temperature: 0,
        enable_thinking: false
      });
    } catch (error) {
      if (error instanceof VisionProviderError) {
        throw error;
      }

      throw new VisionProviderError(
        "Qwen vision request failed. Check QWEN_BASE_URL workspace/region, QWEN_API_KEY region, model permission, and image upload limits.",
        "VISION_PROVIDER_REQUEST_FAILED",
        this.provider,
        qwenRequestFailureDetails(error)
      );
    }
  }
}
