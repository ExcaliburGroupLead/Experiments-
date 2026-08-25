# Crypto Tax Engine — Implementation Blueprint

**Location:** `crypto-tax/` (new self-contained top-level dir in the pnpm/turbo monorepo). Internal packages: `crypto-tax/packages/{core,ingest,classify,price,lots,reports,dashboard}` + `crypto-tax/py/` for Python sidecar adapters + `crypto-tax/data/` (gitignored: DB, raw archives, kline parquet, immutable CSV exports).

---

## 1. Tech stack (decided)

**Pipeline core + dashboard: TypeScript. Ingestion sidecars: Python subprocesses.** The monorepo's center of gravity is pnpm/turbo/TS; the best decode substrate for EVM (viem/abitype/whatsabi) and the best Solana classifier (`solana-dex-parser`) are TS; the lot engine and pricing graph are pure algorithmic code where TS is fine. The two irreplaceable reuse targets (`staketaxcsv` MIT for Cosmos, `bittytax_conv` AGPL for CEX/wallet CSVs, `embit` for BTC descriptor scanning) are Python — they run as subprocess pipeline stages emitting NDJSON/CSV into the same DB, invoked by the TS orchestrator. No shared in-process state, so the language split costs nothing.

**Database: SQLite as the single system of record; DuckDB attached read-only for bulk analytics.** SQLite (`better-sqlite3`, WAL mode) is transactional, trivially backed up, and 200k transactions / ~1M ledger entries is small for it; every table below lives there. DuckDB reads two things: the Binance Vision 1m-kline Parquet partitions (~34M rows — wrong shape for SQLite) and optional Parquet dumps of raw HyperSync pulls for ad-hoc analysis. Rule: **anything the lot engine or dashboard reads is SQLite; anything bulk/columnar is Parquet-via-DuckDB.** No dual-write, no sync problem.

**Dashboard: Hono (Node) API server reading the SQLite file + Vite/React SPA** (TanStack Query + TanStack Table + Virtual for 200k-row grids). One process, `pnpm --filter dashboard dev`, opens `localhost:port`. No Next.js — there is no SSR/SEO need, and a plain SPA keeps the server a thin read/write layer over the DB.

**Numbers:** all on-chain amounts stored as integer base units in `TEXT`/`BLOB` (bigint strings) + `decimals`; USD as fixed-point strings; never floats in the ledger. Compute with `BigInt` + a decimal lib (`decimal.js`) in the lot engine.

---

## 2. Database schema (core tables)

Everything derived is rebuildable from `raw_records` + manual tables. Deterministic IDs throughout (hash of natural key) so re-runs upsert identically.

