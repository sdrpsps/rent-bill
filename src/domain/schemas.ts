import { z } from "zod";

export const billTypes = [
  "rent",
  "water",
  "electricity",
  "gas",
  "property_management",
  "parking",
  "other"
] as const;

export const BillTypeSchema = z.enum(billTypes);
export type BillType = z.infer<typeof BillTypeSchema>;

export const sourceTypes = [
  "manual",
  "property_receipt",
  "electricity_app",
  "gas_app",
  "water_app",
  "other_receipt",
  "unknown"
] as const;

export const SourceTypeSchema = z.enum(sourceTypes);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const MonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "month must be YYYY-MM");
export const DateSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/, "date must be YYYY-MM-DD");
export const CurrencySchema = z.literal("CNY");

function blankStringToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

const OptionalMonthSchema = z.preprocess(blankStringToUndefined, MonthSchema.optional());
const OptionalDateSchema = z.preprocess(blankStringToUndefined, DateSchema.optional());
const OptionalSourceTypeSchema = z.preprocess(blankStringToUndefined, SourceTypeSchema.optional());
const OptionalNonEmptyStringSchema = z.preprocess(
  blankStringToUndefined,
  z.string().trim().min(1).optional()
);
const OptionalStringSchema = z.preprocess(blankStringToUndefined, z.string().optional());

export const AmountSchema = z
  .number()
  .nonnegative()
  .refine(value => Number.isFinite(value), "amount must be finite")
  .refine(value => Math.abs(Math.round(value * 100) - value * 100) < 1e-8, "amount must have at most 2 decimals");

export const BillComponentSchema = z.object({
  label: z.string().trim().min(1),
  amount: AmountSchema,
  currency: CurrencySchema.default("CNY"),
  billingMonth: OptionalMonthSchema,
  servicePeriodStart: OptionalDateSchema,
  servicePeriodEnd: OptionalDateSchema,
  usage: OptionalNonEmptyStringSchema,
  note: OptionalNonEmptyStringSchema
}).strict();

export type BillComponent = z.infer<typeof BillComponentSchema>;

export const ExtractedBillSchema = z.object({
  type: BillTypeSchema,
  label: z.string().trim().min(1),
  amount: AmountSchema,
  currency: CurrencySchema.default("CNY"),
  month: OptionalMonthSchema,
  billingMonth: OptionalMonthSchema,
  chargeMonth: OptionalMonthSchema,
  rentBillingMonth: OptionalMonthSchema,
  servicePeriodStart: OptionalDateSchema,
  servicePeriodEnd: OptionalDateSchema,
  sourceType: OptionalSourceTypeSchema,
  sourceName: OptionalNonEmptyStringSchema,
  source: OptionalNonEmptyStringSchema,
  usage: OptionalNonEmptyStringSchema,
  usageText: OptionalNonEmptyStringSchema,
  statementDate: OptionalDateSchema,
  receiptDate: OptionalDateSchema,
  dueDate: OptionalDateSchema,
  paidDate: OptionalDateSchema,
  paymentDate: OptionalDateSchema,
  components: z.array(BillComponentSchema).optional(),
  note: OptionalNonEmptyStringSchema,
  rawText: OptionalStringSchema,
  confidence: z.number().min(0).max(1),
  needsReview: z.boolean(),
  reviewReason: OptionalNonEmptyStringSchema
}).strict();

export type ExtractedBill = z.infer<typeof ExtractedBillSchema>;

export const ExtractedBillSharedFieldsSchema = z.object({
  month: OptionalMonthSchema,
  chargeMonth: OptionalMonthSchema,
  sourceType: OptionalSourceTypeSchema,
  sourceName: OptionalNonEmptyStringSchema,
  source: OptionalNonEmptyStringSchema,
  statementDate: OptionalDateSchema,
  receiptDate: OptionalDateSchema,
  dueDate: OptionalDateSchema,
  paidDate: OptionalDateSchema,
  paymentDate: OptionalDateSchema,
  rawText: OptionalStringSchema
}).strict();

export type ExtractedBillSharedFields = z.infer<typeof ExtractedBillSharedFieldsSchema>;

