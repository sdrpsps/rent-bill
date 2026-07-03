import { readFile } from "node:fs";
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import { basename } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import {
  ExtractedBillBatchSchema,
  ExtractedBillSchema,
  type BillType,
  type ExtractedBill,
  type ExtractedBillBatch
} from "../domain/schemas.js";
import { parseYuanAmount } from "../domain/money.js";

const readFileAsync = promisify(readFile);
const maxBase64ImageBytes = 10 * 1024 * 1024;

export const visionProviderNames = ["qwen", "gemini", "mock"] as const;
export type VisionProviderName = (typeof visionProviderNames)[number];

export type ExtractBillInput = {
  imagePath?: string;
  imageUrl?: string;
  hint?: string;
  preferredMonth?: string;
};

export type VisionProviderInfo = {
  provider: VisionProviderName;
  model: string;
};

export type VisionProvider = VisionProviderInfo & {
  extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill>;
  extractBillsFromImage(input: ExtractBillInput): Promise<ExtractedBillBatch>;
};

export type VisionProviderStatus = VisionProviderInfo & {
  configured: boolean;
  missingEnv: string[];
};

export class VisionProviderError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly provider?: VisionProviderName,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "VisionProviderError";
  }
}

export function parseVisionProviderName(value: string): VisionProviderName {
  const result = z.enum(visionProviderNames).safeParse(value);
  if (!result.success) {
    throw new VisionProviderError(
      `Unsupported VISION_PROVIDER: ${value}`,
      "VISION_PROVIDER_UNSUPPORTED",
      undefined,
      { supported: visionProviderNames }
    );
  }

  return result.data;
}

export function renderExtractionContext(input: {
  hint?: string;
  preferredMonth?: string;
}, options: { multiple?: boolean } = {}): string {
  const context = [input.hint ? `User hint: ${input.hint}` : undefined, input.preferredMonth ? `Preferred month: ${input.preferredMonth}` : undefined]
    .filter(Boolean)
    .join("\n");
  if (context) {
    return context;
  }

  return options.multiple
    ? "Extract all bill items from the image. Use shared for fields that apply to the whole screenshot or receipt."
    : "Extract the bill item from the image.";
}

export function parseExtractedBillJson(text: string, provider: VisionProviderName): ExtractedBill {
  const jsonText = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    throw new VisionProviderError(
      "Vision provider returned invalid JSON.",
      "VISION_JSON_PARSE_FAILED",
      provider,
      error instanceof Error ? error.message : String(error)
    );
  }

  const result = ExtractedBillSchema.safeParse(parsed);
  if (!result.success) {
    throw new VisionProviderError(
      "Vision provider output failed bill schema validation.",
      "VISION_SCHEMA_VALIDATION_FAILED",
      provider,
      result.error.flatten()
    );
  }

  return result.data;
}

export function parseExtractedBillBatchJson(text: string, provider: VisionProviderName): ExtractedBillBatch {
  const jsonText = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    throw new VisionProviderError(
      "Vision provider returned invalid JSON.",
      "VISION_JSON_PARSE_FAILED",
      provider,
      error instanceof Error ? error.message : String(error)
    );
  }

  const normalized = Array.isArray(parsed) ? parsed : "items" in Object(parsed) ? parsed : { items: [parsed] };
  const result = ExtractedBillBatchSchema.safeParse(normalized);
  if (!result.success) {
    throw new VisionProviderError(
      "Vision provider output failed bill batch schema validation.",
      "VISION_SCHEMA_VALIDATION_FAILED",
      provider,
      result.error.flatten()
    );
  }

  return result.data;
}

export function mimeTypeForImagePath(imagePath: string): string {
  const extension = extname(imagePath).toLowerCase();
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  return "image/jpeg";
}

export async function readImageAsBase64(imagePath: string): Promise<string> {
  const buffer = await readFileAsync(imagePath);
  return buffer.toString("base64");
}