```sql
-- ===== identity =====
accounts(id PK, kind /*wallet|cex|manual*/, venue /*coinbase|kraken|self*/,
         chain NULL, label, xpub_or_descriptor NULL, created_at);
addresses(address, chain, account_id FK, derivation_path NULL,
          is_change BOOL, PRIMARY KEY(chain,address));
address_registry(address, chain, memo NULL, owner_account_id NULL,
                 label /*cex_deposit|bot_fee|jito_tip|burn|bridge|router*/,
                 evidence, first_seen);
assets(id PK, chain, contract_or_mint NULL, symbol, decimals, kind /*fungible|nft|lp*/,
       collectible_flag NULL, spam BOOL DEFAULT 0, UNIQUE(chain,contract_or_mint));
asset_alias(asset_id, canonical_asset_id, kind /*wrap|bridge|cex_symbol|price_series*/);

-- ===== stage 0: immutable raw =====
raw_records(id PK /*sha256 of content+source*/, source_account_id, adapter, adapter_version,
            import_batch_id, fetched_at, payload BLOB /*zstd json/csv row*/,
            external_ref /*tx hash|trade_id|sig*/);

-- ===== stage 1: normalized double-entry ledger =====
entries(id PK /*deterministic*/, raw_record_id FK, account_id, ts_utc, chain NULL,
        tx_hash NULL, asset_id, amount_base TEXT /*signed*/,
        entry_type /*trade_leg|fee|gas|deposit|withdrawal|reward|airdrop|internal|rent|tip|adjustment*/,
        group_ref /*joins legs of one economic event*/, address NULL, counterparty NULL,
        external_ref, superseded_by NULL);

-- ===== stage 2: transfer linking =====
transfer_links(id PK, out_entry_id FK UNIQUE, in_entry_id FK UNIQUE,
               method /*txhash|address_registry|heuristic|manual*/,
               score REAL, fee_amount_base TEXT, status /*auto|confirmed|rejected*/);

-- ===== stage 3: classified events =====
events(id PK, ts_utc, kind /*trade|transfer|income_staking|income_airdrop|lp_add|lp_remove|
       bridge|wrap|nft_buy|nft_sell|perp_pnl|fee_only|spend|gift|burn|unknown*/,
       subkind, protocol NULL, chain NULL, tx_hash NULL,
       confidence REAL, rule_id NULL, needs_review BOOL,
       policy_flags JSON /*which USER-CHOICE policies apply*/);
event_entries(event_id, entry_id, role /*in|out|fee|anchor_hop*/);

-- ===== stage 4: pricing (append-only observations + resolved cache) =====
price_observation(asset_id, ts, price_usd, confidence, method
                  /*execution|propagated|kline|defillama|geckoterminal|birdeye|manual*/,
                  source_ref /*tx_hash|pool|url*/, hop_depth, stale BOOL, created_at,
                  PRIMARY KEY(asset_id,ts,method,source_ref));
price_resolved(asset_id, bucket_ts, bucket /*minute|hour|day*/,
               price_usd, confidence, method, source_ref, PRIMARY KEY(asset_id,bucket_ts,bucket));
price_miss(asset_id, source, ts_from, ts_to, checked_at);      -- negative cache
-- kline_1m lives in Parquet, queried via DuckDB

-- ===== stage 5: lot engine (per run = method × scope × policy version) =====
lot_runs(id PK, method /*fifo|lifo|hifo*/, scope /*universal|per_wallet*/,
         policy_version FK, input_watermark /*max event id/ts consumed*/, ran_at,
         is_filed_basis BOOL /*the run that matches what was/will be filed*/);
lots(id PK, run_id FK, asset_id, wallet_account_id NULL /*null in universal scope*/,
     acquired_ts, qty_base TEXT, remaining_base TEXT, unit_basis_usd TEXT,
     source_event_id FK, source /*buy|income|transfer_in|opening|allocation*/);
lot_consumptions(id PK, run_id FK, lot_id FK, disposal_event_id FK,
                 qty_base TEXT, proceeds_usd TEXT, basis_usd TEXT,
                 st_lt /*short|long*/, form_8949_box, adjustment_code NULL);
designations(id PK, wallet_account_id, method, effective_from, recorded_at /*immutable —
             contemporaneity evidence per Notice 2025-7/2026-20*/);

-- ===== manual layer (survives all re-runs; applied at stage boundaries) =====
overrides(id PK, target_table, target_id, field, value JSON, reason, created_at, author);
annotations(id PK, target_table, target_id, note, tag, created_at);
review_queue(id PK, kind /*unmatched_transfer|unknown_event|unpriced|depeg|ordinals|
             recon_mismatch/*, target_id, opened_at, resolved_at NULL, resolution NULL);

-- ===== reconciliation =====
filed_snapshots(tax_year PK, filed_8949 JSON/CSV blob ref, schedule_d_totals JSON,
                closing_lots JSON, method_used, loss_carryforward_usd,
                snapshot_hash, locked BOOL);
allocation_2025(id PK, style /*specific|global*/, rule_text, snapshot_ts /*2025-01-01T00:00Z*/,
                per_wallet_allocation JSON, report_hash, executed_at, irrevocable BOOL);
recon_1099da(id PK, tax_year, broker, row JSON, matched_disposal_id NULL,
             status /*agree|proceeds_mismatch|basis_mismatch|form_only|ledger_only*/);
policies(version PK, tax_year, config JSON /*{wrap:B, bridge:{...}, lp:A, lending:B,
         rebase:ii, failed_gas:a, self_transfer_fee:disposal, ...}*/, memo_text);

-- ===== decode support =====
contract_registry(chain, address, abi JSON NULL, protocol_tag, proxy_impl NULL, source);
pool_registry(chain, pool_or_pair_id, dex, token0_asset_id, token1_asset_id, fee_tier NULL);
```

---

## 3. Pipeline DAG

Orchestrated by a TS CLI (`pnpm tax run <stage>` / `run all`), each stage a pure function of upstream tables + manual tables, writing only its own tables. **Idempotency rule: deterministic IDs + full rebuild of a stage's derived tables from upstream on re-run; `raw_records`, `price_observation`, `overrides/annotations`, `designations`, `filed_snapshots`, `allocation_2025` are append-only/immutable and never touched by re-runs.** Each stage stamps a watermark; downstream stages detect stale upstream and warn.

