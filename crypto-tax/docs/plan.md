# Personal Crypto Tax & Transaction-Tracing Engine

## Context

The user is an avid crypto investor/trader with **200k+ transactions** across self-custody
wallets and centralized exchanges. Commercial tax software has repeatedly failed at the thing
that matters most: **identifying the correct price of trades**, even though for DEX swaps the
true price is embedded in the transaction itself. They want a personal app: feed it wallet
addresses, Coinbase/CEX history, and prior tax returns → get a fully traced transaction
history with accurate cost basis, lot-level audit trail, and Form 8949-ready outputs.

**Decisions locked with the user:** all chains (EVM + L2s, Solana, Bitcoin, long tail); all
activity types (DEX/memecoins/bots, staking/lending, LPs/bridges, NFTs/perps); compute
FIFO/LIFO/HIFO **side-by-side** with per-year deltas, in both universal and wallet-by-wallet
scope; **local-first** pipeline + local web dashboard; reconcile against prior filed returns.

**Three explicit user requirements (added in review):**
1. **Follow the old return's pattern.** Import the prior tax return and continue its method/
   treatment as the default going forward — including *inferring* which method the prior
   software used when it isn't stated (see "As-filed continuity" below).
2. **Live method toggle.** A dashboard-wide switch between FIFO/LIFO/HIFO (× universal/
   per-wallet) that instantly re-renders every view — not just a static comparison report.
3. **Missing cost basis is flagged, never silent.** Any transaction/lot whose basis or price
   can't be established is flagged as a first-class state, surfaced prominently, and
   resolvable through a manual pricing workbench (the user has successfully hand-derived
   prices before; the app must make that workflow fast and auditable). No silent zeros ever.

**The killer feature:** price every trade from its **actual execution** — a swap's two legs
are known amounts, so the tx prices both assets against each other; anchor to USD via
stablecoin/major legs and propagate through a ratio graph. External price APIs are fallback
only. Every 8949 line traces to a source: *"priced from your own tx 0xabc… against USDC."*

This plan is backed by a 7-domain research pass (verified Aug 2026: API tiers, rate limits,
CSV formats, IRS rules) synthesized by an architect agent. Full notes:
`/tmp/claude-0/-home-user-Experiments-/da13c678-81f2-523b-b268-73647ab84c7d/tasks/wfsfx4dvx.output`
(copy `blueprint.md` + notes into `crypto-tax/docs/` during Phase 0 so they survive this session).

**Time-critical:** IRS Rev. Proc. 2024-28 safe-harbor allocation of pre-2025 universal lots
to wallets is **irrevocable and due Oct 15, 2026** for extended 2024 filers — the allocation
wizard is deliberately scheduled inside Phase 3, before that date.

## Repo fit

New self-contained top-level project in this experiments monorepo (per README convention):

```
crypto-tax/
  packages/{core,ingest,classify,price,lots,reports,dashboard}   # TypeScript
  py/                    # Python sidecars: staketaxcsv (Cosmos), bittytax_conv (CSV), embit (BTC)
  data/                  # gitignored: SQLite DB, immutable raw exports, kline Parquet
  docs/                  # blueprint + research notes + positions memo
  README.md
```

Add a row to the root `README.md` experiments index.

## Tech stack (decided)

- **Pipeline core + dashboard: TypeScript** (monorepo center of gravity; best EVM decode
  substrate is TS: viem/abitype/whatsabi; best Solana classifier `solana-dex-parser` is TS).
  **Python sidecars as subprocesses** emitting NDJSON for the three irreplaceable Python
  reuse targets (staketaxcsv, bittytax_conv, embit). No shared in-process state.
- **SQLite** (`better-sqlite3`, WAL) as the single system of record — 200k txns ≈ ~1M ledger
  entries, small for SQLite. **DuckDB attached read-only** for bulk Parquet (Binance Vision
  1-minute klines ~34M rows; optional raw dumps). Rule: lot engine/dashboard read SQLite;
  bulk columnar is Parquet-via-DuckDB. No dual-write.
- **Dashboard:** Hono API server over the SQLite file + Vite/React SPA (TanStack
  Query/Table/Virtual for 200k-row grids). Local only.
