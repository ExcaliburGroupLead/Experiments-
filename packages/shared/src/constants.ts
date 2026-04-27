import type { ReadingAnalysis } from "./readingSchema";

export const PREMIUM_ENTITLEMENT = "premium" as const;
export const PREMIUM_PRODUCT_ID = "premium_monthly" as const;

export type ReadingSectionKey = keyof ReadingAnalysis;

export const FREE_SECTION_KEYS: ReadingSectionKey[] = [
  "summary",
  "at_a_glance",
  "heart_line",
  "life_line",
  "palm_line_overlay",
];

export const PAID_SECTION_KEYS: ReadingSectionKey[] = [
  "head_line",
  "fate_line",
  "sun_line",
  "palm_features",
  "what_this_means",
];

export const READING_FOOTER_DISCLAIMER =
  "For entertainment purposes only. Palm readings are a reflection, not a prescription.";

export function stripPaidSections(
  analysis: ReadingAnalysis,
): Partial<ReadingAnalysis> {
  const out: Partial<ReadingAnalysis> = {};
  for (const key of FREE_SECTION_KEYS) {
    (out as Record<string, unknown>)[key] = analysis[key];
  }
  return out;
}

export function isPaidSection(key: ReadingSectionKey): boolean {
  return PAID_SECTION_KEYS.includes(key);
}
