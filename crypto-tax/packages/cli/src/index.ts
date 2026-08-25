#!/usr/bin/env tsx
import { Command } from "commander";
import { resolve } from "node:path";
import {
  migrate,
  openDb,
  runStage,
  staleUpstream,
  tableCounts,
  getWatermarks,
  isStage,
  STAGES,
  type Db,
  type Stage,
  type StageRunner,
} from "@crypto-tax/core";

const DEFAULT_DB = "crypto-tax/data/crypto-tax.db";

function resolveDbPath(opts: { db?: string }): string {
  return resolve(process.env["CRYPTO_TAX_DB"] ?? opts.db ?? DEFAULT_DB);
}

function openMigrated(opts: { db?: string }): Db {
  const path = resolveDbPath(opts);
  const db = openDb(path);
  const applied = migrate(db);
  for (const m of applied) console.log(`applied migration ${m.version} (${m.name})`);
  return db;
}

// Stage runners land here as each pipeline stage is implemented; a stage without
// a real runner reports itself as pending (and stamps no watermark) instead of
// silently succeeding.
const RUNNERS: Partial<Record<Stage, StageRunner>> = {};

const program = new Command();
program
  .name("tax")
  .description("Personal crypto tax & transaction-tracing engine (local-first)")
  .option("--db <path>", `SQLite database path (default: ${DEFAULT_DB}, env CRYPTO_TAX_DB wins)`);

program
  .command("init")
  .description("Create the local database and apply schema migrations")
  .action(() => {
    const opts = program.opts<{ db?: string }>();
    const db = openMigrated(opts);
    console.log(`database ready at ${resolveDbPath(opts)}`);
    db.close();
  });

program
  .command("migrate")
  .description("Apply any pending schema migrations")
  .action(() => {
    const opts = program.opts<{ db?: string }>();
    const db = openMigrated(opts);
    console.log("schema up to date");
    db.close();
  });

program
  .command("status")
  .description("Show table counts, stage watermarks, and open review-queue items")
  .action(() => {
    const opts = program.opts<{ db?: string }>();
    const db = openMigrated(opts);

    console.log(`\ndatabase: ${resolveDbPath(opts)}\n`);

    console.log("stages:");
    const marks = getWatermarks(db);
    for (const stage of STAGES) {
      const mark = marks.get(stage);
      const stale = staleUpstream(db, stage);
      const staleNote = mark && stale.length > 0 ? `  [stale upstream: ${stale.join(", ")}]` : "";
      console.log(
        mark
          ? `  ${stage.padEnd(10)} ran ${mark.ran_at}  ${mark.summary ?? ""}${staleNote}`
          : `  ${stage.padEnd(10)} never run`,
      );
    }

    console.log("\ntables (non-empty):");
    const counts = tableCounts(db);
    const nonEmpty = Object.entries(counts).filter(([, n]) => n > 0);
    if (nonEmpty.length === 0) console.log("  (all empty — no data ingested yet)");
    for (const [table, n] of nonEmpty) console.log(`  ${table.padEnd(20)} ${n}`);

    const openReview = db
      .prepare(
        "SELECT kind, count(*) AS n FROM review_queue WHERE resolved_at IS NULL GROUP BY kind",
      )
      .all() as { kind: string; n: number }[];
    console.log("\nreview queue (open):");
    if (openReview.length === 0) console.log("  empty");
    for (const row of openReview) console.log(`  ${row.kind.padEnd(20)} ${row.n}`);

    db.close();
  });

program
  .command("run")
  .description(`Run one pipeline stage or 'all' (stages: ${STAGES.join(", ")})`)
  .argument("<stage>", "stage name or 'all'")
  .action(async (stageArg: string) => {
    const opts = program.opts<{ db?: string }>();
    if (stageArg !== "all" && !isStage(stageArg)) {
      console.error(`unknown stage '${stageArg}' — expected one of: all, ${STAGES.join(", ")}`);
      process.exitCode = 1;
      return;
    }
    const db = openMigrated(opts);
    const stages: Stage[] = stageArg === "all" ? [...STAGES] : [stageArg];
    for (const stage of stages) {
      const runner = RUNNERS[stage];
      if (!runner) {
        console.log(`${stage}: pending — no runner implemented yet (see crypto-tax/docs/plan.md)`);
        continue;
      }
      const stale = staleUpstream(db, stage);
      if (stageArg !== "all" && stale.length > 0) {
        console.warn(`warning: upstream stale for '${stage}': ${stale.join(", ")}`);
      }
      const result = await runStage(db, stage, runner);
      console.log(`${stage}: ${result.summary}`);
    }
    db.close();
  });

await program.parseAsync(process.argv);
