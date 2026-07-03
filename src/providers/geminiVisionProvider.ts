import { GoogleGenAI } from "@google/genai";
import {
  getExtractedBillBatchJsonSchema,
  getExtractedBillJsonSchema
} from "../domain/extractedBillJsonSchema.js";
import type { ExtractedBill, ExtractedBillBatch } from "../domain/schemas.js";
import {
  mimeTypeForImagePath,
  parseExtractedBillBatchJson,
  parseExtractedBillJson,
  readImageAsBase64,
  renderExtractionContext,
  VisionProviderError,
  type ExtractBillInput,
  type VisionProvider
} from "./visionProvider.js";

export type GeminiVisionProviderOptions = {
  apiKey: string;
  model: string;
  client?: GeminiClient;
};

type GeminiTextResponse = {
  text?: string;
};

export type GeminiGenerateContentInput = {
  model: string;
  contents: Array<{
    role: "user";
    parts: Array<
      | { text: string }
      | {
          inlineData: {
            mimeType: string;
            data: string;
          };
        }
    >;
  }>;
  config: {
    responseMimeType: string;
    responseJsonSchema: Record<string, unknown>;
    temperature: number;
  };
};

export type GeminiClient = {
  models: {
    generateContent(input: GeminiGenerateContentInput): Promise<GeminiTextResponse>;
  };
};

export class GeminiVisionProvider implements VisionProvider {
  readonly provider = "gemini";
  readonly model: string;
  private readonly client: GeminiClient;

  constructor(options: GeminiVisionProviderOptions) {
    this.model = options.model;
    this.client = options.client ?? new GoogleGenAI({ apiKey: options.apiKey });
  }

  async extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill> {
    if (!input.imagePath) {
      throw new VisionProviderError(
        "Gemini fallback currently supports local image files only.",
        "VISION_IMAGE_PATH_REQUIRED",
        this.provider
      );
    }

    const context = renderExtractionContext(input);
    const imageBase64 = await readImageAsBase64(input.imagePath);
    const response = await this.createContent(input.imagePath, context, imageBase64, getExtractedBillJsonSchema());

    if (!response.text) {
      throw new VisionProviderError(
        "Gemini returned an empty extraction response.",
        "VISION_EMPTY_RESPONSE",
        this.provider
      );
    }

    return parseExtractedBillJson(response.text, this.provider);
  }

  async extractBillsFromImage(input: ExtractBillInput): Promise<ExtractedBillBatch> {
    if (!input.imagePath) {
      throw new VisionProviderError(
        "Gemini fallback currently supports local image files only.",
        "VISION_IMAGE_PATH_REQUIRED",
        this.provider
      );
    }

    const context = renderExtractionContext(input, { multiple: true });
    const imageBase64 = await readImageAsBase64(input.imagePath);
    const response = await this.createContent(input.imagePath, context, imageBase64, getExtractedBillBatchJsonSchema());

    if (!response.text) {
      throw new VisionProviderError(
        "Gemini returned an empty extraction response.",
        "VISION_EMPTY_RESPONSE",
        this.provider
      );
    }

    return parseExtractedBillBatchJson(response.text, this.provider);
  }

  private async createContent(
    imagePath: string,
    context: string,
    imageBase64: string,
    responseJsonSchema: Record<string, unknown>
  ): Promise<GeminiTextResponse> {
    return (await this.client.models.generateContent({
      model: this.model,
      contents: [
        {
          role: "user",
          parts: [
            { text: context },
            {
              inlineData: {
                mimeType: mimeTypeForImagePath(imagePath),
                data: imageBase64
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema,
        temperature: 0
      }
    })) as GeminiTextResponse;
  }
}
