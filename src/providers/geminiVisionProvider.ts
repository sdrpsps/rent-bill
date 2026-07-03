import { GoogleGenAI } from "@google/genai";
import type { ExtractedBill } from "../domain/schemas.js";
import {
  mimeTypeForImagePath,
  parseExtractedBillJson,
  readImageAsBase64,
  renderExtractionPrompt,
  VisionProviderError,
  type ExtractBillInput,
  type VisionProvider
} from "./visionProvider.js";

export type GeminiVisionProviderOptions = {
  apiKey: string;
  model: string;
};

type GeminiTextResponse = {
  text?: string;
};

export class GeminiVisionProvider implements VisionProvider {
  readonly provider = "gemini";
  readonly model: string;
  private readonly client: GoogleGenAI;

  constructor(options: GeminiVisionProviderOptions) {
    this.model = options.model;
    this.client = new GoogleGenAI({ apiKey: options.apiKey });
  }

  async extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill> {
    const prompt = renderExtractionPrompt(input);
    const imageBase64 = await readImageAsBase64(input.imagePath);
    const response = (await this.client.models.generateContent({
      model: this.model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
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
        responseMimeType: "application/json"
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
