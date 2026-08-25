# OSS Crypto Tax Engines — Reuse vs. Build (Research Notes, verified Aug 2026)

## Verdict table (one line each)

| Project | Lang / License | Verdict for this system |
|---|---|---|
| **rotki** 1.43.2 (Jun 18 2026) | Python + Vue/Electron / AGPL-3.0 | Do **not** build on it (universal-only cost basis, 1,000-event free cap, oracle-based pricing). **Mine its EVM protocol-decoder corpus** and run it as a cross-check oracle. |
| **RP2** 1.7.2 (commit Jan 2026) | Python 3.10+ / Apache-2.0 | Best-designed lot engine in OSS, but **universal-only**; README explicitly forbids 2025+ US use until per-wallet lands (issue #135, still open). Steal its data model + golden test files. |
| **DaLI** 0.6.12 (commit Feb 2026) | Python / Apache-2.0 | Ingestion coverage far too thin (4 REST + ~8 CSV plugins). Skip; borrow its transfer-matching idea only. |
| **BittyTax** (commit Jul 17 2026) | Python / AGPL-3.0 | Lot engine is UK-only (Section 104 pooling) — useless for US. **`bittytax_conv`'s ~100 CSV parsers are the best CEX/wallet CSV corpus in OSS.** |
| **staketaxcsv** (commit Feb 13 2026) | Python 3.9+ / MIT | **Vendor it** for Cosmos-ecosystem (+Solana staking) ingestion. MIT, importable as a module, ~38 chain modules. No EVM. |
| **BittyTax/defitaxes** (active fork of defitaxes.us) | Python/Flask / ⚠ no LICENSE file found | Best OSS reference for multi-chain EVM+Solana DeFi *classification heuristics*; runnable locally. Don't vendor code until license is clarified. |
| **perfi** (AUGMXNT) | Python+Vue / AGPL-3.0 | Alpha, DeBank-OpenAPI-dependent (now paid), low activity. Reference only: its specific-ID/HIFO lot matcher is a readable model. |
| **loop-decoder** (3loop) | TypeScript / GPL-3.0 | Only serious TS-native EVM decode+interpret library (`@3loop/transaction-decoder`, `transaction-interpreter`); proxy/multicall/trace resolution, BYO RPC+ABI storage. Candidate for the classification layer if the build is TS. |
| CoinTaxman, Cryptotithe, HODL Totals, OpenCryptoTax, DeFiTaxCalculator | various | Germany-only / stale Electron app / Google-Sheets add-on / toy FIFO / Uniswap-v2-only. All skip. |

No OSS project implements the killer feature (execution-implied pricing from the swap's own legs). That layer is a **build** everywhere.

---

## Project profiles

### rotki (github.com/rotki/rotki)
- **Stack:** Python backend (`rotkehlchen` package, runs as a local REST API server), Vue/Electron frontend, some Rust; SQLCipher-encrypted SQLite DBs. AGPL-3.0, open-core with paid premium. v1.43.2 released 2026-06-18; ~21.5k commits, easily the most active project in this space.
- **Chains** (from `rotkehlchen/types.py` `SupportedBlockchain`): ETH, ETH2/beacon, BTC, BCH, Kusama, Polkadot, Avalanche, Optimism, Polygon PoS, Arbitrum One, Base, Gnosis, Scroll, BNB Smart Chain, zkSync Lite, Hyperliquid, Monad, Solana (Solana landed in the 1.43 line, 2026). **No Cosmos.**
- **Exchanges** (from `rotkehlchen/exchanges/constants.py`): 22 live API modules — Coinbase, Coinbase Prime, Binance, Binance.US, Kraken, Bybit, OKX, KuCoin, Gemini, Bitfinex, Bitstamp, BitMEX, HTX, Gate, CoinEx, Woo, Bitpanda, Bit2Me, Bitcoin.de, Iconomi, Independent Reserve, Poloniex; CSV import for dead ones (FTX, Coinbase Pro, Bittrex).
- **Classification:** its EVM transaction decoding framework (`rotkehlchen/chain/evm/decoding/…`) is the largest OSS library of per-protocol decoders (Uniswap, Curve, Aave, Compound, Lido, bridges, airdrops, WOOFi, etc.), continuously extended. This is the single most valuable classification asset in OSS — but it's coupled to rotki's event types + DB and it's AGPL.
- **Lot accounting:** FIFO, LIFO, HIFO, ACB; fee-in-cost-basis toggle; tax-free-holding-period setting. **Universal application only** — wallet-based cost tracking is issue #2438, open since Feb 2021, labeled "epic". Not IRS-2025-compliant per-wallet.
- **Pricing:** oracle chain (`HistoricalPriceOracle`): Manual, DefiLlama (default first), CoinGecko, CryptoCompare, Alchemy, Moralis, plus Uniswap V2/V3 on-chain oracles. **Not execution-implied** — exactly the failure mode the user is escaping for memecoins.
- **Scale / cost gotcha:** `rotkehlchen/constants/limits.py` → `FREE_HISTORY_EVENTS_LIMIT = 1000`: free tier processes only the 1,000 most recent events in a PnL report. AGPL means you can patch the constant and rebuild for personal use, but you're then maintaining a fork, and 200k events in its Electron UI is untested territory (changelogs contain multiple "PnL no longer fails for very large history" fixes).
- **As a library:** not published to PyPI as a library; importable only from a source checkout with heavy DB coupling. Realistic reuse = read the decoders, or run the whole app side-by-side as a validation oracle.

### RP2 (github.com/eprbell/rp2)
- Python 3.10+, Apache-2.0, v1.7.2, last commit 2026-01-26. CLI (`rp2_us`) *and* clean plugin architecture usable as a library.
- **Accounting-method plugins:** `src/rp2/plugin/accounting_method/{fifo,lifo,hifo,lofo}.py`. Methods use **universal application only**; README (verified in clone): *"Do not use RP2 for 2025 (and later) USA tax reporting until [per-wallet] issue #135 is fully resolved"* — #135 open since Oct 2024, no milestone.
- **Data model worth stealing:** in/out lot relationships with **lot fractioning**, per-transaction `spot_price` as an *input* field (RP2 never fetches prices — a custom execution-implied pricer slots in perfectly), `crypto_fee` modeled as a separate fee-typed out-transaction, `allow_negative_balances` flag, INTRA (transfer) transactions as first-class.
- **Outputs:** `rp2_full_report` (full lot-level audit trail, "transparent computation"), `tax_report_us` (sheets literally in Form 8949 format, `src/rp2/plugin/report/us/tax_report_us.py`, ~9.7 KB — trivially portable), `open_positions`. Country plugins: us, jp, es, ie.
- **Scale problem:** input/output is **ODS only**, one sheet **per asset** with IN/OUT/INTRA tables. A memecoin trader with thousands of tickers → thousands of sheets; 200k rows through `ezodf` will be painful. "No transaction limits" is a policy statement, not a performance one. Side-by-side FIFO/LIFO/HIFO = 3 separate runs.

### DaLI (github.com/eprbell/dali-rp2)
- Apache-2.0, v0.6.12, last commit 2026-02-12. Verified plugin inventory from the repo: **REST:** Coinbase, Binance.com, Kraken, bitbank. **CSV:** BlockFi, Ledger, Nexo, Pionex, Trezor (x3 variants), manual, plus supplemental CSVs for Binance/bitbank/Coincheck. **Zero EVM-address, Solana, or Bitcoin-xpub scanners.** Pair converters are CCXT-based (Binance/Kraken/Coinbase-Advanced candles, exchangerate.host, fiat CSV).
- Does cross-account transfer resolution (matching withdrawals↔deposits) before generating RP2's ODS. That algorithm is the only piece worth reading. Otherwise skip.

### BittyTax (github.com/BittyTax/BittyTax)
- Python, AGPL-3.0, last commit 2026-07-17 (very active). Three CLIs: `bittytax` (accounting), `bittytax_conv` (conversion), `bittytax_price`.
- **Lot engine:** HMRC rules only — same-day matching, 30-day bed-and-breakfast, Section 104 pooling. Irrelevant to US FIFO/LIFO/HIFO. A `features/usa-tax-rules` branch exists and is actively rebased (last commit 2026-06-28) but has never shipped in a release — don't bet on it.
- **The asset: `src/bittytax/conv/parsers/` = 101 parser modules** — CEXs (Binance, Binance.US, Coinbase, Coinbase Pro/Prime, Kraken, KuCoin, OKX, MEXC, Gate.io, Bybit-adjacent BloFin, Gemini, Bitstamp, Bitfinex, HitBTC, Poloniex, FTX, Voyager, Celsius, BlockFi, Nexo…), wallets (Ledger Live, Exodus, Trezor Suite, Electrum, Coinomi, Yoroi, Eternl…), explorers (**Etherscan, Blockscout, Snowtrace, Blockchair, Subscan**), and **migration parsers from Koinly, CoinTracking, CoinTracker, Accointing, Blockpit, Zerion, StakeTax, defitaxes, bitcoin.tax** — i.e., a documented normalization of every competitor's export schema. All normalize into one unified transaction-record model (typed: Deposit/Withdrawal/Stake/Unstake/Airdrop/Mining/Trade/Gift/Spend…, with per-leg value overrides and Wallet column).
- **Pricing:** fallback chain BittyTaxAPI (fiat) → CryptoCompare (a Jun 2026 commit notes the CryptoCompare API deprecated) → CoinGecko → CoinPaprika, with a local price cache.
- CLI-first; the parser modules are plain Python and importable in practice, but AGPL — fine for personal use, vendoring taints only if you ever distribute.

### staketaxcsv (github.com/hodgerpodger/staketaxcsv)
- Python 3.9+, **MIT**, last commit 2026-02-13; the engine behind stake.tax.
- ~38 chain modules under `src/staketaxcsv/`: the whole Cosmos ecosystem (osmo, atom, juno, dydx, dym, inj, kuji, luna1/luna2, ntrn, sei, tia, strd, evmos, akash, celestia, …) plus **Solana (`sol`)**, Algorand, IoTeX. **No Ethereum/EVM.**
- Data sources: per-chain archive RPC/LCD defaults (e.g. `rpc-archive.junonetwork.io`), optional Mintscan API key (`MINTSCAN_MAX_TXS` default 5000), Solana default `api.mainnet-beta.solana.com` (swap in Helius), optional Solscan/Flipside keys for staking-reward history.
- Outputs ~20 tax-software CSV dialects (`common/ExporterTypes.py`: koinly, cointracking, cointracker, coinledger, **bittytax**, cryptotaxcalculator, accointing, …) — doubles as documentation of every commercial import schema. Importable as a module (`report_<chain>` entry points); Docker support.
- Caveats: per-wallet job model, classification depth varies by chain, Solana module is strongest on staking/validator flows — verify pump.fun / TG-bot coverage before relying on it.

### BittyTax/defitaxes (community fork of iraykhel's defitaxes.us)
- Python/Flask + Redis; maintained under the BittyTax org after the original author went inactive; active 2025-2026. **No LICENSE file at repo root (verified) — treat as all-rights-reserved until clarified; use as running reference, not vendored code.**
- 32+ EVM chains + Solana; runs locally with your own API keys: Etherscan-family, DeBank (protocol labels/balances), Covalent, Blockdaemon (Solana RPC), Reservoir (NFTs), 4byte directory, Solscan labels JSON, CoinGecko + TwelveData prices. `SOLANA_MAX_TX` default 10000 (removable). Exports BittyTax-Records XLSX via a job REST API.
- Value: the most complete OSS *heuristic* classifier of raw multi-chain DeFi history (counterparty labeling, transfer-direction→tax-category mapping) — mine the heuristics.

### Others (one-liners)
- **perfi** (AUGMXNT): AGPL-3.0 alpha, SQLite, specific-ID/HIFO matcher "matches bitcoin.tax", but ingestion is DeBank OpenAPI (now paid units) and activity is low — readable reference for lot-matching code only.
- **CoinTaxman** (provinzio): German tax law only, FIFO, Binance-centric; semi-active. Skip.
- **Cryptotithe** (TS/Electron), **HODL Totals** (Google-Sheets add-on, US), **OpenCryptoTax**, **DeFiTaxCalculator** (Uniswap-v2 only): stale or toy-scale. Skip.
- **loop-decoder** (3loop): GPL-3.0 TS monorepo (`@3loop/transaction-decoder`, `@3loop/transaction-interpreter`); decodes calldata/logs/traces with proxy + multicall resolution against your own RPC/ABI store; pluggable interpreters. Active. The natural decode substrate if the classifier is built in TypeScript.
- **TrueBlocks/chifra** (GPL-3.0, Go): local Unchained Index gives *appearance-complete* ETH-mainnet address history (the completeness check explorer APIs can't give you); `chifra export --accounting` exists but needs archive-node access and is mainnet-centric. Consider only as a mainnet completeness auditor, not the pipeline.

---

## Make-or-buy, per layer

**1. Ingestion — mixed: reuse where MIT, build the EVM path.**
- Cosmos (+ Solana staking): **reuse staketaxcsv as a pip dependency** (MIT). Do not build Cosmos ingestion.
- CEX CSVs: **reuse BittyTax's `bittytax_conv` parser corpus** — run it as a subprocess/step emitting its unified records, or treat the 101 parsers as executable specs for your own normalizer. Its Koinly/CoinTracking/CoinTracker migration parsers also solve "import my old commercial-tool exports".
- CEX APIs: Coinbase et al. via **ccxt** (MIT) or direct APIs; rotki's 22 exchange modules are the fallback reference for pagination/edge cases. DaLI adds nothing.
- EVM chains (the 200k-txn memecoin firehose): **build** on explorer/indexer APIs + RPC (other research tracks cover providers). No OSS tax project's EVM ingestion survives snipe-bot/pump.fun/perps volume unmodified.
- Bitcoin: build thin (xpub scan via mempool.space) or reuse BittyTax blockchain/Blockchair parsers.

**2. Event classification — build, but plagiarize semantics aggressively.**
The protocol knowledge is the moat, and it exists in OSS: rotki's `rotkehlchen/chain/evm/decoding/*` (broadest, freshest, AGPL), defitaxes' heuristics (broadest chain spread, license-unclear), staketaxcsv per-chain handlers (Cosmos/Solana, MIT). If building in TypeScript, use `@3loop/transaction-decoder` (GPL-3.0 — fine, this is personal software) as the decode substrate and write your own interpreters. Build the classifier as data-driven rules keyed on (contract, method, log topology) so rotki/defitaxes knowledge ports as config, not code.

**3. Pricing — build. This is the entire reason the project exists.**
Verified: rotki prices events via external oracles (DefiLlama→CoinGecko→CryptoCompare→…); BittyTax via CryptoCompare/CoinGecko/CoinPaprika; DaLI via CCXT candles. **No OSS engine derives price from the trade's own two legs.** The one structural ally: RP2's schema (and any engine you build mimicking it) takes `spot_price` per transaction as *input*, proving the right architecture — pricer upstream, lot engine downstream. Reuse for fallback/FMV only: a BittyTax-style fallback chain, and rotki's UniswapV2/V3 oracle code as the pattern for on-chain TWAP fallback.

**4. Lot / cost-basis engine — build (small, testable, and nothing qualifies).**
Disqualifiers, all verified in source/READMEs this week: RP2 = universal-only, README forbids 2025+ US use (#135 open); rotki = universal-only (#2438 open since 2021) + FIFO/LIFO/HIFO/ACB but 1,000-event free cap; BittyTax = UK pooling; perfi = alpha. Also, *nobody* does side-by-side FIFO/LIFO/HIFO deltas in one run. Build a pure function `(ordered event log, method, scope=universal|per-wallet) → lot ledger + realized gains`, run it 3×2 ways over the same log. Steal from RP2: the in/out lot-relationship + lot-fractioning model, fee-as-out-transaction treatment, and its **golden test files** (`input/golden/us/*`) as a free correctness suite. Opening lots from prior returns = synthesized acquisition transactions dated to original acquisition (the standard idiom in every tool; none has first-class "carryover" support).

**5. Form 8949 reporting — build (trivial), copy RP2's shape.**
RP2's `tax_report_us.py` shows the exact 8949 column mapping (description, dates, proceeds, basis, gain, short/long split) plus the "gray columns" audit-linkage idea (lot fractions, unique_id) — replicate as CSV/HTML in the dashboard in <1 day. BittyTax's US branch is unreleased; don't wait for it.

---

## Recommendations

1. **Build the core five in-house** (canonical event schema, EVM ingestion, classifier, execution-implied pricer, lot engine + 8949). The pricer and per-wallet/multi-method lot engine literally do not exist in OSS; the lot engine is the cheapest component to build correctly and the most dangerous to inherit.
2. **Vendor/import `staketaxcsv` (MIT)** as the Cosmos (and initial Solana) ingestion dependency — pip-installable, module-level entry points (`staketaxcsv.report_<chain>`), map its output into your schema. Only clearly safe-license ingestion reuse available.
3. **Run `bittytax_conv` as a preprocessing step** for all CEX/wallet CSVs and competitor-export migrations (101 parsers, AGPL, actively maintained through Jul 2026). Personal use = no AGPL obligation.
4. **Use ccxt for CEX REST**, with rotki's exchange modules as the debugging reference. Ignore DaLI.
5. **Mine, don't import, rotki**: keep a source checkout; port protocol semantics from `rotkehlchen/chain/evm/decoding/` into your rule config; optionally run rotki (with `FREE_HISTORY_EVENTS_LIMIT` patched — AGPL allows it) as an independent cross-check on a subset of wallets. Same role for `BittyTax/defitaxes` (run locally; don't vendor code until its missing license is resolved).
6. **Adopt RP2's data model concepts and golden tests** (Apache-2.0 — freely vendorable): in/out lot relationships, lot fractioning, per-transaction `spot_price` as pricer→engine interface, fee-as-transaction. Validate your engine's universal-FIFO/LIFO/HIFO output against RP2's on shared fixtures before trusting your per-wallet extension.
7. **Language call:** nothing here forces Python, but the two reusable dependencies (staketaxcsv, bittytax_conv) are Python — run them as subprocess pipeline stages writing to SQLite/DuckDB, and build the core + dashboard in TypeScript if that's the monorepo's center of gravity (with `@3loop/transaction-decoder` as the TS decode option). A Python core is equally defensible; a split (Python ingestion stages → DB → TS engine/dashboard) matches the repo's existing shape.
8. **Scale posture:** treat every evaluated tool as unproven at 200k txns (rotki free-capped at 1k events; RP2 bottlenecked by sheet-per-asset ODS; BittyTax in-memory Excel). Your DB-centric pipeline sidesteps all of it — one more reason the core is a build.