- **Numbers:** integer base units as TEXT bigint strings + decimals; USD as fixed-point
  strings; never floats in the ledger.

## Database schema (core tables; full column sketches in docs/blueprint.md §2)

- **Identity:** `accounts`, `addresses` (incl. xpub derivation paths), `address_registry`
  (sticky labels: cex_deposit/bot_fee/jito_tip/bridge/router), `assets`, `asset_alias`
  (wrap/bridge/CEX-symbol canonicalization — Kraken XXBT, `.S` suffixes, etc.).
- **Stage 0:** `raw_records` — immutable, content-hash PK (dedup), zstd payload. Everything
  derived is rebuildable from this + manual tables.
- **Stage 1:** `entries` — normalized **double-entry ledger** (signed asset deltas per
  account, entry_type: trade_leg/fee/gas/deposit/withdrawal/reward/rent/tip…, `group_ref`
  joins legs of one economic event). Deterministic IDs so re-runs upsert identically.
- **Stage 2:** `transfer_links` (out_entry↔in_entry, method: txhash/address_registry/
  heuristic/manual, score, fee).
- **Stage 3:** `events` + `event_entries` — classified economic events with `confidence`,
  `rule_id`, `needs_review`, `policy_flags`.
- **Stage 4:** `price_observation` (append-only: execution/propagated/kline/defillama/…,
  hop_depth, source_ref) + `price_resolved` (materialized per asset×minute/hour/day bucket)
  + `price_miss` (negative cache).
- **Stage 5:** `lot_runs` (method × scope × policy_version), `lots`, `lot_consumptions`
  (proceeds/basis/ST-LT/8949 box), `designations` (timestamped method designations —
  contemporaneity evidence for Spec ID/HIFO).
- **Manual layer (survives all re-runs):** `overrides`, `annotations`, `review_queue`.
- **Reconciliation:** `filed_snapshots` (locked as-filed 8949/Schedule D per year),
  `allocation_2025` (Rev. Proc. 2024-28 irrevocable allocation artifact), `recon_1099da`,
  `policies` (versioned gray-area position config).
- **Decode support:** `contract_registry`, `pool_registry`.

## Pipeline DAG (TS CLI orchestrator: `pnpm tax run <stage|all>`)

Each stage is a pure function of upstream tables + manual tables, writing only its own
tables; derived tables fully rebuilt on re-run; raw/manual/filed tables append-only.
Watermarks detect stale upstream.

- **S0 Ingest** (per-source adapters → raw_records):
  - *EVM:* discovery via Etherscan V2 free tier (ETH/Arb/Polygon) + Blockscout (Base/OP) +
    Routescan (BSC/Avax) — txlist/internal/tokentx/nft/1155; hydration via **Envio
    HyperSync** (receipts, logs, OP-stack l1Fee, wallet-topic Transfer scans — also catches
    CoW/intent fills with no user tx); Alchemy free 30M CU backstop.
  - *Solana:* Helius free tier (1M credits/mo, archival to genesis) — ATA-closure loop:
    getTokenAccountsByOwner (both token programs) → getSignaturesForAddress per token
    account → harvest owner-tagged accounts from pre/post balances → fixed point; then raw
    getTransaction (jsonParsed) for every signature; keep failed txs. Escape hatch: one $49
    Helius month for getTransactionsForAddress if gaps remain.
  - *Bitcoin:* Python `embit` sidecar (xpub/descriptor derivation, BIP44/49/84/86,
    external+change, gap limit) → Esplora (blockstream.info primary, mempool.space secondary).
  - *CEX:* Coinbase = App API v2 + Advanced Trade fills (CDP view-only key) + one-time
    legacy Coinbase Pro statements; Kraken = full-history Ledgers+Trades CSV; Binance.US/
    Gemini/KuCoin/Bybit/OKX = CSV backfill + ccxt incremental (per-exchange strategy in
    research notes). Route CSVs through `bittytax_conv` where a parser exists.
  - *Cosmos:* `staketaxcsv` subprocess. *XRP:* native account_tx. *Rest:* universal fallback CSV.
