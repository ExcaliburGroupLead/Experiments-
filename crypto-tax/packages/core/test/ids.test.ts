import { describe, expect, it } from "vitest";
import { contentHash, deterministicId } from "../src/ids.js";

describe("deterministicId", () => {
  it("is stable across calls", () => {
    const a = deterministicId("entries", "ethereum", "0xabc", 3, "ETH");
    const b = deterministicId("entries", "ethereum", "0xabc", 3, "ETH");
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{32}$/);
  });

  it("differs by namespace and by any part", () => {
    const base = deterministicId("entries", "a", "b");
    expect(deterministicId("events", "a", "b")).not.toBe(base);
    expect(deterministicId("entries", "a", "c")).not.toBe(base);
  });

  it("does not confuse part boundaries", () => {
    expect(deterministicId("ns", "ab", "c")).not.toBe(deterministicId("ns", "a", "bc"));
    expect(deterministicId("ns", "ab")).not.toBe(deterministicId("ns", "a", "b"));
  });

  it("handles bigint and number parts", () => {
    expect(deterministicId("ns", 12345678901234567890n)).toBe(
      deterministicId("ns", "12345678901234567890"),
    );
  });
});

describe("contentHash", () => {
  it("hashes strings and bytes consistently", () => {
    expect(contentHash("hello")).toBe(contentHash(new TextEncoder().encode("hello")));
    expect(contentHash("hello")).toMatch(/^[0-9a-f]{64}$/);
    expect(contentHash("hello")).not.toBe(contentHash("hello "));
  });
});
