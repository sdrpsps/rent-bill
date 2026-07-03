import { addAmounts } from "../domain/money.js";
import {
  MonthlyBillSummarySchema,
  type BillItem,
  type MonthlyBillSummary
} from "../domain/schemas.js";
import { formatMonthLabel, todayIsoString } from "../domain/date.js";
import { findBillItemsByMonth } from "../db/billItemRepository.js";

function previousMonth(month: string): string {
  const [yearText, monthText] = month.split("-");
  const year = Number.parseInt(yearText, 10);
  const monthNumber = Number.parseInt(monthText, 10);
  if (monthNumber === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${(monthNumber - 1).toString().padStart(2, "0")}`;
}

export function buildMonthlySummary(input: {
  houseId?: string;
  houseName?: string;
  month?: string;
  chargeMonth?: string;
  rentBillingMonth?: string;
  items: BillItem[];
  generatedAt?: string;
  title?: string;
  notes?: string[];
}): MonthlyBillSummary {
  const chargeMonth = input.chargeMonth ?? input.month;
  if (!chargeMonth) {
    throw new Error("chargeMonth is required");
  }

  const items = input.items
    .filter(item => !item.needsReview)
    .map(item => ({
      id: item.id,
      type: item.type,
      label: item.label,
      amount: item.amount,
      currency: item.currency,
      billingMonth: item.billingMonth ?? undefined,
      servicePeriodStart: item.servicePeriodStart ?? undefined,
      servicePeriodEnd: item.servicePeriodEnd ?? undefined,
      sourceType: item.sourceType ?? undefined,
      sourceName: item.sourceName ?? undefined,
      source: item.source ?? undefined,
      usage: item.usage ?? item.usageText ?? undefined,
      components: item.components ?? undefined,
      note: item.note ?? undefined
    }));

  const summary = {
    houseId: input.houseId,
    houseName: input.houseName,
    month: input.month ?? chargeMonth,
    chargeMonth,
    rentBillingMonth: input.rentBillingMonth,
    title: input.title ?? `${formatMonthLabel(chargeMonth)}收款账单`,
    currency: "CNY" as const,
    items,
    totalAmount: addAmounts(items.map(item => item.amount)),
    notes: input.notes,
    generatedAt: input.generatedAt ?? todayIsoString()
  };

  return MonthlyBillSummarySchema.parse(summary);
}

export function buildDefaultRentSummary(input: {
  chargeMonth: string;
  rentAmount: number;
  houseId?: string;
  houseName?: string;
  rentBillingMonth?: string;
  generatedAt?: string;
}): MonthlyBillSummary {
  const rentBillingMonth = input.rentBillingMonth ?? previousMonth(input.chargeMonth);
  return MonthlyBillSummarySchema.parse({
    houseId: input.houseId,
    houseName: input.houseName,
    month: input.chargeMonth,
    chargeMonth: input.chargeMonth,
    rentBillingMonth,
    title: `${formatMonthLabel(input.chargeMonth)}收款账单`,
    currency: "CNY",
    items: [
      {
        type: "rent",
        label: `${Number.parseInt(rentBillingMonth.slice(5), 10)}月房租`,
        amount: input.rentAmount,
        currency: "CNY",
        billingMonth: rentBillingMonth,
        sourceType: "manual"
      }
    ],
    totalAmount: input.rentAmount,
    generatedAt: input.generatedAt ?? todayIsoString()
  });
}

export async function getMonthlySummary(input: {
  houseId: string;
  houseName: string;
  month: string;
}): Promise<MonthlyBillSummary> {
  const items = await findBillItemsByMonth(input.houseId, input.month);
  return buildMonthlySummary({ ...input, chargeMonth: input.month, items });
}