**S0 — Ingest (per-source adapters → `raw_records`).**
- EVM: discovery via Etherscan V2 free (ETH/Arbitrum/Polygon), Blockscout (Base/OP), Routescan (BSC/Avax) — `txlist`/`txlistinternal`/`tokentx`/`tokennfttx`/`token1155tx`; hydration via Envio HyperSync (logs, receipts incl. OP-stack `l1Fee`, wallet-topic Transfer scans — this also catches CoW/intent fills with no user tx) with Alchemy free as backstop.
- Solana: Helius free — ATA closure loop (`getTokenAccountsByOwner` both token programs → `getSignaturesForAddress` per address → harvest owner-tagged token accounts from pre/post balances → fixed point), then raw `getTransaction` (jsonParsed, v0) for every signature; keep failed txs. Optional one $49 Helius Developer month for `getTransactionsForAddress tokenAccounts:all` if the loop leaves gaps.
- Bitcoin: Python sidecar (`embit` for descriptors/xpubs incl. SLIP-132, all 4 purposes, external+change, gap 20 configurable) → Esplora client (blockstream.info primary ~50rps, mempool.space secondary) with immutable txid cache.
- CEX: Coinbase App API v2 + Advanced Trade fills API (CDP view-only key) + one-time Coinbase Pro statements; Kraken full-history Ledgers+Trades CSV; Binance.US/Gemini/KuCoin/Bybit/OKX per the per-exchange strategy (CSV backfill, ccxt incremental). CSVs pre-processed through `bittytax_conv` where its parser exists.
- Cosmos: `staketaxcsv` subprocess per chain. Long-tail: XRP native `account_tx`; everything else via the universal fallback CSV.
- Idempotency: content-hash PK dedups everything; incremental sync uses per-adapter cursors. **Do the rotting exports (Bybit 2-yr wall, KuCoin) immediately and archive in `data/exports/`.**

**S1 — Normalize (`raw_records` → `entries` + `assets`).** Adapter-specific pure decoders: EVM receipts → per-wallet asset-delta entries (Transfer logs, native value, internal transfers, WETH wrap/unwrap, gas from receipt incl. `l1Fee`); Solana pre/post balances → entries (SOL corrected for `meta.fee`, rent, Jito tips; SOL↔wSOL collapsed); BTC txs → entries with deterministic change detection from the owned-scriptpubkey set; CEX rows → double-entry legs with asset-alias and timezone normalization at the boundary. Manual hook: asset merge/spam-flag overrides.

**S2 — Transfer-link (`entries` → `transfer_links`).** Three tiers in order: (1) tx-hash join (Coinbase `network.hash`, Gemini `Tx Hash`, Binance `txId`, on-chain both sides), amount-qualified for batched CEX withdrawals; (2) address-registry join (every CEX deposit address ever issued + all owned addresses; sticky labels); (3) scored **global one-to-one assignment** (asset-aware time windows, fee-bounded amount deltas, tiny negative epsilon for CSV rounding) — never greedy. Residue → `review_queue(unmatched_transfer)` with top-3 candidates. Re-run: rebuild auto links; `manual`/`confirmed`/`rejected` rows are pinned.

**S3 — Classify (`entries`+links → `events`).** See §5. Manual hook: review queue reclassification writes `overrides`, applied on every rebuild.

**S4 — Price (`events` → `price_observation`/`price_resolved`).** See §4. Manual hook: `unpriced`/low-confidence queue; `manual` observations win.

**S5 — Lot engine (`events`+prices+policies → `lot_runs`/`lots`/`lot_consumptions`).** Pure function `(chronological event log, method, scope, policy_version, opening_lots) → ledger`. Runs 3 methods × 2 scopes over the identical log. Bi-modal timeline: universal scope for TY≤2024, `allocation_2025` executes the Rev. Proc. 2024-28 bridge (snapshot at 2025-01-01T00:00Z, global-allocation rule executor, irrevocable signed report), per-wallet scope thereafter. Opening lots come from `filed_snapshots` (as-filed carry), not recomputation. Fees: acquisition fees capitalize, disposal fees reduce proceeds, crypto-paid fees are micro-disposals (policy toggle for sub-$X suppression, labeled non-strict). Every run is fully rebuilt — lots are never incrementally mutated. Validation: golden tests vendored from RP2 (`input/golden/us/*`) for universal FIFO/LIFO/HIFO parity.

