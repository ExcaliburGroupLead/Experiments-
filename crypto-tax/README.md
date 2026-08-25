# Crypto Tax & Transaction-Tracing Engine

Personal, **local-first** crypto tax engine: feed it wallet addresses, CEX history, and
prior tax returns → get a fully traced transaction history with accurate cost basis,
lot-level audit trail, and Form 8949-ready outputs.

**Why build this when tax software exists?** Commercial tools guess trade prices from
oracle/candle snapshots and get them wrong. For a DEX swap the *true* price is embedded in
the transaction itself — both legs are known amounts. This engine prices every trade from
its actual execution, anchors to USD via stablecoin/major legs, and propagates through a
confidence-weighted ratio graph. External price APIs are fallback only, and anything that
still can't be priced is **flagged, never silently zeroed** — with a manual pricing
workbench to resolve it.

Full design: [`docs/plan.md`](docs/plan.md) (approved plan) and
[`docs/blueprint.md`](docs/blueprint.md) (architecture blueprint). Domain research notes
(API tiers, CSV formats, IRS rules — verified Aug 2026) live in [`docs/research/`](docs/research/).

## Key properties

- **All data stays local.** SQLite in `data/` (gitignored); only public-API calls leave the machine.
- **Raw-first, rebuildable.** Immutable `raw_records` + append-only manual layer; every
  derived table can be rebuilt from them. Deterministic IDs make re-runs idempotent.
- **Double-entry ledger.** Every adapter (EVM, Solana, BTC, CEX) normalizes into signed
  asset-delta entries; group legs sum to zero.
- **Method matrix, not method lock-in.** FIFO/LIFO/HIFO × universal/per-wallet computed
  side-by-side over the identical event log; the dashboard toggles between them instantly.
  Prior filed returns import as opening state, with method inference ("your returns look
  like FIFO-universal") setting the as-filed baseline.
- **Flag-first.** Unmatched transfers, unknown events, and missing cost basis are review-
  queue items sorted by dollar materiality; reports are not "filing-ready" until resolved.

## Layout

```
packages/core    schema migrations, SQLite access, deterministic IDs,
                 base-unit (bigint) arithmetic, pipeline stage framework
packages/cli     `tax` CLI: init | migrate | status | run <stage|all>
docs/            approved plan, architecture blueprint, research notes
data/            local-only: SQLite DB, raw archives, immutable CSV exports (gitignored)
```

Pipeline DAG: `ingest → normalize → link → classify → price → lots → reports`
(stage runners land package by package per the milestone plan; unimplemented stages
report themselves as pending rather than silently succeeding).

## Usage

```bash
pnpm install

# create the local DB + schema
pnpm --filter @crypto-tax/cli tax init

# pipeline status: stage watermarks, table counts, open review items
pnpm --filter @crypto-tax/cli tax status

# run the pipeline (stages are stubs until their phase lands)
pnpm --filter @crypto-tax/cli tax run all

# tests + typecheck
pnpm --filter "@crypto-tax/*" test
pnpm --filter "@crypto-tax/*" typecheck
```

## Status

- [x] Phase 0 (foundations): schema (29 tables), migration runner, deterministic-ID
      framework, base-unit arithmetic, stage/watermark orchestrator, CLI
- [ ] Phase 0 (data rescue): archive rotting CEX exports, bulk-load Binance klines
- [ ] Phase 1 (MVP): Ethereum + Coinbase end-to-end, execution pricer, universal FIFO,
      missing-basis flagging + manual pricing workbench, minimal dashboard
- [ ] Phase 2: multi-chain EVM + Solana
- [ ] Phase 3: full lot engine, method toggle, prior-return import + method inference,
      Rev. Proc. 2024-28 allocation wizard (**deadline Oct 15, 2026**)
- [ ] Phase 4: reports + 1099-DA reconciliation
- [ ] Phase 5: BTC/long-tail chains, cross-validation, dashboard polish

> Not tax advice. This is a personal engineering tool; positions taken on gray areas are
> user-configurable and documented in a positions memo.