export const ExtractedBillBatchSchema = z.object({
  shared: ExtractedBillSharedFieldsSchema.optional(),
  items: z.array(ExtractedBillSchema).min(1)
}).strict();

export type ExtractedBillBatch = z.infer<typeof ExtractedBillBatchSchema>;

export const BillItemSchema = z.object({
  id: z.string(),
  houseId: z.string(),
  month: MonthSchema,
  type: BillTypeSchema,
  label: z.string(),
  amount: AmountSchema,
  currency: CurrencySchema.default("CNY"),
  billingMonth: MonthSchema.nullable().optional(),
  chargeMonth: MonthSchema.nullable().optional(),
  rentBillingMonth: MonthSchema.nullable().optional(),
  servicePeriodStart: DateSchema.nullable().optional(),
  servicePeriodEnd: DateSchema.nullable().optional(),
  sourceType: SourceTypeSchema.nullable().optional(),
  sourceName: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  usage: z.string().nullable().optional(),
  usageText: z.string().nullable().optional(),
  statementDate: DateSchema.nullable().optional(),
  receiptDate: DateSchema.nullable().optional(),
  dueDate: DateSchema.nullable().optional(),
  paidDate: DateSchema.nullable().optional(),
  paymentDate: DateSchema.nullable().optional(),
  components: z.array(BillComponentSchema).nullable().optional(),
  note: z.string().nullable().optional(),
  imagePath: z.string().nullable().optional(),
  imageHash: z.string().nullable().optional(),
  rawText: z.string().nullable().optional(),
  confidence: z.number().nullable().optional(),
  needsReview: z.boolean(),
  reviewReason: z.string().nullable().optional(),
  createdAt: z.date(),
  updatedAt: z.date()
}).strict();

export type BillItem = z.infer<typeof BillItemSchema>;

export const MonthlyBillSummaryItemSchema = z.object({
  id: z.string().optional(),
  type: BillTypeSchema,
  label: z.string(),
  amount: AmountSchema,
  currency: CurrencySchema.default("CNY"),
  billingMonth: MonthSchema.optional(),
  servicePeriodStart: DateSchema.optional(),
  servicePeriodEnd: DateSchema.optional(),
  sourceType: SourceTypeSchema.optional(),
  sourceName: z.string().optional(),
  source: z.string().optional(),
  usage: z.string().optional(),
  usageText: z.string().optional(),
  components: z.array(BillComponentSchema).optional(),
  note: z.string().optional(),
  needsReview: z.boolean().optional(),
  reviewReason: z.string().optional()
}).strict();

export const MonthlyBillSummarySchema = z.object({
  houseId: z.string().optional(),
  houseName: z.string().optional(),
  month: MonthSchema.optional(),
  chargeMonth: MonthSchema,
  rentBillingMonth: MonthSchema.optional(),
  title: z.string(),
  items: z.array(MonthlyBillSummaryItemSchema),
  totalAmount: AmountSchema,
  currency: CurrencySchema.default("CNY"),
  notes: z.array(z.string()).optional(),
  generatedAt: z.string()
}).strict();

export type MonthlyBillSummary = z.infer<typeof MonthlyBillSummarySchema>;

export const CreateBillItemInputSchema = ExtractedBillSchema.extend({
  houseId: z.string().trim().min(1),
  imagePath: z.string().optional(),
  imageHash: z.string().optional()
});

export type CreateBillItemInput = z.infer<typeof CreateBillItemInputSchema>;

export const ManualBillItemInputSchema = z.object({
  houseId: z.string().trim().min(1),
  month: MonthSchema,
  type: BillTypeSchema,
  label: z.string().trim().min(1),
  amount: AmountSchema,
  currency: CurrencySchema.default("CNY"),
  billingMonth: MonthSchema.optional(),
  servicePeriodStart: DateSchema.optional(),
  servicePeriodEnd: DateSchema.optional(),
  sourceType: SourceTypeSchema.default("manual"),
  sourceName: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1).optional(),
  usage: z.string().trim().min(1).optional(),
  note: z.string().trim().min(1).optional()
}).strict();

export type ManualBillItemInput = z.infer<typeof ManualBillItemInputSchema>;
