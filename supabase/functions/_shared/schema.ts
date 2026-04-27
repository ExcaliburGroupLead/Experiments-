// Mirrors packages/shared/src/readingSchema.ts.
// Edge functions run on Deno without the workspace bundler, so we keep an
// inline copy here. Keep this file in sync with packages/shared.

import { z } from "https://esm.sh/zod@3.23.8";

export const PointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const LineReadingSchema = z.object({
  title: z.string(),
  qualities: z.array(z.string()).max(6),
  interpretation: z.string(),
});

export const ReadingAnalysisSchema = z.object({
  summary: z.string(),
  at_a_glance: z.string(),
  heart_line: LineReadingSchema,
  head_line: LineReadingSchema,
  life_line: LineReadingSchema,
  fate_line: LineReadingSchema,
  sun_line: LineReadingSchema,
  palm_features: z.object({
    shape: z.string(),
    fingers: z.string(),
    thumb: z.string(),
    mounts: z.string(),
  }),
  what_this_means: z.object({
    strengths: z.string(),
    challenges: z.string(),
    love: z.string(),
    career_path: z.string(),
  }),
  palm_line_overlay: z.object({
    heart: z.array(PointSchema).min(2),
    head: z.array(PointSchema).min(2),
    life: z.array(PointSchema).min(2),
    fate: z.array(PointSchema).min(2).optional(),
    sun: z.array(PointSchema).min(2).optional(),
  }),
});
export type ReadingAnalysis = z.infer<typeof ReadingAnalysisSchema>;

export const FREE_SECTION_KEYS = [
  "summary",
  "at_a_glance",
  "heart_line",
  "life_line",
  "palm_line_overlay",
] as const;

export const PAID_SECTION_KEYS = [
  "head_line",
  "fate_line",
  "sun_line",
  "palm_features",
  "what_this_means",
] as const;

export const PREMIUM_PRODUCT_ID = "premium_monthly" as const;

export function stripPaidSections(
  analysis: ReadingAnalysis,
): Partial<ReadingAnalysis> {
  const out: Record<string, unknown> = {};
  for (const k of FREE_SECTION_KEYS) out[k] = analysis[k];
  return out as Partial<ReadingAnalysis>;
}