**S6 — Reports.** Form 8949 per part/box (2025+ 1099-DA bucket categories, adjustment codes), Schedule D + 28% collectibles worksheet + carryforward, ordinary-income schedule by category, lot-level audit trail (disposal → lots → acquisition tx hashes → price `source_ref`), 8949-attachment CSV/PDF ("attach statement, summarize per box" — mandatory at 200k rows), positions memo (render of `policies`), estimated-tax quarterly targets, "realize dead lots" report. Column mapping copied from RP2's `tax_report_us.py`.

---

## 4. Pricing engine

**Execution-first, oracle-last.** Per trade event:

1. **Net wallet deltas are authoritative amounts** (already computed in S1 — this makes aggregator splits, MEV, fee-on-transfer, V4 flash accounting, and unverified TG-bot routers all correct by construction). One asset out + one in ⇒ implied price = ratio.
2. **Anchor hierarchy:** A0 stables (=1.000 with ±0.5% depeg guard against a local USDT/USDC daily series from Coinbase); A1 majors (ETH/BTC/SOL/BNB/AVAX/POL) priced from the **local Binance Vision 1m kline Parquet** (bulk-download ~10 symbols × 84 months on day one; zero rate limits forever); A2 any asset with a prior observation within staleness window.
3. **Internal-hop harvesting:** decode all Swap/Transfer logs in the tx (topic0 registry from the evm-ingestion notes + `pool_registry`), emit every hop as an observation — most meme→meme trades contain a hidden WETH/SOL/USDC leg, so anchor coverage is far higher than net-delta-only.
4. **Propagation:** per-day time-stamped ratio graph over observations; forward pass then backward pass; `confidence = source_conf × 0.95^hops × exp(-Δt/τ)`, τ = 45 min memecoins / 24 h liquid; max-confidence path wins, all candidates kept for audit.
5. **Fallback ladder** (only for income-event FMV, unmatched deposits, opening lots, and unpriced residue — dedupe to (asset, hour) buckets first; expect 10–40k lookups total, one overnight run): L2 DefiLlama `/batchHistorical` (free, `confidence ≥ 0.5` gate) → L3 GeckoTerminal pool OHLCV minute candles (30/min, the memecoin workhorse; DexScreener for pool discovery only) → L4 Birdeye free CU for Solana stragglers → L6 stale propagation flagged → L7 `unpriced` review queue with FMV(received)=FMV(given) once either side resolves.
6. **Cache discipline:** every fetch and derivation lands in append-only `price_observation`; `price_resolved` is the materialized answer per (asset, bucket) trying minute→hour→day before any network call; `price_miss` prevents re-asking. Re-running the price stage costs zero API calls.
7. **Escape hatch:** one month of CoinGecko Analyst ($129) only if long-tail gaps prove painful during backfill; never DefiLlama Pro.

Every 8949 line traces to a `source_ref` — "priced from your own tx 0xabc… against USDC" is the product's credibility claim, surfaced in the dashboard and audit export.

---

## 5. Classification engine

**Data-driven rule registry, not code-per-protocol.** Two layers:

1. **Structural layer (universal, code):** wallet-centric net-flow shape → candidate kind. 1-out/1-in = trade; 1-out matched link = transfer; in-only from third party = income/gift candidate; N-out/1-LP-token-in = lp_add; burn-address out = burn/disposal; gas-only = fee_only/approval; failed tx = fee tracking. This layer alone classifies the majority and never breaks on new protocols.
2. **Registry layer (config, per protocol):** rules keyed on `(chain, contract/program-id, method selector or log topic0 topology)` → `{kind, subkind, protocol, confidence, policy_flag}`. Seed corpus: topic0 table from the EVM notes (Uniswap V2/V3/V4, Curve, Balancer, CoW `Trade`, Solidly, WETH, Seaport); Solana program-ID table (pump.fun, PumpSwap, Jupiter v6, Raydium ×3, Orca, Meteora) via vendored `solana-dex-parser`; TG-bot router/fee-wallet and Jito-tip address lists; bridge contracts. **Port semantics from rotki's `rotkehlchen/chain/evm/decoding/*` and defitaxes' heuristics as registry rows, not code.** ABI resolution: vendored `ethereum-lists/4bytes` + `otterscan/topic0` offline; Sourcify + Etherscan `getabi` online; `whatsabi` for proxies/unverified routers; `heimdall-rs` as forensic escape hatch.

