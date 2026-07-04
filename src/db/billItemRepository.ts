import type { BillItem as PrismaBillItem } from "../../prisma/generated/index.js";
import { prisma } from "./prisma.js";
import {
  BillComponentSchema,
  CreateBillItemInputSchema,
  ManualBillItemInputSchema,
  type BillItem,
  type CreateBillItemInput,
  type ManualBillItemInput
} from "../domain/schemas.js";

function mapBillItem(item: PrismaBillItem): BillItem {
  const parsedComponents =
    "componentsJson" in item && item.componentsJson
      ? BillComponentSchema.array().parse(JSON.parse(item.componentsJson))
      : undefined;

  return {
    ...item,
    type: item.type as BillItem["type"],
    currency: item.currency as BillItem["currency"],
    sourceType: "sourceType" in item ? (item.sourceType as BillItem["sourceType"]) : undefined,
    components: parsedComponents
  };
}

function isLegacyImageHashUniqueError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const code = "code" in error ? error.code : undefined;
  const meta = "meta" in error && typeof error.meta === "object" && error.meta !== null ? error.meta : {};
  const target = "target" in meta ? meta.target : undefined;

  return (
    code === "P2002" &&
    Array.isArray(target) &&
    target.includes("houseId") &&
    target.includes("imageHash")
  );
}

async function allowMultipleItemsPerImage(): Promise<void> {
  await prisma.$executeRawUnsafe('DROP INDEX IF EXISTS "BillItem_houseId_imageHash_key"');
  await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS "BillItem_houseId_imageHash_idx" ON "BillItem"("houseId", "imageHash")');
}

async function insertBillItem(data: CreateBillItemInput, month: string): Promise<BillItem> {
  const created = await prisma.billItem.create({
    data: {
      houseId: data.houseId,
      month,
      billingMonth: data.billingMonth,
      chargeMonth: data.chargeMonth,
      rentBillingMonth: data.rentBillingMonth,
      servicePeriodStart: data.servicePeriodStart,
      servicePeriodEnd: data.servicePeriodEnd,
      type: data.type,
      label: data.label,
      amount: data.amount,
      currency: data.currency,
      source: data.source,
      sourceType: data.sourceType,
      sourceName: data.sourceName,
      usage: data.usage,
      usageText: data.usageText,
      statementDate: data.statementDate,
      receiptDate: data.receiptDate,
      dueDate: data.dueDate,
      paidDate: data.paidDate,
      paymentDate: data.paymentDate,
      componentsJson: data.components ? JSON.stringify(data.components) : undefined,
      note: data.note,
      imagePath: data.imagePath,
      imageHash: data.imageHash,
      rawText: data.rawText,
      confidence: data.confidence,
      needsReview: data.needsReview,
      reviewReason: data.reviewReason
    }
  });

  return mapBillItem(created);
}

export async function createBillItem(input: CreateBillItemInput): Promise<BillItem> {
  const data = CreateBillItemInputSchema.parse(input);
  const month = data.month ?? data.chargeMonth ?? data.billingMonth ?? "2000-01";

  if (data.imageHash) {
    const duplicate = await findDuplicateBillItem(data.houseId, data.imageHash, {
      month,
      type: data.type,
      label: data.label,
      amount: data.amount,
      billingMonth: data.billingMonth,
      chargeMonth: data.chargeMonth,
      servicePeriodStart: data.servicePeriodStart,
      servicePeriodEnd: data.servicePeriodEnd
    });
    if (duplicate) {
      return duplicate;
    }
  }

  try {
    return await insertBillItem(data, month);
  } catch (error) {
    if (!data.imageHash || !isLegacyImageHashUniqueError(error)) {
      throw error;
    }

    await allowMultipleItemsPerImage();
    const duplicate = await findDuplicateBillItem(data.houseId, data.imageHash, {
      month,
      type: data.type,
      label: data.label,
      amount: data.amount,
      billingMonth: data.billingMonth,
      chargeMonth: data.chargeMonth,
      servicePeriodStart: data.servicePeriodStart,
      servicePeriodEnd: data.servicePeriodEnd
    });

    return duplicate ?? insertBillItem(data, month);
  }
}

