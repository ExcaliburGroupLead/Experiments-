# CEX Ingestion + On-Chain Transfer Matching — Research Notes (verified Aug 2026)

## 1. Coinbase (primary exchange — three distinct data surfaces, all needed)

Coinbase data lives in **three silos** that do not fully overlap. A complete ingest needs all three.

### 1a. Advanced Trade API (spot trading fills/orders)
- Base: `api.coinbase.com/api/v3/brokerage/...`. Auth: **CDP API keys** (JWT signed with ECDSA or Ed25519 key). All **legacy API keys expired Feb 5, 2025** — anything built before then must migrate to CDP keys. Key permissions: `view` / `trade` / `transfer` (check via `GET /api/v3/brokerage/key_permissions` → `can_view`, `can_trade`, `can_transfer`, `can_receive`). Read-only `view` key is all this project needs.
- Endpoints that matter for ingestion:
  - `GET /api/v3/brokerage/orders/historical/fills` — every fill: `trade_id`, `order_id`, `product_id`, `price`, `size`, `commission`, `trade_time`, `side`, `liquidity_indicator`. Cursor pagination (`cursor` + `limit`, `has_next`). Filter by `start_sequence_timestamp`/`end_sequence_timestamp`.
  - `GET /api/v3/brokerage/orders/historical/batch` — order-level history.
  - `GET /api/v3/brokerage/accounts` (paginated, includes per-portfolio balances), `GET /api/v3/brokerage/portfolios` — Advanced Trade supports multiple portfolios; fills must be pulled **per portfolio** (retail key defaults to the default portfolio; portfolio-scoped keys exist).
- **Rate limits (confirmed): private REST 30 req/s per user; public 10 req/s per IP.** 429 on exceed. At 30 rps with ~100–250 fills/page, even 200k fills is a **minutes-scale backfill — rate limits are a non-issue for Coinbase**. WebSocket (not needed here) is 8 connections/s per IP.
- Coverage gap: Advanced Trade API knows **only trading** (spot + US futures). Retail buys/sells, Converts, sends/receives, staking, rewards are invisible here.
- Note: Sept 9, 2026 Coinbase moves INTX international derivatives to a Deribit-powered gateway; **US spot/futures stay on Advanced Trade API** — no impact.

### 1b. Coinbase App API ("v2", retail account data)
- `api.coinbase.com/v2/accounts/{account_id}/transactions` — still live in 2026 (it was *updated*, not removed, Oct 30 2024: multichain sends added, "Transfer Money" fields deprecated). Same CDP-key auth since Feb 2025.
- This is the **only API surface** with retail buys/sells, Converts, Sends/Receives, staking income, Learn & Earn, USDC rewards — each transaction has a `type` (`send`, `trade`, `buy`, `sell`, `staking_reward`, `interest`, etc.), amounts in asset + native currency, and — critically — **`network.hash` (on-chain txid) plus `to`/`from` address on `send`-type transactions**. This is the highest-quality transfer-matching evidence Coinbase offers; the CSV does not contain it.
- Historic v2 rate limit was ~10,000 req/hr per user (verify header `CB-RATE-LIMIT-*` at implementation time); pagination 100/page. 200k retail transactions ≈ 2,000 calls — fine.

### 1c. Unified transactions CSV (Reports → "Transaction history")
- Generated from coinbase.com → Profile → Reports (or Statements); custom date range, all years; also raw "transaction history" per product. Header (current, stable since ~2023):
  `ID, Timestamp, Transaction Type, Asset, Quantity Transacted, Price Currency, Price at Transaction, Subtotal, Total (inclusive of fees and/or spread), Fees and/or Spread, Notes`
