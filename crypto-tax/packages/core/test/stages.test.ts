import { describe, expect, it } from "vitest";
import { migrate, openDb } from "../src/db.js";
import { STAGES, getWatermarks, runStage, staleUpstream, upstreamOf } from "../src/stages.js";

function freshDb() {
  const db = openDb(":memory:");
  migrate(db);
  return db;
}

describe("stage framework", () => {
  it("orders the DAG per the blueprint", () => {
    expect(STAGES).toEqual([
      "ingest",
      "normalize",
      "link",
      "classify",
      "price",
      "lots",
      "reports",
    ]);
    expect(upstreamOf("link")).toEqual(["ingest", "normalize"]);
    expect(upstreamOf("ingest")).toEqual([]);
  });

  it("stamps and upserts watermarks", async () => {
    const db = freshDb();
    await runStage(db, "ingest", () => ({ watermark: "batch-1", summary: "10 records" }));
    await runStage(db, "ingest", () => ({ watermark: "batch-2", summary: "12 records" }));
    const marks = getWatermarks(db);
    expect(marks.get("ingest")?.watermark).toBe("batch-2");
    expect(marks.size).toBe(1);
  });

  it("reports never-run upstream stages as stale", () => {
    const db = freshDb();
    expect(staleUpstream(db, "classify")).toEqual(["ingest", "normalize", "link"]);
  });

  it("reports upstream stages that re-ran after a downstream stage", async () => {
    const db = freshDb();
    await runStage(db, "ingest", () => ({ watermark: "b1", summary: "" }));
    await runStage(db, "normalize", () => ({ watermark: "n1", summary: "" }));
    expect(staleUpstream(db, "normalize")).toEqual([]);

    // ingest re-runs later than normalize's last run
    const later = new Date(Date.now() + 60_000).toISOString();
    db.prepare("UPDATE stage_watermarks SET ran_at = ? WHERE stage = 'ingest'").run(later);
    expect(staleUpstream(db, "normalize")).toEqual(["ingest"]);
  });
});