- **S1 Normalize** (→ entries/assets): EVM receipts → per-wallet asset-delta entries (Transfer
  logs, native+internal value, WETH wrap/unwrap, gas incl. l1Fee); Solana pre/post token
  balances as ground truth (fee/rent/Jito-tip corrected, SOL↔wSOL collapsed); BTC change
  detection from owned-scriptpubkey set; CEX rows → double-entry legs with alias+timezone
  normalization at the adapter boundary (KuCoin UTC+8!).
- **S2 Transfer-link:** three evidence tiers — (1) tx-hash join (amount-qualified for batched
  CEX withdrawals), (2) address-registry join, (3) scored **global one-to-one assignment**
  (asset-aware time windows, fee-bounded amount deltas, negative epsilon for CSV rounding) —
  never greedy first-match (this is exactly where Koinly/CoinTracker fail). Residue →
  review queue with top-3 candidates. Unmatched deposit ≠ silent zero-basis income;
  unmatched withdrawal → "missing wallet?" alert.
- **S3 Classify:** see engine below.
- **S4 Price:** see engine below.
- **S5 Lot engine:** pure function (chronological events, method, scope, policy_version,
  opening_lots) → lots/consumptions. Runs 3 methods × 2 scopes over the identical log.
  Bi-modal timeline: universal for TY≤2024; `allocation_2025` executes the Rev. Proc.
  2024-28 bridge at 2025-01-01T00:00Z; per-wallet thereafter. Opening lots come from
  `filed_snapshots` (as-filed), never recomputation. Fees: acquisition fees capitalize,
  disposal fees reduce proceeds, crypto-paid fees are micro-disposals (policy toggle).
  Validate against vendored RP2 golden fixtures.
- **S6 Reports:** Form 8949 per part/box (2025+ 1099-DA categories, adjustment codes),
  Schedule D + 28% collectibles worksheet + carryforward, ordinary-income schedule,
  8949 attachment statement (mandatory at this row count), lot-level audit trail, positions
  memo, quarterly estimated-tax targets. Port column mapping from RP2 `tax_report_us.py`.
  Reports render from the **selected method's lot_run** (toggle-aware); a year is only
  "filing-ready" once missing-basis items above materiality are resolved (see gate below).

## Pricing engine (the killer feature)

1. Net wallet deltas (from S1) are the authoritative amounts — makes aggregator splits, MEV,
   fee-on-transfer, V4 flash accounting, and unverified TG-bot routers correct by construction.
2. **Anchor hierarchy:** A0 stables (±0.5% depeg guard vs local USDT/USDC series); A1 majors
   priced from **local Binance Vision 1m klines** (bulk Parquet download once — ~10 symbols ×
   84 months, zero rate limits forever); A2 any asset with a recent observation.
3. **Internal-hop harvesting:** decode all Swap logs in each tx (topic0 registry +
   pool_registry) — most meme→meme trades contain a hidden WETH/SOL/USDC hop, so anchor
   coverage far exceeds net-delta-only.
4. **Propagation:** time-stamped ratio graph; confidence = source × 0.95^hops × exp(-Δt/τ),
   τ = 45min memecoins / 24h liquid; max-confidence path wins; all candidates kept for audit.
5. **Fallback ladder** (income FMV, opening lots, residue only; deduped to (asset,hour) —
   expect 10–40k lookups, one overnight run): DefiLlama batchHistorical (free) →
   GeckoTerminal pool OHLCV minute candles (free 30/min, the memecoin workhorse) → Birdeye
   free (Solana) → stale propagation flagged → unpriced review queue with
   FMV(received)=FMV(given) once either side resolves.
6. **Cache discipline:** every fetch/derivation → append-only observations; re-running the
   price stage costs zero API calls. Paid escape hatches known and tiny ($129 CoinGecko
   Analyst month if long tail hurts).

## Classification engine

- **Structural layer (code, universal):** wallet-centric net-flow shape → candidate kind
  (1-out/1-in = trade; matched link = transfer; in-only third-party = income/gift candidate;
  N-out/LP-in = lp_add; gas-only; failed tx). Classifies the majority; never breaks on new protocols.