- Quirks (all confirmed pain points):
  - **No tx hash, no addresses** in the current unified CSV (old 2017-era exports had a "Bitcoin Hash" column; it's gone). Sends/receives must be enriched from the App API or matched heuristically.
  - **35+ `Transaction Type` labels** that have churned over the years: `Buy`, `Sell`, `Advanced Trade Buy`, `Advanced Trade Sell`, `Convert`, `Send`, `Receive`, `Staking Income`, `Learning Reward` / `Coinbase Earn`, `Inflation Reward`, `Reward Income` / `USDC Rewards` / `Interest`, `Card Spend`, `Coinbase One rebate`, etc. The adapter needs a label→canonical-type table, not a switch on a fixed enum.
  - **`Convert` is one row**: `Asset` = source asset only; the destination asset/amount must be **parsed out of the `Notes` string** ("Converted 1,234.56 USDC to 0.5 ETH"). Locale commas in Notes numbers.
  - Retail `Buy`/`Sell` bury the **spread** in `Fees and/or Spread`; `Subtotal` ≠ `Quantity × Price at Transaction` exactly. `Price at Transaction` is Coinbase's spot snapshot — for the execution-price engine, recompute price = Subtotal/Quantity and treat their column as advisory.
  - Timestamps UTC ISO-8601. Amounts unsigned; direction implied by type.
- **1099-DA**: Coinbase issues Form 1099-DA starting tax year 2025 (first filed early 2026) plus a gain/loss report — useful only for reconciliation against the engine's output, not as input (broker-reported basis ignores off-exchange history).

### 1d. Legacy Coinbase Pro
- Pro is dead as an API (no key management, endpoints retired for retail). Historical data is **still downloadable** via web: `accounts.coinbase.com/statements` → "Coinbase Pro" tab → two CSVs:
  - **Account report** (ledger-style: `portfolio, type (deposit/withdrawal/match/fee), time, amount, balance, amount/balance unit, transfer id, trade id, order id`) — double-entry rows joined by `trade id`.
  - **Fills report** (`portfolio, trade id, product, side, created at, size, size unit, price, fee, total, price/fee/total unit`) — the per-fill execution record.
- Pro fills do **not** appear in Advanced Trade API history and largely not in the unified retail CSV → for any account that traded on Pro pre-2023, these statements are mandatory, once, archived forever.

## 2. Kraken — the gold standard export
- **Ledgers CSV is the good one** (double-entry, complete): kraken.com → profile → **Documents → Exports → Create Export** → type "Ledgers", **any date range (full account history in one export)**, CSV; file ready in Documents (no email ping), available 14 days. Also do the "Trades" export (order/pair/price context).
- Ledger CSV columns: `txid, refid, time, type, subtype, aclass, asset, wallet, amount, fee, balance`.
  - Every event is 1–2 rows joined by **`refid`**: a trade = debit row + credit row (fee on one of them); a withdrawal = one negative row with `fee`.
  - `type` values: `trade`, `deposit`, `withdrawal`, `transfer` (incl. `subtype` `spotfromfutures` etc.), `staking`, `earn` (new Kraken Earn), `spend`/`receive`, `margin`, `rollover`, `settled`, `adjustment`, `dividend`, `sale`, `nfttrade`, `custodytransfer`. Some (e.g. dust/conversion) show as paired `spend`/`receive`.
  - **Asset-name quirks**: legacy X/Z prefixes (`XXBT`=BTC, `XETH`, `ZUSD`, `XXDG`=DOGE), staked-asset suffixes (`ETH2.S`, `DOT.S`, `ATOM.S`, bonded variants like `DOT28.S`, `.M`, `.F` auto-earn wallets), `KFEE` fee credits. Adapter needs a Kraken asset alias table; a `X.S`→`X` "staking transfer" pair is a non-taxable internal state change, not a trade.
  - **The CSV ledger has no on-chain txid** for deposits/withdrawals — `refid` is internal. On-chain hash enrichment comes from the API (`DepositStatus`/`WithdrawStatus` return `txid` + address, but only recent-ish entries reliably) or heuristics.
- API path (if avoiding CSV): `POST /0/private/Ledgers` — 50 entries/page via `ofs`, full history available. **Rate limit: call counter, Ledgers/history calls cost +2, others +1; max counter 15 (Starter) / 20 (Intermediate, Pro); decay 0.33/s / 0.5/s / 1/s.** Sustained ≈ one Ledgers page per ~6 s on Starter → 200k rows = 4,000 pages ≈ 6–7 h. **Verdict: CSV export for backfill, API only for incremental top-up.**

## 3. Binance.US
- Status: operating; USD services restored Feb 2025, full restoration + zero-fee spot promo announced Jan 12, 2026. 1099-DA from TY2025.
- **CSV**: "Export Statement" tool → Trade, Deposit & Withdrawal, Buy & Sell, OTC, Distribution (= staking rewards/airdrops) reports; generated async and emailed as ZIP; practical range limit ~12 months per request → loop per year. Community consensus: **the CSV ZIP is more complete than the API** for Binance-family exchanges, *except* small recurring events (convert/dust/rewards) where the read-only **Tax API key** (a special key type Binance.US issues for tax software) captures things the standard endpoints scatter.
- **API quirks (classic Binance pain)**: `GET /api/v3/myTrades` **requires a `symbol` parameter** — full trade history means iterating every pair ever traded (discover via CSV or exchangeInfo × non-zero-balance heuristics; easy to silently miss delisted pairs). Deposit/withdrawal history endpoints are 90-day-window paginated. Weight limit ~1,200/min. Withdrawal records include on-chain `txId` and address (good for matching).
- **Format quirks**: `Operation` labels like `Small assets exchange BNB` (dust conversion → many-to-one BNB trade, must be grouped into one multi-leg disposal batch by timestamp), `Distribution`, `Commission` rows; **fees often in BNB** (third currency) on spot trades; pair strings have no separator (`SHIBUSDT`) → need base/quote resolution table from exchangeInfo.

## 4. Gemini
- **XLSX is the reliable full-history path**: Account → Balances → "Exchange Transaction History" → date range → .xlsx (full history allowed). Separate **"Earn/Grow (staking) History"** XLSX — must be pulled separately or income events are missed.
- Format quirks: one sheet, `Type` (`Buy`, `Sell`, `Credit` (deposit), `Debit` (withdrawal), Earn types), `Symbol` with no separator (`BTCUSD`, plus weird ones like `GUSDUSD`); **per-asset amount/balance column groups** (`USD Amount USD`, `Trading Fee (USD) USD`, `BTC Amount BTC`, `BTC Fee (BTC) BTC`, …) — columns appear only for assets you've touched, so parse by header pattern, not position; **`Tx Hash` + `Withdrawal Destination`/`Deposit Destination` columns for on-chain transfers** (excellent for matching); a **totals row at the bottom that must be dropped**; timestamps in UTC (verify on first export — older exports used ET).
- API exists (REST, HMAC; ccxt-supported; `transfers` endpoint includes txHash) and works for incremental sync, but known holes (e.g. legacy BCH trades not importable via API) → XLSX for backfill.

## 5. KuCoin — worst full-history story; CSV mandatory
- **API is capped to trailing windows**: since Nov 2023, trade data via API limited to last **12 months** (some endpoints 6 months); pre-window history is API-inaccessible, period.
- **CSV export center** (Orders → Export): up to **1 year per file**; deposit/withdrawal export limited to **100-day chunks**; ZIP contains multiple files (Spot Orders–Filled, Deposits, Withdrawals, Funding/rewards…). Pre-2019-02-18 history only via a **support ticket**. **Timezone is selectable and defaults to UTC+8** — force UTC or record the offset, this silently breaks transfer-matching windows otherwise.
- Withdrawal/deposit CSVs include the on-chain hash and address (column names vary by era: `Hash`/`txId`). Sub-accounts and Futures are separate exports.

## 6. Bybit
- **Export Center (self-export)**: window limited — up to **2 years back**, max **6 months per export** (3 months for derivatives), **10,000 rows per file**, **5 export requests/day**. Older-than-2-years data: support ticket. Consolidated statement variant: 12 months.
- **API (v5)**: `GET /v5/execution/list` etc.; also generally capped to ~2 years, with short (~7-day) query windows per request. **API omits entire categories: trading-bot trades, copy trading, dust conversions, and many pre-UTA ("Classic" account) events** — if the account was migrated to UTA, pre-migration conversions/bonuses may be irrecoverable via API. CSV export is the reliable path.
- Quirks: derivatives fees/funding in settlement coin (USDT/USDC/inverse coin); funding payments are periodic income/expense rows; bonuses/rebates are income-like rows tax tools commonly drop.

## 7. OKX
- **CSV**: Assets → Order center → download — **3-month chunks** (many files for deep history).
- **API is actually the better full-history path here**: v5 "bills" family — `GET /api/v5/account/bills` (last 7 days), `GET /api/v5/account/bills-archive` (last 3 months), and the **async bills-history archive** (`POST /api/v5/account/bills-history-archive` apply per year/quarter, then GET to download) reaching back to ~Feb 2021 (verify exact endpoint names against current docs; added ~2023). Third-party importers commonly say "API = 3 months" because they ignore the async archive.
- Quirks: **Funding account ↔ Trading account internal transfers** appear as bill entries — they are internal, never on-chain; don't feed them to the transfer matcher as external candidates. Sub-accounts separate. Bills are ledger-style (good — maps to the double-entry schema below).

## 8. Transfer matching (CEX withdrawal ↔ on-chain deposit, and reverse)

This is the correctness linchpin: every unmatched self-transfer becomes a phantom disposal (withdrawal side) or phantom income/zero-basis lot (deposit side), and wallet-by-wallet basis (mandatory for US from Jan 1, 2025) is impossible without it.

### Evidence tiers (match in this order)
1. **Tx-hash join (deterministic).** Sources that provide the on-chain hash for withdrawals/deposits: Coinbase App API (`network.hash` + address on sends), Gemini XLSX (`Tx Hash`), Binance.US withdrawal records (`txId`), KuCoin and OKX withdrawal/deposit exports, Kraken API `WithdrawStatus`/`DepositStatus` (not the CSV ledger). Join CEX record → on-chain tx directly. **Batched-withdrawal caveat**: exchanges batch many customers' withdrawals into one tx (many outputs / internal transfers); match on `(hash, output-to-own-address, amount)` not hash alone.
2. **Address-registry join.** Build a persistent registry: (a) every CEX **deposit address** ever issued to the user (from deposit records / API `deposit addresses` endpoints) — any on-chain send from an owned wallet to a registered address is a self-transfer even with no CEX-side hash; (b) all owned wallet addresses — any CEX withdrawal whose recorded destination is an owned address is a self-transfer. Addresses are sticky: one confirmed match permanently labels the address for all past/future txs. Memo-chains (XRP/ATOM/etc. shared deposit addresses) key on `(address, memo)`.
3. **Heuristic (amount/asset/time) matching** — only for the residue:
   - Candidate filter: same canonical asset (after alias mapping — Kraken `XXBT`, wrapped/bridged variants excluded), `deposit.ts > withdrawal.ts`, window **asset-aware** (ETH/L2s minutes; BTC deposits credit after N confirmations — allow up to ~24 h; CEX timestamps are *credit* time, not broadcast time).
   - Amount rule: `0 ≤ withdrawal.amount − deposit.amount ≤ fee_bound`, where fee_bound = known flat CEX withdrawal fee for that asset (Binance-style fees are deducted from the sent amount, so on-chain amount = requested − fee) or network-fee estimate + small bps tolerance for CSV rounding. Note the Koinly-documented failure: **CSV-rounded deposits can exceed the withdrawal** — allow a tiny negative epsilon.
   - **Global assignment, not greedy first-match.** Score candidates (time delta, amount delta, address evidence) and solve one-to-one assignment (Hungarian or score-sorted greedy with mutual-exclusion). This is exactly where commercial tools fail: Koinly's documented "hopping" bug (1 ETH moved A→B→C gets cross-paired, e.g. Coinbase-withdrawal matched to Binance-deposit, stranding the middle wallet); CoinTracker mispairs when timestamps drift (CSV timezone bugs — KuCoin UTC+8 default is a real instance) or amounts are rounded.
4. **Manual-review queue** for the rest, with the UI showing top-3 scored candidates. Never silently classify.

### Semantics after matching
- Matched pair → single `transfer` linking withdrawal-entry and deposit-entry; **lots move wallet→wallet with basis and holding period intact**. Amount delta = transfer fee: network fee spent from the moved asset is itself a disposal of that fee amount at FMV (configurable: disposal vs. add-to-basis; disposal is the conservative/defensible default).
- **Unmatched deposit from a third party** = not a transfer: classification queue → income (FMV basis at receipt), gift (carryover basis + holding period, needs donor info), payment, or airdrop. Default-suggest via counterparty address labels (known distributor contracts etc.). An unmatched deposit must never default to zero-basis-disposal-later silently.
- **Unmatched withdrawal** = flag; likely a missing wallet import (the #1 root cause per every tax-tool failure analysis) — prompt to add the wallet rather than booking a disposal.
- **CEX-internal "sends"** (Coinbase email sends, OKX funding↔trading, Kraken spot↔futures, sub-account moves): no on-chain tx exists; detect by exchange-specific markers and match internally or mark as intra-account.
- **CEX trade fees in a third currency** (BNB, KCS, KFEE, Kraken fee credits): the fee is its own disposal of the fee asset — schema must carry `fee_asset` independent of the pair.

## 9. Normalized ingestion schema (what every adapter maps into)

Kraken's ledger and OKX's bills prove the right shape: **double-entry ledger entries first, higher-level events second** (dali-rp2's `InTransaction`/`OutTransaction`/`IntraTransaction` is the same idea one level up).

```
raw_records(id, source_account_id, adapter, import_batch_id, raw_json/csv_row, hash_of_row)   -- immutable, dedup on content hash
entries(id, account_id, ts_utc, asset_canonical, asset_raw, amount /*signed*/, 
        entry_type, -- trade_leg|fee|deposit|withdrawal|reward_income|interest|airdrop|rebate|internal_transfer|dust_leg|funding|adjustment
        external_ref /*exchange txid/refid/trade_id*/, group_ref /*joins legs of one event*/,
        tx_hash NULL, address NULL, memo NULL, raw_record_id)
events(id, kind /*trade|convert|transfer|income|.../, ts_utc)          -- N entries per event via group_ref
transfer_links(withdrawal_entry_id, deposit_entry_id, method /*hash|address|heuristic|manual*/, score, fee_amount)
accounts(id, kind /*cex|wallet*/, venue, label, ...); address_registry(address, memo, owner_account_id, evidence, first_seen)
```
Rules: amounts as integer base units or DECIMAL strings (never floats); keep `asset_raw` + canonical mapping table (Kraken aliases, staking suffixes, bridged variants); all timestamps normalized to UTC **at adapter boundary with the source timezone recorded**; adapters are pure functions `raw_record → entries[]` so re-runs are idempotent.

## 10. Libraries / prior art
- **ccxt** (MIT, TS + Python, very mature, weekly releases): unified `fetchMyTrades`, `fetchDeposits`, `fetchWithdrawals`, `fetchLedger`, built-in per-exchange rate limiter and `paginate` helpers; supports `coinbase` (Advanced Trade), `kraken`, `binanceus`, `gemini`, `kucoin`, `bybit`, `okx`. Best-in-class for the *incremental API sync* layer; it cannot fix per-exchange history caps, and its unified ledger types are lossy — keep raw payloads.
- **dali-rp2 / rp2** (eprbell, Apache-2.0, Python): plugin architecture (CSV + CCXT REST loaders) producing In/Out/Intra transactions for a FIFO/LIFO/HIFO calculator — the closest open-source prior art for the adapter + transfer-link model; worth reading, not necessarily adopting.
- **rotki** (AGPL, Python/local-first): mature exchange adapters + self-transfer detection; good reference for per-exchange quirk handling.
- Commercial behavior references: Koinly's transfer-merge rules and failure modes are publicly documented in their help center (same-asset + time + fee-tolerance merge; hopping mis-merge; timezone/rounding failures) — replicate the rules, fix the assignment algorithm.

## Sources
- [Coinbase Advanced Trade docs/overview](https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/overview) · [rate limits (30 rps private)](https://docs.cloud.coinbase.com/advanced-trade/docs/rest-api-rate-limits) · [List Orders/fills pagination](https://docs.cdp.coinbase.com/api-reference/advanced-trade-api/rest-api/orders/list-orders) · [Coinbase App changelog (CDP key migration, v2 transactions update)](https://docs.cdp.coinbase.com/coinbase-app/introduction/changelog) · [key permissions](https://docs.cdp.coinbase.com/api-reference/advanced-trade-api/rest-api/data-api/get-api-key-permissions)
- [Coinbase Pro statements (Bitwave guide)](https://www.bitwave.io/blog/how-to-download-coinbase-pro-transaction-history-for-taxes) · [CoinTracker Coinbase Pro](https://support.cointracker.io/hc/en-us/articles/4413049688465-How-to-track-Coinbase-Pro-transactions) · [Coinbase CSV format guides](https://cryptotaxiq.com/crypto-tax/exchanges/coinbase/), [Cryptique](https://cryptiquetax.com/resources/coinbase-export), [CoinLedger/Coinpanda Coinbase](https://coinpanda.io/integrations/coinbase/)
- [Kraken ledger fields](https://support.kraken.com/articles/360001169383-how-to-interpret-ledger-history-fields) · [document center export](https://support.kraken.com/articles/document-center) · [API rate limits](https://support.kraken.com/articles/206548367-what-are-the-api-rate-limits-) · [Spot REST rate limits](https://docs.kraken.com/api/docs/guides/spot-rest-ratelimits/)
- [Binance.US export/help](https://support.binance.us/en/articles/9842967-how-to-download-your-transaction-history-or-tax-report) · [USD services restored](https://blog.binance.us/usd-services-return/) · [2026 restoration](https://blockchainreporter.net/binance-us-restores-usd-services-and-launches-zero-fee-trading-in-2026/)
- [Gemini transaction history](https://support.gemini.com/hc/en-us/articles/209113526-How-can-I-view-my-transaction-history) · [gemini-turbotax parser](https://github.com/impredicative/gemini-turbotax)
- [KuCoin export guide](https://www.kucoin.com/support/14047696578841) · [KuCoin API 12-month cap (Divly)](https://divly.com/en/wallets-and-exchanges/KuCoin) · [deposit/withdrawal 100-day export](https://www.kucoin.com/support/900007152823)
- [Bybit self-export limits](https://www.bybit.com/en/help-center/article/How-to-Self-Export-Account-Data) · [Bybit API gaps (Cryptact)](https://support.cryptact.com/hc/en-us/articles/4416524143897-Our-Support-Status-for-Bybit)
- [OKX import restrictions (CoinTracking)](https://cointracking.freshdesk.com/en/support/solutions/articles/29000040148-okx-import-restrictions) · [OKX via Koinly](https://koinly.io/integrations/okex/)
- [Koinly transfer handling](https://support.koinly.io/en/articles/9490024-how-koinly-handles-transfers-between-your-own-wallets) · [Koinly transfer failures](https://support.koinly.io/en/articles/9490066-transfers-between-my-own-wallets-are-showing-gains-or-losses) · [CoinTracker send-fix](https://support.cointracker.com/hc/en-us/articles/4413071374481-How-to-fix-transfers-marked-as-Send-transactions) · [Camuso CPA on tool failures](https://camusocpa.com/why-crypto-tax-software-fails-with-historical-portfolios/)
- [dali-rp2](https://github.com/eprbell/dali-rp2) · [dali-rp2 dev docs (plugin/transaction model)](https://github.com/eprbell/dali-rp2/blob/main/README.dev.md)

## Recommendations

1. **Backfill via CSV/exports, incremental sync via API — per exchange, not one strategy.** Concretely: Coinbase = App API (v2) + Advanced Trade fills API for everything (rate limits are generous) plus one-time Coinbase Pro Account+Fills statements; Kraken = one full-range Ledgers CSV + Trades CSV (backfill) + `Ledgers` API for top-up; Binance.US = yearly Export Statement ZIPs + read-only Tax API key for incremental; Gemini = full-history XLSX (+ Earn XLSX) + API top-up; KuCoin = CSV export center (1-yr chunks, 100-day D/W chunks, support ticket for pre-2019), API only for trailing 12 months; Bybit = Export Center CSVs (accept the 2-yr wall; ticket for older); OKX = async bills-history-archive API for deep history, `bills-archive` for recency.
2. **Model everything as double-entry ledger entries** (schema in §9), Kraken-style, with raw rows stored immutably and content-hash dedup. CEX adapters and on-chain adapters emit the same `entries` shape; trades/converts/dust-batches are `events` grouping legs; `fee_asset` independent of pair from day one (BNB/KCS/KFEE fees).
3. **Build the transfer matcher as a three-tier evidence pipeline** (hash join → address registry → scored global assignment with asset-aware time windows and fee-bounded amount deltas), with mutual-exclusion assignment instead of greedy matching — this single design choice avoids the documented Koinly/CoinTracker failure modes (hopping, rounding, timezone drift). Persist the address registry; it compounds in value.
4. **Never auto-classify residue**: unmatched deposits → income/gift review queue; unmatched withdrawals → "missing wallet?" alert. Surface both prominently in the dashboard; unmatched count is the pipeline's primary health metric.
5. **Normalize timezone and asset aliases at the adapter boundary** (KuCoin UTC+8, Kraken XXBT/`.S` suffixes, no-separator pairs on Binance/Gemini) — these are the three quirk classes that actually corrupt matching.
6. **Do the manual exports NOW.** Bybit's 2-year window and KuCoin's 12-month API cap mean history is actively rotting; Coinbase Pro statements and Kraken full-ledger CSVs are stable but should be archived once into the repo's data directory. Treat every downloaded file as an immutable input artifact.
7. Use **ccxt** for the incremental API layer (it covers all seven exchanges and handles rate limiting), but write per-exchange CSV parsers by hand and keep raw payloads — study **dali-rp2** and **rotki** adapters for quirk lists before writing each one.