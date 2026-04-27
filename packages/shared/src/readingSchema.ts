import { z } from "zod";

export const PointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export type Point = z.infer<typeof PointSchema>;

export const LineReadingSchema = z.object({
  title: z.string(),
  qualities: z.array(z.string()).max(6),
  interpretation: z.string(),
});
export type LineReading = z.infer<typeof LineReadingSchema>;

export const PalmFeaturesSchema = z.object({
  shape: z.string(),
  fingers: z.string(),
  thumb: z.string(),
  mounts: z.string(),
});
export type PalmFeatures = z.infer<typeof PalmFeaturesSchema>;

export const WhatThisMeansSchema = z.object({
  strengths: z.string(),
  challenges: z.string(),
  love: z.string(),
  career_path: z.string(),
});
export type WhatThisMeans = z.infer<typeof WhatThisMeansSchema>;

export const PalmLineOverlaySchema = z.object({
  heart: z.array(PointSchema).min(2),
  head: z.array(PointSchema).min(2),
  life: z.array(PointSchema).min(2),
  fate: z.array(PointSchema).min(2).optional(),
  sun: z.array(PointSchema).min(2).optional(),
});
export type PalmLineOverlay = z.infer<typeof PalmLineOverlaySchema>;

export const ReadingAnalysisSchema = z.object({
  summary: z.string(),
  at_a_glance: z.string(),
  heart_line: LineReadingSchema,
  head_line: LineReadingSchema,
  life_line: LineReadingSchema,
  fate_line: LineReadingSchema,
  sun_line: LineReadingSchema,
  palm_features: PalmFeaturesSchema,
  what_this_means: WhatThisMeansSchema,
  palm_line_overlay: PalmLineOverlaySchema,
});
export type ReadingAnalysis = z.infer<typeof ReadingAnalysisSchema>;

export const ReadingStatusSchema = z.enum(["pending", "analyzed", "failed"]);
export type ReadingStatus = z.infer<typeof ReadingStatusSchema>;

export const ReadingSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  palm_image_path: z.string(),
  share_card_path: z.string().nullable(),
  analysis_json: ReadingAnalysisSchema.nullable(),
  status: ReadingStatusSchema,
  created_at: z.string(),
});
export type Reading = z.infer<typeof ReadingSchema>;

export const InviteKindSchema = z.enum(["bf", "gf", "bff", "family"]);
export type InviteKind = z.infer<typeof InviteKindSchema>;

export const CompatibilityAnalysisSchema = z.object({
  summary: z.string(),
  score: z.number().min(0).max(100),
  strengths: z.array(z.string()),
  tensions: z.array(z.string()),
  advice: z.string(),
});
export type CompatibilityAnalysis = z.infer<typeof CompatibilityAnalysisSchema>;
