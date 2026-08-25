import { describe, expect, it } from "vitest";
import { migrate, openDb, tableCounts, tableNames } from "../src/db.js";

const EXPECTED_TABLES = [
  "accounts",
  "addresses",
  "address_registry",
  "adapter_cursors",
  "allocation_2025",
  "annotations",
  "asset_aliases",
  "assets",
  "contract_registry",
  "designations",
  "entries",
  "event_entries",
  "events",
  "filed_snapshots",
  "lot_consumptions",
  "lot_runs",
  "lots",
  "overrides",
  "policies",
  "pool_registry",
  "price_misses",
  "price_observations",
  "price_resolved",
  "raw_records",
  "recon_1099da",
  "review_queue",
  "schema_migrations",
  "stage_watermarks",
  "transfer_links",
];

describe("migrate", () => {
  it("creates every table from the blueprint schema", () => {
    const db = openDb(":memory:");
    const applied = migrate(db);
    expect(applied.map((m) => m.version)).toEqual([1]);
    expect(tableNames(db).sort()).toEqual([...EXPECTED_TABLES].sort());
  });

  it("is idempotent — re-running applies nothing and keeps data", () => {
    const db = openDb(":memory:");
    migrate(db);
    db.prepare(
      "INSERT INTO accounts (id, kind, venue, label) VALUES ('a1', 'wallet', 'self', 'main')",
    ).run();
    const secondRun = migrate(db);
    expect(secondRun).toEqual([]);
    expect(tableCounts(db)["accounts"]).toBe(1);
  });

  it("enforces foreign keys", () => {
    const db = openDb(":memory:");
    migrate(db);
    expect(() =>
      db
        .prepare(
          `INSERT INTO raw_records (id, source_account_id, adapter, adapter_version, import_batch_id, fetched_at, payload)
           VALUES ('r1', 'no-such-account', 'test', '0', 'b1', '2026-01-01T00:00:00Z', x'00')`,
        )
        .run(),
    ).toThrow(/FOREIGN KEY/);
  });

  it("rejects out-of-vocabulary enum values via CHECK constraints", () => {
    const db = openDb(":memory:");
    migrate(db);
    expect(() =>
      db
        .prepare("INSERT INTO accounts (id, kind, venue, label) VALUES ('a1', 'bogus', 'self', 'x')")
        .run(),
    ).toThrow(/CHECK/);
  });

  it("dedupes price observations on (asset, ts, method, source_ref)", () => {
    const db = openDb(":memory:");
    migrate(db);
    db.prepare(
      "INSERT INTO assets (id, chain, symbol, decimals) VALUES ('eth', 'ethereum', 'ETH', 18)",
    ).run();
    const insert = db.prepare(
      `INSERT INTO price_observations (asset_id, ts, price_usd, confidence, method, source_ref)
       VALUES ('eth', '2026-01-01T00:00:00Z', '3000', 1.0, 'execution', '0xabc')`,
    );
    insert.run();
    expect(() => insert.run()).toThrow(/UNIQUE|PRIMARY/);
  });
});