export async function readImageAsDataUrl(imagePath: string): Promise<string> {
  const file = await stat(imagePath);
  const estimatedBase64Bytes = Math.ceil(file.size / 3) * 4;
  if (estimatedBase64Bytes > maxBase64ImageBytes) {
    throw new VisionProviderError(
      "Local image is too large for OpenAI-compatible Base64 upload. Use --image-url with an OSS/public HTTPS URL or compress the image below 7 MB.",
      "VISION_IMAGE_TOO_LARGE_FOR_BASE64",
      undefined,
      {
        imagePath,
        fileBytes: file.size,
        estimatedBase64Bytes,
        maxBase64ImageBytes
      }
    );
  }

  const base64 = await readImageAsBase64(imagePath);
  return `data:${mimeTypeForImagePath(imagePath)};base64,${base64}`;
}

export async function resolveImageUrlForProvider(input: ExtractBillInput): Promise<string> {
  if (input.imageUrl) {
    return input.imageUrl;
  }

  if (input.imagePath) {
    return readImageAsDataUrl(input.imagePath);
  }

  throw new VisionProviderError(
    "Either imagePath or imageUrl is required.",
    "VISION_IMAGE_INPUT_REQUIRED"
  );
}

const typeLabels: Record<BillType, string> = {
  rent: "房租",
  water: "水费",
  electricity: "电费",
  gas: "燃气费",
  property_management: "物业管理费",
  parking: "车位费",
  other: "其他"
};

function inferType(text: string): BillType | undefined {
  if (/电|electric/i.test(text)) return "electricity";
  if (/水|water/i.test(text)) return "water";
  if (/燃气|煤气|gas/i.test(text)) return "gas";
  if (/车位|停车|parking/i.test(text)) return "parking";
  if (/物业|property/i.test(text)) return "property_management";
  if (/租|rent/i.test(text)) return "rent";
  return undefined;
}

function inferMonth(text: string, preferredMonth?: string): string | undefined {
  if (preferredMonth) return preferredMonth;
  const direct = text.match(/(20\d{2})[-/年.](0?[1-9]|1[0-2])/);
  if (direct) {
    return `${direct[1]}-${direct[2].padStart(2, "0")}`;
  }

  return undefined;
}

function inferAmount(text: string): number | undefined {
  const decimal = text.match(/(\d+\.\d{1,2})/);
  if (decimal) return parseYuanAmount(decimal[1]);

  const labelled = text.match(/(?:¥|￥|金额|费用|amount)\s*(\d+)(?:\s*(?:元|yuan|rmb))?/i);
  if (labelled) return parseYuanAmount(labelled[1]);

  const yuan = text.match(/(\d+)\s*(?:元|yuan|rmb)/i);
  return yuan ? parseYuanAmount(yuan[1]) : undefined;
}

export class MockVisionProvider implements VisionProvider {
  readonly provider = "mock";
  readonly model = "mock";

  async extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill> {
    const imageName = input.imagePath ? basename(input.imagePath) : input.imageUrl ?? "";
    const context = `${input.hint ?? ""} ${imageName}`;
    const type = inferType(context);
    const month = inferMonth(context, input.preferredMonth);
    const amount = inferAmount(context);
    const needsReview = !type || !month || amount === undefined;

    return ExtractedBillSchema.parse({
      type: type ?? "other",
      label: type ? typeLabels[type] : "待确认账单",
      month: month ?? "2000-01",
      chargeMonth: month ?? "2000-01",
      amount: amount ?? 0,
      currency: "CNY",
      source: "mock-extractor",
      sourceType: "unknown",
      usage: input.hint,
      rawText: context.trim(),
      confidence: needsReview ? 0.2 : 0.9,
      needsReview,
      reviewReason: needsReview ? "mock extractor could not confidently infer type, month, or amount" : undefined
    });
  }

  async extractBillsFromImage(input: ExtractBillInput): Promise<ExtractedBillBatch> {
    return { items: [await this.extractBillFromImage(input)] };
  }
}
