import { existsSync } from "node:fs";
import { Command } from "commander";
import { hashFile } from "./domain/hash.js";
import { formatCny, parseYuanAmount } from "./domain/money.js";
import { assertMonth } from "./domain/date.js";
import { toJsonFailure } from "./domain/result.js";
import { BillTypeSchema, ManualBillItemInputSchema, type ExtractedBill } from "./domain/schemas.js";
import {
  createBillItem,
  createManualBillItem,
  deleteBillItemById,
  deleteBillItemByImageHash,
  findBillItemsByMonth,
  findDuplicateByImageHash
} from "./db/billItemRepository.js";
import { getMonthlySummary } from "./services/summaryService.js";
import { createVisionProvider, getVisionProviderStatus } from "./providers/providerFactory.js";
import { VisionProviderError } from "./providers/visionProvider.js";
import { renderMonthlyBillPng } from "./renderer/monthlyBillRenderer.js";

type JsonValue = unknown;

function printJson(value: JsonValue): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} is required`);
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function validateImageUrl(imageUrl: string): string {
  const parsed = new URL(imageUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("imageUrl must be an http(s) URL");
  }
  return imageUrl;
}

function providerFailureCandidate(input: {
  error: unknown;
  hint?: string;
  preferredMonth?: string;
}): Record<string, unknown> {
  const failure = toJsonFailure(input.error);
  return {
    type: "other",
    label: "待人工确认账单",
    amount: 0,
    currency: "CNY",
    month: input.preferredMonth,
    chargeMonth: input.preferredMonth,
    source: "vision-provider",
    sourceType: "unknown",
    rawText: input.hint,
    confidence: 0,
    needsReview: true,
    reviewReason: `视觉模型调用失败：${failure.error}`,
    providerError: failure
  };
}

function summarizeBillForOutput(bill: {
  id: string;
  month: string;
  type: string;
  label: string;
  amount: number;
  currency: string;
  billingMonth?: string | null;
  chargeMonth?: string | null;
  servicePeriodStart?: string | null;
  servicePeriodEnd?: string | null;
  source?: string | null;
  sourceType?: string | null;
  receiptDate?: string | null;
  paidDate?: string | null;
  paymentDate?: string | null;
  components?: unknown[] | null;
  note?: string | null;
  needsReview: boolean;
  reviewReason?: string | null;
}): Record<string, unknown> {
  return {
    id: bill.id,
    month: bill.month,
    type: bill.type,
    label: bill.label,
    amount: bill.amount,
    currency: bill.currency,
    billingMonth: bill.billingMonth ?? undefined,
    chargeMonth: bill.chargeMonth ?? undefined,
    servicePeriodStart: bill.servicePeriodStart ?? undefined,
    servicePeriodEnd: bill.servicePeriodEnd ?? undefined,
    source: bill.source ?? undefined,
    sourceType: bill.sourceType ?? undefined,
    receiptDate: bill.receiptDate ?? undefined,
    paidDate: bill.paidDate ?? undefined,
    paymentDate: bill.paymentDate ?? undefined,
    components: bill.components ?? undefined,
    note: bill.note ?? undefined,
    needsReview: bill.needsReview,
    reviewReason: bill.reviewReason ?? undefined
  };
}

export function buildProgram(): Command {
  const program = new Command();
  program
    .name("bill")
    .description("Generate monthly rental bill PNGs from bill screenshots")
    .version("0.1.0")
    .exitOverride();

  program
    .command("add")
    .description("extract one screenshot and save a confident bill item")
    .requiredOption("--house-id <houseId>")
    .option("--image <imagePath>", "local image path")
    .option("--image-url <imageUrl>", "remote http(s) image URL")
    .option("--hint <hint>")
    .option("--preferred-month <month>")
    .action(async options => {
      const houseId = requiredString(options.houseId, "houseId");
      const imagePath = optionalString(options.image);
      const imageUrl = optionalString(options.imageUrl);
      const preferredMonth = options.preferredMonth ? assertMonth(options.preferredMonth) : undefined;

      if ((imagePath ? 1 : 0) + (imageUrl ? 1 : 0) !== 1) {
        throw new Error("exactly one of --image or --image-url is required");
      }

      if (imagePath && !existsSync(imagePath)) {
        throw new Error(`image does not exist: ${imagePath}`);
      }

      const normalizedImageUrl = imageUrl ? validateImageUrl(imageUrl) : undefined;
      const imageHash = imagePath ? await hashFile(imagePath) : undefined;
      const duplicate = imageHash ? await findDuplicateByImageHash(houseId, imageHash) : null;
      if (duplicate) {
        printJson({
          ok: true,
          duplicate: true,
          billId: duplicate.id,
          bill: summarizeBillForOutput(duplicate)
        });
        return;
      }

      let extracted: ExtractedBill;
      try {
        const provider = createVisionProvider();
        extracted = await provider.extractBillFromImage({
          imagePath,
          imageUrl: normalizedImageUrl,
          hint: options.hint,
          preferredMonth
        });
      } catch (error) {
        if (!(error instanceof VisionProviderError)) {
          throw error;
        }

        printJson({
          ok: false,
          needsReview: true,
          message: "视觉模型调用失败，请检查当前识别服务配置或改用 add-manual 人工录入。",
          candidate: providerFailureCandidate({
            error,
            hint: options.hint,
            preferredMonth
          })
        });
        return;
      }

      if (extracted.needsReview) {
        printJson({
          ok: false,
          needsReview: true,
          message: "账单金额、月份或类型不确定，请人工确认。",
          candidate: extracted
        });
        return;
      }

      const bill = await createBillItem({
        ...extracted,
        houseId,
        imagePath: imagePath ?? normalizedImageUrl,
        imageHash
      });

      printJson({
        ok: true,
        billId: bill.id,
        message: `已保存 ${bill.month} ${bill.label} ${formatCny(bill.amount)}`,
        bill: summarizeBillForOutput(bill)
      });
    });

  program
    .command("provider-info")
    .description("show active vision provider configuration without exposing secrets")
    .action(async () => {
      const status = getVisionProviderStatus();
      printJson({
        ok: true,
        provider: status.provider,
        model: status.model,
        configured: status.configured,
        missingEnv: status.missingEnv
      });
    });

  program
    .command("delete")
    .description("delete one bill item by id or by local image hash")
    .option("--id <billId>", "bill item id")
    .option("--house-id <houseId>", "house id, required with --image")
    .option("--image <imagePath>", "local image path used to find the duplicate hash")
    .action(async options => {
      const id = optionalString(options.id);
      const imagePath = optionalString(options.image);
      const houseId = optionalString(options.houseId);

      if (id && (imagePath || houseId)) {
        throw new Error("use either --id or --house-id with --image, not both");
      }

      if (!id && (!houseId || !imagePath)) {
        throw new Error("delete requires --id or both --house-id and --image");
      }

      if (imagePath && !existsSync(imagePath)) {
        throw new Error(`image does not exist: ${imagePath}`);
      }

      const deleted = id
        ? await deleteBillItemById(id)
        : await deleteBillItemByImageHash(requiredString(houseId, "houseId"), await hashFile(requiredString(imagePath, "image")));

      printJson({
        ok: true,
        deleted: Boolean(deleted),
        billId: deleted?.id,
        bill: deleted ? summarizeBillForOutput(deleted) : undefined
      });
    });

  program
    .command("add-manual")
    .description("add a known bill item without model extraction")
    .requiredOption("--house-id <houseId>")
    .requiredOption("--month <month>")
    .requiredOption("--type <type>")
    .requiredOption("--label <label>")
    .requiredOption("--amount <yuan>")
    .option("--source <source>", "source label", "manual")
    .option("--usage-text <usageText>")
    .action(async options => {
      const input = ManualBillItemInputSchema.parse({
        houseId: requiredString(options.houseId, "houseId"),
        month: assertMonth(requiredString(options.month, "month")),
        type: BillTypeSchema.parse(requiredString(options.type, "type")),
        label: requiredString(options.label, "label"),
        amount: parseYuanAmount(requiredString(options.amount, "amount")),
        source: options.source,
        usage: options.usageText
      });
      const bill = await createManualBillItem(input);

      printJson({
        ok: true,
        billId: bill.id,
        message: `已保存 ${bill.month} ${bill.label} ${formatCny(bill.amount)}`,
        bill: summarizeBillForOutput(bill)
      });
    });

  program
    .command("list")
    .description("list bill items by house and month")
    .requiredOption("--house-id <houseId>")
    .requiredOption("--month <month>")
    .option("--include-review", "include items marked as needing review", false)
    .action(async options => {
      const items = await findBillItemsByMonth(
        requiredString(options.houseId, "houseId"),
        assertMonth(requiredString(options.month, "month")),
        { includeReview: Boolean(options.includeReview) }
      );

      printJson({
        ok: true,
        items: items.map(summarizeBillForOutput),
        itemCount: items.length
      });
    });

  program
    .command("render")
    .description("generate monthly bill PNG")
    .requiredOption("--house-id <houseId>")
    .requiredOption("--house-name <houseName>")
    .requiredOption("--month <month>")
    .option("--output <outputPath>")
    .action(async options => {
      const summary = await getMonthlySummary({
        houseId: requiredString(options.houseId, "houseId"),
        houseName: requiredString(options.houseName, "houseName"),
        month: assertMonth(requiredString(options.month, "month"))
      });
      const outputPath = await renderMonthlyBillPng(summary, options.output);

      printJson({
        ok: true,
        outputPath,
        month: summary.month,
        totalAmount: summary.totalAmount,
        itemCount: summary.items.length
      });
    });

  return program;
}

export async function runCli(argv: string[]): Promise<void> {
  const program = buildProgram();
  try {
    await program.parseAsync(argv, { from: "user" });
  } catch (error) {
    printJson(toJsonFailure(error));
    process.exitCode = 1;
  }
}