export async function updateBillItemMissingFields(
  existing: BillItem,
  input: CreateBillItemInput
): Promise<BillItem> {
  const data = CreateBillItemInputSchema.parse(input);
  const update: Partial<
    Record<
      | "billingMonth"
      | "chargeMonth"
      | "rentBillingMonth"
      | "servicePeriodStart"
      | "servicePeriodEnd"
      | "sourceType"
      | "sourceName"
      | "source"
      | "usage"
      | "usageText"
      | "statementDate"
      | "receiptDate"
      | "dueDate"
      | "paidDate"
      | "paymentDate"
      | "note"
      | "imagePath"
      | "imageHash"
      | "rawText"
      | "reviewReason",
      string
    >
  > & { confidence?: number; componentsJson?: string } = {};

  function fillStringField(
    field:
      | "billingMonth"
      | "chargeMonth"
      | "rentBillingMonth"
      | "servicePeriodStart"
      | "servicePeriodEnd"
      | "sourceType"
      | "sourceName"
      | "source"
      | "usage"
      | "usageText"
      | "statementDate"
      | "receiptDate"
      | "dueDate"
      | "paidDate"
      | "paymentDate"
      | "note"
      | "imagePath"
      | "imageHash"
      | "rawText"
      | "reviewReason"
  ): void {
    const current = existing[field];
    const incoming = data[field];
    if ((current === null || current === undefined) && incoming !== undefined) {
      update[field] = incoming;
    }
  }

  for (const field of [
    "billingMonth",
    "chargeMonth",
    "rentBillingMonth",
    "servicePeriodStart",
    "servicePeriodEnd",
    "sourceType",
    "sourceName",
    "source",
    "usage",
    "usageText",
    "statementDate",
    "receiptDate",
    "dueDate",
    "paidDate",
    "paymentDate",
    "note",
    "imagePath",
    "imageHash",
    "rawText",
    "reviewReason"
  ] as const) {
    fillStringField(field);
  }

  if ((existing.confidence === null || existing.confidence === undefined) && data.confidence !== undefined) {
    update.confidence = data.confidence;
  }

  if ((existing.components === null || existing.components === undefined) && data.components !== undefined) {
    update.componentsJson = JSON.stringify(data.components);
  }

  if (Object.keys(update).length === 0) {
    return existing;
  }

  const updated = await prisma.billItem.update({
    where: { id: existing.id },
    data: update
  });

  return mapBillItem(updated);
}

const sharedBillItemFields = [
  "sourceType",
  "sourceName",
  "source",
  "chargeMonth",
  "statementDate",
  "receiptDate",
  "dueDate",
  "paidDate",
  "paymentDate"
] as const;

function uniqueSharedBillItemValue(items: BillItem[], field: (typeof sharedBillItemFields)[number]): string | undefined {
  const values = items
    .map(item => item[field])
    .filter((value): value is string => value !== null && value !== undefined);
  const distinct = new Set(values);

  return distinct.size === 1 ? values[0] : undefined;
}

export async function updateBillItemsMissingSharedFields(items: BillItem[]): Promise<BillItem[]> {
  if (items.length < 2) {
    return items;
  }

  const sharedValues = new Map<(typeof sharedBillItemFields)[number], string>();
  for (const field of sharedBillItemFields) {
    const value = uniqueSharedBillItemValue(items, field);
    if (value !== undefined) {
      sharedValues.set(field, value);
    }
  }

  if (sharedValues.size === 0) {
    return items;
  }

  const updatedItems: BillItem[] = [];
  for (const item of items) {
    const update: Partial<Record<(typeof sharedBillItemFields)[number], string>> = {};
    for (const [field, value] of sharedValues) {
      if (item[field] === null || item[field] === undefined) {
        update[field] = value;
      }
    }

    if (Object.keys(update).length === 0) {
      updatedItems.push(item);
      continue;
    }

    const updated = await prisma.billItem.update({
      where: { id: item.id },
      data: update
    });
    updatedItems.push(mapBillItem(updated));
  }

  return updatedItems;
}

