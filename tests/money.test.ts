import { describe, expect, it } from "vitest";
import { addAmounts, formatCny, parseYuanAmount } from "../src/domain/money.js";

describe("money utilities", () => {
  it("parses RMB yuan values as decimal amounts", () => {
    expect(parseYuanAmount("1500")).toBe(1500);
    expect(parseYuanAmount("11.07")).toBe(11.07);
    expect(parseYuanAmount(35.7)).toBe(35.7);
  });

  it("adds yuan amounts safely at two-decimal boundaries", () => {
    expect(addAmounts([11.07, 10, 313, 35.7, 16.32, 1500])).toBe(1886.09);
    expect(addAmounts([0.1, 0.2])).toBe(0.3);
  });

  it("formats RMB yuan with two decimals", () => {
    expect(formatCny(1886.09)).toBe("¥1,886.09");
    expect(formatCny(1500)).toBe("¥1,500.00");
  });

  it("rejects values beyond two decimals", () => {
    expect(() => parseYuanAmount("1.234")).toThrow();
  });
});
