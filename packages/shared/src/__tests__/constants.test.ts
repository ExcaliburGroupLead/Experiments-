import { describe, expect, it } from "@jest/globals";
import {
  FREE_SECTION_KEYS,
  PAID_SECTION_KEYS,
  isPaidSection,
  stripPaidSections,
} from "../constants";
import type { ReadingAnalysis } from "../readingSchema";

const fixture: ReadingAnalysis = {
  summary: "summary",
  at_a_glance: "glance",
  heart_line: { title: "h", qualities: ["a"], interpretation: "hi" },
  head_line: { title: "h2", qualities: ["b"], interpretation: "hd" },
  life_line: { title: "h3", qualities: ["c"], interpretation: "lf" },
  fate_line: { title: "h4", qualities: ["d"], interpretation: "ft" },
  sun_line: { title: "h5", qualities: ["e"], interpretation: "sn" },
  palm_features: { shape: "s", fingers: "f", thumb: "t", mounts: "m" },
  what_this_means: {
    strengths: "s",
    challenges: "c",
    love: "l",
    career_path: "c",
  },
  palm_line_overlay: {
    heart: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    head: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    life: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  },
};

describe("free/paid section split", () => {
  it("FREE and PAID are disjoint", () => {
    for (const k of FREE_SECTION_KEYS) {
      expect(PAID_SECTION_KEYS).not.toContain(k);
    }
  });

  it("stripPaidSections returns only free keys", () => {
    const stripped = stripPaidSections(fixture);
    for (const k of FREE_SECTION_KEYS) expect(stripped).toHaveProperty(k);
    for (const k of PAID_SECTION_KEYS) expect(stripped).not.toHaveProperty(k);
  });

  it("isPaidSection identifies paid keys", () => {
    expect(isPaidSection("head_line")).toBe(true);
    expect(isPaidSection("heart_line")).toBe(false);
  });
});