- **Registry layer (data, per protocol):** rules keyed on (chain, contract/program-id, topic0/
  selector topology) → kind/protocol/confidence/policy_flag. Seed: verified topic0 table
  (Uniswap V2/V3/V4, Curve, Balancer, CoW, WETH, Seaport), Solana program-ID table (pump.fun,
  PumpSwap, Jupiter v6, Raydium, Orca, Meteora) via vendored `solana-dex-parser`, TG-bot
  router/fee lists, bridge contracts. Port semantics from rotki's decoders as registry rows.
  ABI resolution: vendored 4bytes/topic0 flat files offline; Sourcify/Etherscan getabi online;
  whatsabi for proxies.
- **Confidence + review:** below threshold / unknown / policy-sensitive → review_queue.
  Reclassifications are declarative overrides reapplied on rebuild; resolved patterns can be
  promoted to registry rules. Gray areas (LP add/remove, wrapping, bridging, lending
  receipts, rebase) are **per-category user-choice policies**, versioned in `policies`, with
  both-way computation so the dashboard shows the tax delta of each position.

## As-filed continuity + method toggle

**Prior-return import → pattern detection → default method.**
- Importer accepts: prior Form 8949/Schedule D pages (PDF → table extraction, with a manual
  correction grid since 8949 PDFs vary), prior tax-software exports (Koinly/CoinTracker/
  TurboTax CSV via `bittytax_conv`), or hand-entered year totals as a last resort.
- **Method inference:** for each prior year, run the engine's own 3×2 method matrix over the
  ingested history and best-fit against the filed numbers (per-asset proceeds/basis totals,
  ST/LT split, ending inventory). The closest match is presented as "your prior returns look
  like FIFO-universal (97% line match)" with the diff lines shown — the user confirms, and
  that becomes the **as-filed baseline** (`is_filed_basis` run) whose closing lots seed all
  future years. Where no method matches well, the divergence engine takes over (amend vs
  carry-forward decision, explicitly logged per year).
- **Continuity default:** the confirmed prior method is the default active method going
  forward; switching methods for a *future* filing year is allowed and records a
  `designations` row (timestamped, immutable — the contemporaneity evidence Spec ID/HIFO
  requires). Filed years stay locked to their snapshot regardless of toggle state.

**Live method toggle.** Because S5 always computes all runs (3 methods × 2 scopes) over the
identical event log, the toggle is a **view switch, not a recompute**: a global selector in
the dashboard header (FIFO/LIFO/HIFO × universal/per-wallet) that instantly re-renders the
gains table, lot explorer, and draft reports from the selected `lot_run`. Two visual anchors
everywhere: a "filed" badge on the run matching `is_filed_basis`, and a delta chip showing
tax impact vs the filed baseline. Committing a method for a filing year = explicit action
that writes `designations` + locks the year's snapshot.

## Missing cost basis: flag-first + manual pricing workbench

**Principle: no silent zeros.** A lot or disposal that can't be priced/based is a tracked
state (`basis_missing` / `unpriced`), not a $0 that quietly inflates gains.

- **Detection:** basis provenance is mandatory on every lot (`source`: buy/income/transfer_in/
  opening/allocation + price method + confidence). Flag states: unpriced trade leg, income
  event with no FMV, unmatched deposit (no acquisition record), transfer whose origin chain
  isn't ingested, zero-basis inference, and low-confidence (<threshold) prices on material
  amounts. Each opens a `review_queue` item with a dollar-materiality estimate so the user
  triages by impact, not by count.
- **Manual pricing workbench (dashboard):** the resolution surface for flagged items. For
  each one it assembles the evidence a human uses to hand-derive a price: the tx's own legs
  and hops, the same asset's nearest execution-priced trades (before/after), candidate DEX
  pools with links (GeckoTerminal/DexScreener/Birdeye), explorer links, and the propagation
  graph's best stale path. The user enters a unit price or total basis + a **required source
  note** ("derived from pool X candle at 14:32", "purchase receipt from Y"). Entry is stored
  as `price_observation(method='manual')` / an `overrides` row — append-only, authored,
  timestamped — and wins the fallback ladder on every rebuild. Bulk apply for repeated cases
  ("this token, this week"). An assisted mode pre-fills the workbench's best guess with its
  reasoning shown, so hand-derivation becomes confirm-or-correct rather than research.
- **Escalation options per item** (user-choice, all logged): manual price/basis; accept
  FMV(received)=FMV(given) inference; declare zero basis deliberately (worst-case but
  explicit, with an annotation); or exclude-with-reason (e.g. spam token).
