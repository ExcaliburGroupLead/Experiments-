import { describe, expect, it } from "vitest";
import {
  addBase,
  formatAmount,
  fromBaseString,
  negateBase,
  parseAmount,
  sumBase,
} from "../src/amounts.js";

describe("parseAmount", () => {
  it("converts human decimals to base units exactly", () => {
    expect(parseAmount("1.5", 18)).toBe(1500000000000000000n);
    expect(parseAmount("0.000000000000000001", 18)).toBe(1n);
    expect(parseAmount("42", 0)).toBe(42n);
    expect(parseAmount("-2.25", 8)).toBe(-225000000n);
  });

  it("accepts harmless trailing zeros beyond the asset's precision", () => {
    expect(parseAmount("1.50000000000000000000", 18)).toBe(1500000000000000000n);
  });

  it("throws on real precision loss", () => {
    expect(() => parseAmount("1.123456789", 8)).toThrow(/fractional digits/);
  });

  it("throws on malformed input", () => {
    for (const bad of ["", "1.2.3", "1e5", "0x10", "NaN", ".", "--1"]) {
      expect(() => parseAmount(bad, 18), bad).toThrow();
    }
  });
});

describe("formatAmount", () => {
  it("round-trips with parseAmount", () => {
    for (const [human, decimals] of [
      ["1.5", 18],
      ["0.000000000000000001", 18],
      ["-2.25", 8],
      ["1000000", 6],
      ["0", 18],
    ] as const) {
      expect(formatAmount(parseAmount(human, decimals), decimals)).toBe(human);
    }
  });

  it("pads small values correctly", () => {
    expect(formatAmount(1n, 6)).toBe("0.000001");
    expect(formatAmount(-1n, 6)).toBe("-0.000001");
  });

  it("accepts base-unit strings", () => {
    expect(formatAmount("1500000000000000000", 18)).toBe("1.5");
  });
});

describe("base-string arithmetic", () => {
  it("adds, negates, and sums exactly at 256-bit scale", () => {
    const big = "115792089237316195423570985008687907853269984665640564039457584007913129639935";
    expect(addBase(big, "1")).toBe(
      "115792089237316195423570985008687907853269984665640564039457584007913129639936",
    );
    expect(negateBase("5")).toBe("-5");
    expect(sumBase(["10", "-4", "-6"])).toBe("0");
  });

  it("rejects non-integer strings", () => {
    expect(() => fromBaseString("1.5")).toThrow();
    expect(() => fromBaseString("abc")).toThrow();
  });
});
