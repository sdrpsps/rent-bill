import type { BillItem as PrismaBillItem } from "@prisma/client";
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

export async function createBillItem(input: CreateBillItemInput): Promise<BillItem> {
  const data = CreateBillItemInputSchema.parse(input);

  if (data.imageHash) {
    const duplicate = await findDuplicateByImageHash(data.houseId, data.imageHash);
    if (duplicate) {
      return duplicate;
    }
  }

  const created = await prisma.billItem.create({
    data: {
      houseId: data.houseId,
      month: data.month ?? data.chargeMonth ?? data.billingMonth ?? "2000-01",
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
