import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import Handlebars from "handlebars";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { formatCny } from "../domain/money.js";
import { formatMonthLabel } from "../domain/date.js";
import { MonthlyBillSummarySchema, type MonthlyBillSummary } from "../domain/schemas.js";

type RenderItem = MonthlyBillSummary["items"][number] & {
  amountFormatted: string;
  amountWithComponents: string;
  metaLines: string[];
};

type RenderView = MonthlyBillSummary & {
  css: string;
  monthLabel: string;
  displayTitle: string;
  totalFormatted: string;
  generatedDate: string;
  items: RenderItem[];
};

function readTemplateFile(fileName: string): string {
  return readFileSync(resolve(process.cwd(), "templates", fileName), "utf8");
}

export function renderMonthlyBillHtml(summaryInput: MonthlyBillSummary): string {
  const summary = MonthlyBillSummarySchema.parse(summaryInput);
  const template = Handlebars.compile<RenderView>(readTemplateFile("monthly-bill.html"));
  const css = readTemplateFile("monthly-bill.css");
  const generatedDate = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(summary.generatedAt));

  return template({
    ...summary,
    css,
    monthLabel: formatMonthLabel(summary.chargeMonth),
    displayTitle: summary.title,
    totalFormatted: formatCny(summary.totalAmount),
    generatedDate,
    items: summary.items.map(item => ({
      ...item,
      amountFormatted: formatCny(item.amount),
      amountWithComponents: formatAmountWithComponents(item),
      metaLines: buildItemMetaLines(item)
    }))
  });
}

function formatAmountWithComponents(item: MonthlyBillSummary["items"][number]): string {
  const amountFormatted = formatCny(item.amount);
  if (!item.components?.length) {
    return amountFormatted;
  }

  const formula = item.components.map(component => formatCny(component.amount)).join(" + ");
  return `${amountFormatted}（${formula}）`;
}

function buildItemMetaLines(item: MonthlyBillSummary["items"][number]): string[] {
  const lines = [item.usage, item.usageText, item.sourceName, item.source].filter((value): value is string =>
    Boolean(value)
  );
  if (item.servicePeriodStart && item.servicePeriodEnd) {
    lines.push(`服务期：${item.servicePeriodStart} 至 ${item.servicePeriodEnd}`);
  } else if (item.billingMonth) {
    lines.push(`归属月：${item.billingMonth}`);
  }

  if (item.note) {
    lines.push(item.note);
  }

  return lines;
}

export function defaultOutputPath(summary: MonthlyBillSummary): string {
  return `data/output/${summary.houseId ?? "bill"}-${summary.chargeMonth}.png`;
}

export async function renderMonthlyBillPng(
  summaryInput: MonthlyBillSummary,
  outputPath = defaultOutputPath(summaryInput)
): Promise<string> {
  const summary = MonthlyBillSummarySchema.parse(summaryInput);
  const html = renderMonthlyBillHtml(summary);
  const absoluteOutputPath = resolve(process.cwd(), outputPath);
  await mkdir(dirname(absoluteOutputPath), { recursive: true });

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1600 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.locator(".bill-card").screenshot({ path: absoluteOutputPath });
  } finally {
    await browser.close();
  }

  return outputPath;
}