export async function createManualBillItem(input: ManualBillItemInput): Promise<BillItem> {
  const data = ManualBillItemInputSchema.parse(input);
  const created = await prisma.billItem.create({
    data: {
      houseId: data.houseId,
      month: data.month,
      billingMonth: data.billingMonth,
      type: data.type,
      label: data.label,
      amount: data.amount,
      currency: data.currency,
      source: data.source ?? "manual",
      sourceType: data.sourceType ?? "manual",
      sourceName: data.sourceName,
      usage: data.usage,
      note: data.note,
      confidence: 1,
      needsReview: false
    }
  });

  return mapBillItem(created);
}

export async function findBillItemsByMonth(
  houseId: string,
  month: string,
  options: { includeReview?: boolean } = {}
): Promise<BillItem[]> {
  const items = await prisma.billItem.findMany({
    where: {
      houseId,
      month,
      ...(options.includeReview ? {} : { needsReview: false })
    },
    orderBy: [{ type: "asc" }, { createdAt: "asc" }]
  });

  return items.map(mapBillItem);
}

export async function findDuplicateByImageHash(
  houseId: string,
  imageHash: string
): Promise<BillItem | null> {
  const item = await prisma.billItem.findFirst({
    where: {
      houseId,
      imageHash
    }
  });

  return item ? mapBillItem(item) : null;
}

export async function findBillItemsByImageHash(
  houseId: string,
  imageHash: string
): Promise<BillItem[]> {
  const items = await prisma.billItem.findMany({
    where: {
      houseId,
      imageHash
    },
    orderBy: [{ type: "asc" }, { createdAt: "asc" }]
  });

  return items.map(mapBillItem);
}

export async function findDuplicateBillItem(
  houseId: string,
  imageHash: string,
  item: {
    month: string;
    type: string;
    label: string;
    amount: number;
    billingMonth?: string;
    chargeMonth?: string;
    servicePeriodStart?: string;
    servicePeriodEnd?: string;
  }
): Promise<BillItem | null> {
  const candidates = await prisma.billItem.findMany({
    where: {
      houseId,
      imageHash,
      type: item.type,
      amount: item.amount
    },
    orderBy: [{ createdAt: "asc" }]
  });

  if (candidates.length === 0) {
    return null;
  }

  if (candidates.length === 1) {
    return mapBillItem(candidates[0]);
  }

  const scored = candidates.map(candidate => ({
    candidate,
    score:
      (candidate.label === item.label ? 4 : 0) +
      (item.month !== "2000-01" && candidate.month === item.month ? 4 : 0) +
      (item.billingMonth && candidate.billingMonth === item.billingMonth ? 3 : 0) +
      (item.chargeMonth && candidate.chargeMonth === item.chargeMonth ? 3 : 0) +
      (item.servicePeriodStart && candidate.servicePeriodStart === item.servicePeriodStart ? 2 : 0) +
      (item.servicePeriodEnd && candidate.servicePeriodEnd === item.servicePeriodEnd ? 2 : 0)
  }));
  scored.sort((left, right) => right.score - left.score);

  return mapBillItem(scored[0].candidate);
}

export async function deleteBillItemById(id: string): Promise<BillItem | null> {
  const item = await prisma.billItem.findUnique({
    where: { id }
  });

  if (!item) {
    return null;
  }

  await prisma.billItem.delete({
    where: { id }
  });

  return mapBillItem(item);
}

export async function deleteBillItemByImageHash(
  houseId: string,
  imageHash: string
): Promise<BillItem | null> {
  const item = await findDuplicateByImageHash(houseId, imageHash);
  if (!item) {
    return null;
  }

  await prisma.billItem.delete({
    where: { id: item.id }
  });

  return item;
}

export async function deleteBillItemsByImageHash(
  houseId: string,
  imageHash: string
): Promise<BillItem[]> {
  const items = await findBillItemsByImageHash(houseId, imageHash);
  if (items.length === 0) {
    return [];
  }

  await prisma.billItem.deleteMany({
    where: {
      houseId,
      imageHash
    }
  });

  return items;
}
