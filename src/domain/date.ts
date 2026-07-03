import { MonthSchema } from "./schemas.js";

export function assertMonth(month: string): string {
  return MonthSchema.parse(month);
}

export function formatMonthLabel(month: string): string {
  const validMonth = assertMonth(month);
  const [year, monthNumber] = validMonth.split("-");
  return `${year}年${Number.parseInt(monthNumber, 10)}月`;
}

export function todayIsoString(): string {
  return new Date().toISOString();
}
