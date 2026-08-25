// Schema migrations, applied in order by `migrate()` in db.ts.
// Derived tables are rebuildable from raw_records + the manual layer, so schema
// evolution prefers additive migrations; destructive changes require a rebuild.

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "init",
    sql: `
-- ============================================================ identity
CREATE TABLE accounts (
  id                 TEXT PRIMARY KEY,
  kind               TEXT NOT NULL CHECK (kind IN ('wallet','cex','manual')),
  venue              TEXT NOT NULL,
  chain              TEXT,
  label              TEXT NOT NULL,
  xpub_or_descriptor TEXT,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE addresses (
  chain           TEXT NOT NULL,
  address         TEXT NOT NULL,
  account_id      TEXT NOT NULL REFERENCES accounts(id),
  derivation_path TEXT,
  is_change       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (chain, address)
) STRICT;

-- Sticky labels for counterparty/self addresses; memo-chains (XRP/ATOM) key on (address, memo).
CREATE TABLE address_registry (
  chain            TEXT NOT NULL,
  address          TEXT NOT NULL,
  memo             TEXT NOT NULL DEFAULT '',
  owner_account_id TEXT REFERENCES accounts(id),
  label            TEXT NOT NULL,
  evidence         TEXT,
  first_seen       TEXT,
  PRIMARY KEY (chain, address, memo)
) STRICT;

CREATE TABLE assets (
  id               TEXT PRIMARY KEY,
  chain            TEXT NOT NULL,
  contract_or_mint TEXT,
  symbol           TEXT NOT NULL,
  decimals         INTEGER NOT NULL,
  kind             TEXT NOT NULL DEFAULT 'fungible'
                     CHECK (kind IN ('fungible','nft','lp','fiat')),
  collectible      INTEGER,
  spam             INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE UNIQUE INDEX ux_assets_chain_contract
  ON assets (chain, coalesce(contract_or_mint, symbol));

CREATE TABLE asset_aliases (
  asset_id           TEXT NOT NULL REFERENCES assets(id),
  canonical_asset_id TEXT NOT NULL REFERENCES assets(id),
  kind               TEXT NOT NULL CHECK (kind IN ('wrap','bridge','cex_symbol','price_series')),
  PRIMARY KEY (asset_id, kind)
) STRICT;

-- ============================================================ stage 0: immutable raw
-- id = sha256(content + source): content-hash dedup across re-imports.
CREATE TABLE raw_records (
  id                TEXT PRIMARY KEY,
  source_account_id TEXT NOT NULL REFERENCES accounts(id),
  adapter           TEXT NOT NULL,
  adapter_version   TEXT NOT NULL,
  import_batch_id   TEXT NOT NULL,
  fetched_at        TEXT NOT NULL,
  payload           BLOB NOT NULL,
  external_ref      TEXT
) STRICT;
CREATE INDEX ix_raw_records_external_ref ON raw_records (external_ref);
CREATE INDEX ix_raw_records_adapter      ON raw_records (adapter, import_batch_id);

-- ============================================================ stage 1: double-entry ledger
-- Signed asset deltas per account; group_ref joins the legs of one economic event.
CREATE TABLE entries (
  id            TEXT PRIMARY KEY,
  raw_record_id TEXT NOT NULL REFERENCES raw_records(id),
  account_id    TEXT NOT NULL REFERENCES accounts(id),
  ts_utc        TEXT NOT NULL,
  chain         TEXT,
  tx_hash       TEXT,
  asset_id      TEXT NOT NULL REFERENCES assets(id),
  amount_base   TEXT NOT NULL,
  entry_type    TEXT NOT NULL CHECK (entry_type IN (
                  'trade_leg','fee','gas','deposit','withdrawal','reward','airdrop',
                  'interest','internal','rent','tip','dust_leg','funding','adjustment')),
  group_ref     TEXT NOT NULL,
  address       TEXT,
  counterparty  TEXT,
  memo          TEXT,
  external_ref  TEXT,
  superseded_by TEXT
) STRICT;
CREATE INDEX ix_entries_account_ts ON entries (account_id, ts_utc);
CREATE INDEX ix_entries_tx_hash    ON entries (tx_hash);
CREATE INDEX ix_entries_group_ref  ON entries (group_ref);
CREATE INDEX ix_entries_asset      ON entries (asset_id, ts_utc);

-- ============================================================ stage 2: transfer links
CREATE TABLE transfer_links (
  id              TEXT PRIMARY KEY,
  out_entry_id    TEXT NOT NULL UNIQUE REFERENCES entries(id),
  in_entry_id     TEXT NOT NULL UNIQUE REFERENCES entries(id),
  method          TEXT NOT NULL CHECK (method IN ('txhash','address_registry','heuristic','manual')),
  score           REAL,
  fee_amount_base TEXT,
  status          TEXT NOT NULL DEFAULT 'auto' CHECK (status IN ('auto','confirmed','rejected'))
) STRICT;

-- ============================================================ stage 3: classified events
CREATE TABLE events (
  id           TEXT PRIMARY KEY,
  ts_utc       TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN (
                 'trade','transfer','income_staking','income_airdrop','income_interest',
                 'lp_add','lp_remove','bridge','wrap','nft_buy','nft_sell','perp_pnl',
                 'fee_only','spend','gift','burn','unknown')),
  subkind      TEXT,
  protocol     TEXT,
  chain        TEXT,
  tx_hash      TEXT,
  confidence   REAL NOT NULL DEFAULT 0,
  rule_id      TEXT,
  needs_review INTEGER NOT NULL DEFAULT 0,
  policy_flags TEXT NOT NULL DEFAULT '[]'
) STRICT;
CREATE INDEX ix_events_ts   ON events (ts_utc);
CREATE INDEX ix_events_kind ON events (kind);

CREATE TABLE event_entries (
  event_id TEXT NOT NULL REFERENCES events(id),
  entry_id TEXT NOT NULL REFERENCES entries(id),
  role     TEXT NOT NULL CHECK (role IN ('in','out','fee','anchor_hop')),
  PRIMARY KEY (event_id, entry_id)
) STRICT;
CREATE INDEX ix_event_entries_entry ON event_entries (entry_id);

-- ============================================================ stage 4: pricing
-- Append-only observations; price_resolved is the materialized answer per bucket;
-- price_misses is the negative cache so re-runs cost zero API calls.
CREATE TABLE price_observations (
  asset_id   TEXT NOT NULL REFERENCES assets(id),
  ts         TEXT NOT NULL,
  price_usd  TEXT NOT NULL,
  confidence REAL NOT NULL,
  method     TEXT NOT NULL CHECK (method IN (
               'execution','propagated','kline','defillama','geckoterminal',
               'birdeye','dexscreener','manual')),
  source_ref TEXT NOT NULL,
  hop_depth  INTEGER NOT NULL DEFAULT 0,
  stale      INTEGER NOT NULL DEFAULT 0,
  note       TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (asset_id, ts, method, source_ref)
) STRICT;

CREATE TABLE price_resolved (
  asset_id   TEXT NOT NULL REFERENCES assets(id),
  bucket     TEXT NOT NULL CHECK (bucket IN ('minute','hour','day')),
  bucket_ts  TEXT NOT NULL,
  price_usd  TEXT NOT NULL,
  confidence REAL NOT NULL,
  method     TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  PRIMARY KEY (asset_id, bucket, bucket_ts)
) STRICT;

CREATE TABLE price_misses (
  asset_id   TEXT NOT NULL REFERENCES assets(id),
  source     TEXT NOT NULL,
  ts_from    TEXT NOT NULL,
  ts_to      TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  PRIMARY KEY (asset_id, source, ts_from, ts_to)
) STRICT;

-- ============================================================ stage 5: lot engine
-- One run per method x scope x policy version; lots are rebuilt whole, never mutated.
CREATE TABLE lot_runs (
  id              TEXT PRIMARY KEY,
  method          TEXT NOT NULL CHECK (method IN ('fifo','lifo','hifo')),
  scope           TEXT NOT NULL CHECK (scope IN ('universal','per_wallet')),
  policy_version  TEXT NOT NULL,
  input_watermark TEXT NOT NULL,
  ran_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  is_filed_basis  INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE lots (
  id                TEXT PRIMARY KEY,
  run_id            TEXT NOT NULL REFERENCES lot_runs(id),
  asset_id          TEXT NOT NULL REFERENCES assets(id),
  wallet_account_id TEXT REFERENCES accounts(id),
  acquired_ts       TEXT NOT NULL,
  qty_base          TEXT NOT NULL,
  remaining_base    TEXT NOT NULL,
  unit_basis_usd    TEXT,
  basis_missing     INTEGER NOT NULL DEFAULT 0,
  source_event_id   TEXT REFERENCES events(id),
  source            TEXT NOT NULL CHECK (source IN ('buy','income','transfer_in','opening','allocation'))
) STRICT;
CREATE INDEX ix_lots_run_asset ON lots (run_id, asset_id);

CREATE TABLE lot_consumptions (
  id                TEXT PRIMARY KEY,
  run_id            TEXT NOT NULL REFERENCES lot_runs(id),
  lot_id            TEXT NOT NULL REFERENCES lots(id),
  disposal_event_id TEXT NOT NULL REFERENCES events(id),
  qty_base          TEXT NOT NULL,
  proceeds_usd      TEXT,
  basis_usd         TEXT,
  st_lt             TEXT NOT NULL CHECK (st_lt IN ('short','long')),
  form_8949_box     TEXT,
  adjustment_code   TEXT
) STRICT;
CREATE INDEX ix_lot_consumptions_run ON lot_consumptions (run_id, disposal_event_id);

-- Immutable, timestamped method designations: the contemporaneity evidence
-- Spec ID / HIFO requires. Never updated, only appended.
CREATE TABLE designations (
  id                TEXT PRIMARY KEY,
  wallet_account_id TEXT REFERENCES accounts(id),
  method            TEXT NOT NULL CHECK (method IN ('fifo','lifo','hifo','specific_id')),
  effective_from    TEXT NOT NULL,
  recorded_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

-- ============================================================ manual layer (survives re-runs)
CREATE TABLE overrides (
  id           TEXT PRIMARY KEY,
  target_table TEXT NOT NULL,
  target_id    TEXT NOT NULL,
  field        TEXT NOT NULL,
  value        TEXT NOT NULL,
  reason       TEXT NOT NULL,
  author       TEXT NOT NULL DEFAULT 'user',
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX ix_overrides_target ON overrides (target_table, target_id);

CREATE TABLE annotations (
  id           TEXT PRIMARY KEY,
  target_table TEXT NOT NULL,
  target_id    TEXT NOT NULL,
  note         TEXT NOT NULL,
  tag          TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

-- Flag-first: anything unresolved is a queue item with a $ materiality estimate,
-- never a silent default. basis_missing / unpriced feed the manual pricing workbench.
CREATE TABLE review_queue (
  id              TEXT PRIMARY KEY,
  kind            TEXT NOT NULL CHECK (kind IN (
                    'unmatched_transfer','unknown_event','unpriced','basis_missing',
                    'depeg','ordinals','recon_mismatch','spam_candidate','missing_wallet')),
  target_table    TEXT NOT NULL,
  target_id       TEXT NOT NULL,
  materiality_usd TEXT,
  detail          TEXT,
  opened_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at     TEXT,
  resolution      TEXT
) STRICT;
CREATE INDEX ix_review_queue_open ON review_queue (kind) WHERE resolved_at IS NULL;

-- ============================================================ reconciliation
-- As-filed state per year; locked years are never rewritten by re-runs.
CREATE TABLE filed_snapshots (
  tax_year              INTEGER PRIMARY KEY,
  method_used           TEXT,
  scope_used            TEXT,
  schedule_d_totals     TEXT,
  closing_lots          TEXT,
  loss_carryforward_usd TEXT,
  filed_8949_ref        TEXT,
  snapshot_hash         TEXT,
  locked                INTEGER NOT NULL DEFAULT 0
) STRICT;

-- Rev. Proc. 2024-28 bridge: one-time, irrevocable allocation of pre-2025
-- universal lots to wallets, snapshotted at 2025-01-01T00:00:00Z.
CREATE TABLE allocation_2025 (
  id                    TEXT PRIMARY KEY,
  style                 TEXT NOT NULL CHECK (style IN ('specific','global')),
  rule_text             TEXT NOT NULL,
  snapshot_ts           TEXT NOT NULL DEFAULT '2025-01-01T00:00:00Z',
  per_wallet_allocation TEXT NOT NULL,
  report_hash           TEXT,
  executed_at           TEXT,
  irrevocable           INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE recon_1099da (
  id                  TEXT PRIMARY KEY,
  tax_year            INTEGER NOT NULL,
  broker              TEXT NOT NULL,
  row                 TEXT NOT NULL,
  matched_disposal_id TEXT REFERENCES lot_consumptions(id),
  status              TEXT NOT NULL CHECK (status IN (
                        'agree','proceeds_mismatch','basis_mismatch','form_only','ledger_only'))
) STRICT;

-- Versioned gray-area positions (wrap/bridge/LP/lending/rebase/fee policies).
CREATE TABLE policies (
  version    TEXT PRIMARY KEY,
  tax_year   INTEGER,
  config     TEXT NOT NULL,
  memo_text  TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

-- ============================================================ decode support
CREATE TABLE contract_registry (
  chain        TEXT NOT NULL,
  address      TEXT NOT NULL,
  abi          TEXT,
  protocol_tag TEXT,
  proxy_impl   TEXT,
  source       TEXT,
  PRIMARY KEY (chain, address)
) STRICT;

CREATE TABLE pool_registry (
  chain           TEXT NOT NULL,
  pool_or_pair_id TEXT NOT NULL,
  dex             TEXT NOT NULL,
  token0_asset_id TEXT NOT NULL REFERENCES assets(id),
  token1_asset_id TEXT NOT NULL REFERENCES assets(id),
  fee_tier        TEXT,
  PRIMARY KEY (chain, pool_or_pair_id)
) STRICT;

-- ============================================================ pipeline bookkeeping
CREATE TABLE stage_watermarks (
  stage     TEXT PRIMARY KEY,
  watermark TEXT NOT NULL,
  ran_at    TEXT NOT NULL,
  summary   TEXT
) STRICT;

CREATE TABLE adapter_cursors (
  adapter    TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  cursor     TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (adapter, account_id)
) STRICT;
`,
  },
];