- **Report gate:** S6 refuses to mark a year's report "filing-ready" while unresolved
  `basis_missing` items above a materiality threshold remain — drafts render with a
  watermark and an exceptions appendix listing every flagged item and its resolution status.

## Dashboard (7 screens)

Global header: the **method toggle** (FIFO/LIFO/HIFO × universal/per-wallet) with "filed"
badge + delta-vs-filed chip; every screen re-renders from the selected lot_run.

1. **Health/pipeline** — ingestion status, invariant checks, review-queue counts, and the
   two headline metrics: unmatched-transfer count and **unresolved missing-basis $ total**
2. **Review queue + pricing workbench** — unified inbox (unmatched transfers with top-3
   candidates, unknown events, **missing-basis items sorted by $ materiality**), keyboard-
   driven; flagged items open the manual pricing workbench (evidence panel, assisted
   pre-fill, required source note, bulk apply)
3. **Transaction tracer** (flagship) — any tx → raw legs, decoded hops, net deltas, rule
   fired, execution-price derivation graph with confidence, explorer links
4. **Lot explorer** — per asset×wallet; drill 8949 line → lots → acquisition txs → price
   source; basis-provenance badge on every lot (execution/fallback/manual/missing)
5. **Method comparison** — the 3×2 grid per tax year with deltas + policy what-ifs; commit
   action ("file this year as HIFO per-wallet") writes designations and locks the snapshot
