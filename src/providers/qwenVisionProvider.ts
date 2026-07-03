import OpenAI from "openai";
import type { ExtractedBill } from "../domain/schemas.js";
import {
  parseExtractedBillJson,
  readImageAsDataUrl,
  renderExtractionPrompt,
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
        response_format: { type: "json_object" };
        temperature: number;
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
        baseURL: options.baseUrl
      });
  }

  async extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill> {
    const prompt = renderExtractionPrompt(input);
    const imageUrl = await readImageAsDataUrl(input.imagePath);
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } }
          ]
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0
    });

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
}