**Confidence + review:** every event gets `confidence` (registry hit on known protocol ≈ 0.95+; structural-only ≈ 0.7; ambiguous shapes < 0.6). Below threshold, or any `unknown`, unmatched residue, Ordinals-flagged BTC dust, or policy-sensitive first-seen protocol → `review_queue`. Reclassifications write `overrides` (declarative: "event X is kind Y"), reapplied on every rebuild; a resolved pattern can be promoted to a registry rule so the fix generalizes. Health metric on the dashboard: % events auto-classified ≥0.9 confidence, unmatched-transfer count.

---

## 6. Dashboard (7 screens)

1. **Health / pipeline overview** — per-account ingestion status, stage watermarks, invariant checks (explorer-vs-HyperSync count diffs, internal-transfer coverage), review-queue counts by kind. The "is my data complete?" screen.
2. **Review queue** — unified inbox (unmatched transfers with top-3 scored candidates, unknown events, unpriced assets, spam candidates, 1099-DA mismatches); keyboard-driven accept/reclassify/annotate; bulk actions by pattern ("all txs touching contract X").
3. **Transaction tracer** — the flagship: pick any tx → raw legs, decoded hops, net deltas, classification rule fired, execution-price derivation graph (which anchor, which path, confidence), links to explorer. This is where "why did you price it this way" is answered.
4. **Lot explorer** — per asset × wallet: open lots, consumption history, drill from any 8949 line → consumed lots → acquisition events → price source. Includes the "realize dead lots" view.
5. **Method comparison** — FIFO/LIFO/HIFO × universal/per-wallet grid per tax year: realized gain, ST/LT split, deltas; policy-toggle what-ifs (wrap/LP/bridge positions) showing tax impact; wash-sale simulator behind a flag. Marks which run `is_filed_basis`.
6. **Reconciliation** — prior returns: as-filed vs recomputed diff per year (units, proceeds, basis, ending inventory) with divergence classification and amend-vs-carry decision recorder; 1099-DA matcher with exceptions; Rev. Proc. 2024-28 allocation wizard + signed report (deadline Oct 15, 2026 — front and center).
7. **Reports** — generate/download 8949 CSV+PDF attachment, Schedule D, income schedule, audit trail, positions memo, quarterly estimated-tax targets; per-year "filed snapshot" lock button.

---

## 7. Reuse decisions

| Component | Decision |
|---|---|
| `staketaxcsv` (MIT) | **Import** as pip dependency — all Cosmos ingestion; reference-only for Solana |
| `bittytax_conv` (AGPL) | **Run as subprocess** for CEX/wallet CSVs + Koinly/CoinTracker migration imports (personal use, no AGPL issue) |
| `solana-dex-parser` (TS) | **Vendor/fork** — Solana classification layer + bot-fee/Jito address lists; audit before trust |
| viem + abitype + whatsabi | **Import** — EVM decode substrate |
| `ethereum-lists/4bytes`, `otterscan/topic0` | **Vendor** flat files for offline signature lookup |
| `embit` (Python) | **Import** — BTC descriptor/xpub derivation sidecar |
| ccxt (MIT) | **Import** — CEX incremental API sync only; hand-written CSV parsers kept |
| RP2 (Apache-2.0) | **Vendor concepts + golden test fixtures**; port `tax_report_us.py` 8949 mapping. Do not run as engine |
| rotki, defitaxes | **Mine, never import** — port decoder semantics into the rule registry; optionally run rotki as cross-check oracle |
| `@3loop/transaction-decoder` | **Skip** — net-flow + registry approach covers it; revisit if calldata-level decode is ever needed |
| loop-decoder alternatives, DaLI, perfi, BittyTax engine | Skip (read-only references) |
| Dune free tier, TrueBlocks chifra | **Validation only** — `dex.trades` diffs; mainnet completeness audit |

**Build in-house (the moat):** canonical schema, EVM net-flow normalizer, transfer matcher, rule-registry classifier, execution pricer + propagation graph, multi-method/per-wallet lot engine, 2024-28 allocation, reconciliation, dashboard.

---

## 8. Milestone plan

**Phase 0 — Foundations + data rescue (1–2 wks).** Scaffold packages, SQLite schema + migrations, deterministic-ID/idempotency framework, CLI orchestrator. **Immediately archive rotting exports** (Bybit, KuCoin, Coinbase Pro, Kraken full ledgers). Bulk-load Binance Vision klines to Parquet. *Done when:* schema migrates cleanly, all export files archived immutably, klines queryable via DuckDB.