6. **Reconciliation** — prior-return importer + **method-inference confirmation** ("your
   returns look like FIFO-universal"), as-filed vs recomputed diff per year, amend-vs-carry
   recorder, 1099-DA matcher, Rev. Proc. 2024-28 allocation wizard (deadline banner)
7. **Reports** — 8949 CSV/PDF, Schedule D, income schedule, audit trail, filed-snapshot
   lock; **filing-ready gate** (watermarked draft + exceptions appendix until missing-basis
   items above materiality are resolved)

## Reuse decisions

| Component | Decision |
|---|---|
| staketaxcsv (MIT) | Import — Cosmos ingestion |
| bittytax_conv (AGPL) | Subprocess — CEX/wallet CSVs + Koinly/CoinTracker migration imports |
| solana-dex-parser (TS) | Vendor/fork — Solana classification + bot/Jito address lists |
| viem + abitype + whatsabi | Import — EVM decode substrate |
| ethereum-lists/4bytes, otterscan/topic0 | Vendor flat files (offline signature lookup) |
| embit (Python) | Import — BTC xpub/descriptor sidecar |
| ccxt (MIT) | Import — CEX incremental API sync only; CSV parsers hand-written |
| RP2 (Apache-2.0) | Vendor golden test fixtures + port 8949 mapping; not run as engine |
| rotki, defitaxes | Mine decoder semantics into registry; optional cross-check oracle |

**Built in-house (the moat):** canonical schema, net-flow normalizer, transfer matcher,
rule-registry classifier, execution pricer + propagation graph, multi-method/per-wallet lot
engine, 2024-28 allocation, reconciliation, dashboard.

## Milestones (each with acceptance criteria)

- **Phase 0 — Foundations + data rescue (first).** Scaffold packages, schema + migrations,
  deterministic-ID framework, CLI. **Immediately archive rotting exports** (Bybit has a
  2-year export wall, KuCoin a 12-month API cap — history is actively disappearing; also
  Coinbase Pro statements, Kraken full ledgers). Bulk-load Binance klines → Parquet.
  *Done when:* schema migrates cleanly; export files archived immutably; klines queryable.
- **Phase 1 — MVP: killer feature proven (Ethereum mainnet + Coinbase end-to-end).**
  Ingest → normalize → structural classify + V2/V3 registry → transfer-link tiers 1–2 →
  execution pricer + propagation → universal FIFO → minimal dashboard (tracer + review queue
  + gains table). **Missing-basis flagging + the manual pricing workbench ship in this phase**
  — flag states, materiality sort, manual entry with source note — since hand-derived prices
  are part of the user's existing workflow and every later phase depends on no-silent-zeros.
  *Done when:* for one busy wallet + Coinbase, ≥90% of swaps priced execution/propagated with
  zero API calls; every unpriced item appears flagged with a workbench entry path; FIFO
  matches RP2 golden fixtures; ≥3 trades a commercial tool mispriced are demonstrably
  correct here.
- **Phase 2 — Multi-chain EVM + Solana (the volume).** L2 adapters, Solana ingest + vendored
  classifier, fallback price ladder + negative cache, registry expansion (aggregators, bots,
  pump.fun), spam handling. *Done when:* all wallets ingested; count invariants pass;
  unpriced trades <1%.
- **Phase 3 — Full lot engine + compliance core.** LIFO/HIFO, per-wallet scope, designations,
  policies, the **live method toggle** across all dashboard views, **2024-28 allocation
  wizard (before Oct 15, 2026)**, prior-return importer (PDF 8949 extraction + software CSVs)
  + **method inference with best-fit confirmation** + as-filed opening lots + divergence
  engine. *Done when:* 3×2 method matrix runs over full history; method inference identifies
  the prior returns' method and the user confirms it as the baseline; toggle switches every
  view instantly; recomputation reconciles to filed ending inventory per year; allocation
  report generated.
- **Phase 4 — Reports + reconciliation.** Full 8949/Schedule D/income outputs, 1099-DA
  matcher, snapshot locking, estimated tax. *Done when:* complete TY2025 filing package
  generates; 1099-DA proceeds tie out or every exception is explained.
- **Phase 5 — Long tail + hardening.** BTC first-class, Cosmos, XRP, fallback CSV, remaining
  CEXs, Dune/rotki cross-validation, dashboard polish. *Done when:* every account ingested
  by some path; sample cross-check disagreement <0.5%.

## Inputs needed from the user (at implementation time, not now)

- Wallet addresses / xpubs per chain (entered locally into the app, never committed).
- Coinbase CDP **view-only** API key; CSV/statement exports from other CEXs (the app's Phase
  0 checklist will list exactly which export from which exchange UI).
- Prior tax returns (Form 8949/Schedule D pages) and, if available, prior tax-software
  export (Koinly/CoinTracker) for opening-lot import.
- Sensitive data lives only in gitignored `crypto-tax/data/`; keys in `.env` (gitignored).

## Risks (full detail in docs/blueprint.md §9)

Rate limits at 200k scale (solved structurally: HyperSync + local klines + dedup/caching →
one overnight run); memecoin pricing dead-ends (hop harvesting + propagation → <<1%
unpriced, honestly flagged residue); the 2025 per-wallet transition (transfer matcher is the
core engine; unmatched-count is the #1 health metric; allocation is one-time/irrevocable/
hard-checked); prior-return mismatches (filed years locked; amend-vs-carry is an explicit
logged decision); provider decay (raw-first immutable storage → re-parse free, re-fetch never).

## Verification

- **Unit/golden:** lot engine vs vendored RP2 golden fixtures (FIFO/LIFO/HIFO parity);
  decoder fixtures from real archived txs (recorded HTTP cassettes, no live calls in tests).
- **Invariants (CI-enforced):** per-account balance at time T from `entries` == live
  chain/CEX balance; Σ lot remaining == Σ entries per asset; every disposal fully consumed;
  explorer-vs-HyperSync tx-count diffs; double-entry sums to zero per event.
- **End-to-end (Phase 1 gate):** pick 10 known trades incl. memecoin snipes, hand-verify
  price vs Etherscan/Solscan reality; compare against the commercial tool's wrong answer.
  Plus: deliberately withhold one asset's price sources → confirm it surfaces as flagged
  missing-basis (never $0), resolve it via the workbench, confirm the manual price survives
  a full pipeline re-run.
- **Method inference check (Phase 3 gate):** feed the engine a synthetic filed year built
  from its own FIFO output → inference must identify FIFO with a near-perfect match score;
  toggle between methods and confirm filed-year snapshots stay locked/unchanged.
- **Cross-validation (Phase 5):** Dune dex.trades sample diff; optional rotki as an
  independent oracle on the same data.
- **Run it:** `pnpm tax run all && pnpm --filter dashboard dev` → health screen green,
  review queue triaged, method-comparison table populated for every tax year.
