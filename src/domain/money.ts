export function parseYuanAmount(input: string | number): number {
  const normalized = typeof input === "number" ? input.toString() : input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("amount must be a non-negative RMB yuan value with at most 2 decimals");
  }

  return normalizeAmount(Number.parseFloat(normalized));
}

export function normalizeAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("amount must be a non-negative finite number");
  }

  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function addAmounts(amounts: number[]): number {
  const minorUnits = amounts.reduce((sum, amount) => sum + Math.round(normalizeAmount(amount) * 100), 0);
  return minorUnits / 100;
}

export function formatCny(amount: number): string {
  const normalized = normalizeAmount(amount);
  return `¥${normalized.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}