**Phase 1 — MVP: killer feature proven (Ethereum mainnet + Coinbase, end-to-end).** Etherscan+HyperSync ingest for mainnet wallets; Coinbase App+Advanced Trade+Pro adapters; normalize → net-flow classify (structural layer + V2/V3 registry) → transfer-link tiers 1–2 → execution pricer with A0/A1 anchors + propagation → universal FIFO → minimal dashboard (tracer + review queue + a gains table). *Done when:* for one busy mainnet wallet + Coinbase, ≥90% of swaps priced `execution|propagated` with zero API calls, spot-checks match Etherscan reality, universal FIFO matches RP2 golden fixtures, and at least 3 trades a commercial tool mispriced are demonstrably correct here.

**Phase 2 — Multi-chain EVM + Solana (the volume).** Base/Arbitrum/OP/Polygon/BSC/Avax adapters (Blockscout/Routescan, `l1Fee` handling); Solana ATA-closure ingest + pre/post-balance pricer + vendored classifier; DefiLlama/GeckoTerminal fallback ladder + negative cache; registry expansion (aggregators, CoW log-scan, TG bots, pump.fun); spam-token handling. *Done when:* all wallets ingested, per-chain count invariants pass, unpriced trades <1%, review queue is triaged to zero unknowns >0.6 confidence weekly.

**Phase 3 — Full lot engine + compliance core.** LIFO/HIFO, per-wallet scope, designations table, fee micro-disposals, policy object + both-way computation for gray areas; **Rev. Proc. 2024-28 allocation wizard** (hard external deadline **Oct 15, 2026** if on extension — pull forward if needed); prior-return importer + as-filed opening lots + divergence engine. *Done when:* 3×2 method matrix runs over full history and reconciles (Σ allocated units/basis = filed ending inventory per year), allocation report generated and signed.

**Phase 4 — Reports + reconciliation.** Full 8949/Schedule D/income outputs with 2025 bucket categories and adjustment codes; 1099-DA matcher; filed-snapshot locking; estimated-tax module; positions memo. *Done when:* a complete TY2025 filing package generates and the 1099-DA proceeds total ties out or every exception is explained.

**Phase 5 — Long tail + hardening.** BTC first-class (embit sidecar, Ordinals tag-and-review via Best in Slot), Cosmos via staketaxcsv, XRP, universal fallback CSV; remaining CEX adapters; Dune/rotki cross-validation harness; dashboard polish (method comparison, recon screens). *Done when:* every account the user owns is ingested by some path, and an independent cross-check (Dune dex.trades diff on a sample) shows <0.5% disagreement.

---

## 9. Risks & mitigations

- **Rate limits at 200k scale.** Mitigated structurally: discovery is only ~10k calls; hydration goes through HyperSync (no meaningful limit) and local klines; external price lookups deduped to (asset,hour) with permanent + negative caching → one overnight run. Residual risk: Envio free-credit ceiling and Etherscan's 1k-record cap — mitigations: Alchemy 30M CU backstop, block-window pagination already designed in, and the two paid escape hatches are known and tiny ($49 Helius month, $129 CoinGecko month).
- **Memecoin pricing dead-ends.** Internal-hop harvesting + backward propagation should leave <<1% unpriced; residue gets FMV(received)=FMV(given) + review flag rather than silent zeros. GeckoTerminal covers graduated pools; genuinely unindexed tokens are marked and the audit trail says so honestly — that is still better than any oracle snapshot.
- **Per-wallet basis transition (2025).** The single scariest correctness item. Mitigations: transfer matcher treated as the core engine with an unmatched-count health metric on screen 1; allocation is a one-time, irrevocable, signed artifact hard-checked against filed returns; designations are timestamped events (Notice 2025-7/2026-20 compliance) with a 2027 broker-communication cliff warning built in.
- **Prior-return mismatches.** Opening state comes from filed returns, never recomputation; the divergence engine makes amend-vs-carry an explicit logged per-year decision; filed snapshots are locked so re-runs can never silently rewrite a filed year; as-filed basis is force-carried to prevent double-deduction.
- **Provider decay** (Dune Sim dead, Hiro deprecated, Etherscan paywall creep, Helius Enhanced stale). Mitigation is the architecture itself: raw-first immutable storage means re-parsing is free and re-fetching is never required; every external dependency has a named fallback in §3/§4; adapters are isolated so swapping a provider touches one file.
- **Scope creep / stall.** Phase 1 is deliberately the smallest slice that proves the killer feature; everything after it compounds on a working end-to-end spine rather than building layers in isolation.