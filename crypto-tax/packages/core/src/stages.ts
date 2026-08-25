import type { Db } from "./db.js";

// Pipeline DAG order. Each stage is a pure function of upstream tables plus the
// manual layer; re-running a stage rebuilds its derived tables and stamps a
// watermark so downstream stages can detect staleness.
export const STAGES = [
  "ingest",
  "normalize",
  "link",
  "classify",
  "price",
  "lots",
  "reports",
] as const;

export type Stage = (typeof STAGES)[number];

export interface StageResult {
  /** Opaque progress marker (max ingested cursor, max event ts, run ids...). */
  watermark: string;
  /** One-line human summary shown by `tax status` and after `tax run`. */
  summary: string;
}

export type StageRunner = (db: Db) => Promise<StageResult> | StageResult;

export interface WatermarkRow {
  stage: Stage;
  watermark: string;
  ran_at: string;
  summary: string | null;
}

export function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}

export function upstreamOf(stage: Stage): Stage[] {
  return STAGES.slice(0, STAGES.indexOf(stage)) as Stage[];
}

export function getWatermarks(db: Db): Map<Stage, WatermarkRow> {
  const rows = db.prepare("SELECT stage, watermark, ran_at, summary FROM stage_watermarks").all() as WatermarkRow[];
  return new Map(rows.map((r) => [r.stage, r]));
}

/** Upstream stages that ran after `stage` last did (or never ran at all). */
export function staleUpstream(db: Db, stage: Stage): Stage[] {
  const marks = getWatermarks(db);
  const own = marks.get(stage);
  return upstreamOf(stage).filter((up) => {
    const mark = marks.get(up);
    if (!mark) return true;
    return own !== undefined && mark.ran_at > own.ran_at;
  });
}

export async function runStage(db: Db, stage: Stage, runner: StageRunner): Promise<StageResult> {
  const result = await runner(db);
  db.prepare(
    `INSERT INTO stage_watermarks (stage, watermark, ran_at, summary)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (stage) DO UPDATE SET
       watermark = excluded.watermark,
       ran_at    = excluded.ran_at,
       summary   = excluded.summary`,
  ).run(stage, result.watermark, new Date().toISOString(), result.summary);
  return result;
}
