import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MonthlyBillSummarySchema } from "../src/domain/schemas.js";
import { renderMonthlyBillHtml } from "../src/renderer/monthlyBillRenderer.js";

describe("monthly bill renderer", () => {
  it("renders fixture data to deterministic HTML without split fields", () => {
    const fixture = JSON.parse(
      readFileSync(resolve(process.cwd(), "examples/monthly-summary.example.json"), "utf8")
    );
    const html = renderMonthlyBillHtml(MonthlyBillSummarySchema.parse(fixture));

    expect(html).toContain("2026年6月收款账单");
    expect(html).toContain("Apt 302");
    expect(html).toContain("房租");
    expect(html).toContain("¥3,429.70");
    expect(html).not.toMatch(/split|per-person|人均|分摊/i);
  });
});
