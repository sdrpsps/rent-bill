import type { ExtractedBill, ExtractedBillBatch, ExtractedBillSharedFields } from "../domain/schemas.js";

const sharedReceiptFields = [
  "sourceType",
  "sourceName",
  "source",
  "chargeMonth",
  "statementDate",
  "receiptDate",
  "dueDate",
  "paidDate",
  "paymentDate"
] as const satisfies ReadonlyArray<keyof ExtractedBill & keyof ExtractedBillSharedFields>;

function uniquePresentValue<T extends keyof ExtractedBill>(
  items: ExtractedBill[],
  field: T
): ExtractedBill[T] | undefined {
  const values = items
    .map(item => item[field])
    .filter((value): value is NonNullable<ExtractedBill[T]> => value !== undefined && value !== null);
  const distinctValues = new Set(values);

  return distinctValues.size === 1 ? values[0] : undefined;
}

export function inheritSharedExtractionFields(batch: ExtractedBillBatch): ExtractedBillBatch {
  const sharedValues = new Map<keyof ExtractedBill, ExtractedBill[keyof ExtractedBill]>();
  for (const field of sharedReceiptFields) {
    const value = batch.shared?.[field];
    if (value !== undefined) {
      sharedValues.set(field, value);
    }
  }

  for (const field of sharedReceiptFields) {
    const value = uniquePresentValue(batch.items, field);
    if (value !== undefined && !sharedValues.has(field)) {
      sharedValues.set(field, value);
    }
  }

  if (sharedValues.size === 0) {
    return batch;
  }

  return {
    shared: batch.shared,
    items: batch.items.map(item => {
      const normalized = { ...item };
      for (const [field, value] of sharedValues) {
        if (normalized[field] === undefined) {
          normalized[field] = value as never;
        }
      }
      return normalized;
    })
  };
}
