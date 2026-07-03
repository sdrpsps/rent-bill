import { GoogleGenAI } from "@google/genai";
import { getExtractedBillJsonSchema } from "../domain/extractedBillJsonSchema.js";
import type { ExtractedBill } from "../domain/schemas.js";
import {
  mimeTypeForImagePath,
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
    const response = (await this.client.models.generateContent({
      model: this.model,
      contents: [
        {
          role: "user",
          parts: [
            { text: context },
            {
              inlineData: {
                mimeType: mimeTypeForImagePath(input.imagePath),
                data: imageBase64
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: getExtractedBillJsonSchema()
      }
    })) as GeminiTextResponse;

    if (!response.text) {
      throw new VisionProviderError(
        "Gemini returned an empty extraction response.",
        "VISION_EMPTY_RESPONSE",
        this.provider
      );
    }

    return parseExtractedBillJson(response.text, this.provider);
  }
}
