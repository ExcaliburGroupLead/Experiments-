# Pricing Engine Research Notes — Execution-Price Derivation + Fallback Oracle Ladder
*(researched 2026-08-20; all tiers/limits verified via web where possible — sources at end)*

---

## 1. Primary: execution-price derivation from the transaction itself

### 1.1 Formal model

Every priced event reduces to a **trade record**:

```
TradeEvent {
  ts, chain, tx_hash,
  legs_out: [(asset, qty)],   // what left the user's wallet(s), net
  legs_in:  [(asset, qty)],   // what arrived, net
  internal_hops: [(asset_a, qty_a, asset_b, qty_b, pool_id)],  // decoded from ALL logs
  fee_native: qty             // gas, in chain-native asset
}
```

For a simple swap (1 leg out, 1 leg in): **implied pair price** `p(A/B) = qty_B / qty_A`. This is the *actual* execution price including slippage, MEV, aggregator fees — which is exactly what the IRS cares about (proceeds actually received / cost actually paid). No external oracle can beat it.

**USD anchoring rule.** Define an anchor hierarchy per timestamp `t`:

| Tier | Assets | USD source | Confidence |
|---|---|---|---|
| A0 | USDC, USDT, DAI, FDUSD, PYUSD, + chain-native variants (USDbC, USDC.e…) | assume 1.000 **with depeg guard** (§1.6) | 1.00 |
| A1 | ETH/WETH, BTC/WBTC/cbBTC, SOL/wSOL, BNB, POL/MATIC, AVAX | local 1-minute CEX kline DB (§2) | 0.99 |
| A2 | any token with an execution-derived or fallback price observation within staleness window τ | propagation (§1.4) | decayed |

If either leg of a swap is A0/A1 at minute `t`: both legs get USD prices — `usd(B,t) = qty_A × usd(A,t) / qty_B`. **Persist this as a first-class price observation** (`method='execution'`) so it can anchor later trades.

### 1.2 Multi-hop swaps and aggregator partial fills

- **Multi-hop through a router** (A→WETH→B in one tx): the user's *net* flows (A out, B in) define the taxable trade. But the intermediate WETH amount is visible in the tx logs — **decode all `Swap`/`Transfer` events, not just user-net deltas**, and harvest each hop as a price observation. Critically, this means most "memecoin→memecoin" swaps are *not* anchor-less: aggregators (1inch, 0x, Jupiter, Uniswap Universal Router) almost always route through WETH/SOL/USDC internally, so the anchor leg exists inside the tx.
- **Aggregator partial fills across pools** (0x/1inch split routes, Jupiter multi-AMM routes): the sum of fills equals the user's net in/out; the implied net price is automatically the volume-weighted average of the fills. Use **net wallet deltas as the authoritative amounts** (balance-diff or Transfer-event netting per tx), and treat per-pool fill events only as extra observations. This also makes MEV sandwiches, bot fees (Banana Gun/Maestro take fee in native), and fee-on-transfer tokens come out correct — you price what actually hit the wallet.
- **pump.fun bonding-curve trades**: always vs SOL → natively anchored by A1. Same for Raydium/PumpSwap after graduation.
- **LP add/remove**: not a swap; value each leg independently at `t`; LP token FMV = Σ underlying legs (this itself becomes a price observation for the LP token). Perps: realized PnL/funding are flows in the settlement asset (usually USDC) — price that asset.
- **Gas**: price `fee_native` via A1 kline at `t`; add to basis of acquisitions / subtract from proceeds per disposal (configurable policy).

### 1.3 Two-sided pricing for tax

A crypto-to-crypto swap needs FMV of the property received. Execution derivation sets **FMV(received) = FMV(given) at execution** through the anchor — internally consistent, audit-defensible ("valued at actual on-chain execution against USDC at minute X, tx hash Y"). Record `price_source = tx_hash` in the lot audit trail.

### 1.4 Propagation: anchoring a day's chain of trades

Model the day as a **time-stamped ratio graph**: nodes = assets, edge for each swap/hop `r(A,B,t)`. Anchor nodes get USD from A0/A1. Then:

- **Forward pass** (chronological): when a swap has one leg priced (anchor or prior observation within staleness window τ), price the other leg; `confidence = conf(source) × hop_decay × exp(-Δt/τ)`. Suggested: `hop_decay = 0.95`, τ = 30–60 min for memecoins (they move fast), 6–24 h for liquid alts.
- **Backward pass**: re-run in reverse so a later anchored trade prices an earlier unanchored one in the same cluster (memeA→memeB at 10:00, memeB→USDC at 10:20 ⇒ memeB priced at 10:20 anchors the 10:00 trade backward with decay).
- **Path selection**: when multiple paths price the same (asset,t), take max-confidence; store all candidates for the audit trail. This is structurally the same "confidence" model DefiLlama uses internally, so the semantics compose with their API's `confidence` field.

### 1.5 Tokens *never* touched by a stable/major leg

Escalation ladder (each step logged in the audit trail):

1. **Decode internal hops** — as noted, aggregator routes usually contain a hidden anchor leg. This resolves the large majority.
2. **Pool counterparty recursion**: a direct A/B pool swap prices A in units of B; recurse on B (bounded depth ~3).
3. **Pool reserves at block** (optional, needs archive RPC): `eth_call` reserves at the tx block for the token's deepest WETH/USDC pool → spot price. Free via public archive-ish RPCs (Llama RPC, PublicNode, Alchemy free tier) but expensive at scale — use surgically.
4. **GeckoTerminal pool OHLCV** at the tx minute (§3, L3).
5. **DefiLlama historical** (§3, L2), accept `confidence ≥ 0.5`.
6. **Stale propagation**: last known propagated price, flagged `stale=true` with age.
7. **Unpriceable**: mark trade `unpriced`; set FMV(received)=FMV(given) if either side ever resolves; else queue for manual review in the dashboard. Expect this to be <<1% of trades — genuinely isolated meme-to-meme clusters that never touch an anchor and have no indexed pool are rare.

### 1.6 Stablecoin depeg guard

Don't blindly hardcode 1.000. Keep a daily (and, for known depeg windows, minute) USD series for USDT/USDC/DAI from Coinbase/Kraken/Binance klines (`USDT-USD`, `USDC-USD` products exist on Coinbase Exchange). Policy: use 1.000 when `|p−1| ≤ 0.5%`, else the actual print (matters for USDC 2023-03-10..13 ($0.87 low), UST 2022-05). Cheap insurance, big audit-correctness win.

---

## 2. Anchor kline database for majors (build once, locally)

**Binance public data dump — `data.binance.vision`** (verified live): free, no auth, no rate limit — a public S3 bucket of zipped CSVs, monthly & daily files, all intervals incl. **1m**: `https://data.binance.vision/data/spot/monthly/klines/{SYMBOL}/1m/{SYMBOL}-1m-{YYYY-MM}.zip`, each with a `.CHECKSUM`. Backfill ETHUSDT, BTCUSDT, SOLUSDT, BNBUSDT, AVAXUSDT, POLUSDT/MATICUSDT, plus USDCUSDT etc. ~10 symbols × ~84 months ≈ 840 downloads, done in minutes; ~34M 1-minute rows ≈ 200–400 MB in DuckDB/Parquet. This is the whole A1 anchor problem solved for $0 with zero rate-limit exposure.

**Fallback/cross-check: Coinbase Exchange API** `GET /products/{id}/candles` — granularities {60, 300, 900, 3600, 21600, 86400}s, **max 300 candles/request**, public rate limit ~3 rps sustained / 10 rps burst (docs vary 3–10). One symbol-month of 1m = 144 requests. Use for USD-native prints (`ETH-USD`, `USDT-USD`, `USDC-USD`) and if binance.vision is geo-annoying. Kraken OHLC is another free cross-check but only returns the most recent 720 candles per interval — useless for deep backfill.

**Fiat (if any non-USD)**: FRED API (free key, generous limits) or `frankfurter.app` (free, keyless, ECB daily reference rates). Yahoo via `yfinance` is unofficial/fragile — don't build on it.

---

## 3. Fallback oracle ladder (external APIs, verified Aug 2026)

### L2 — DefiLlama Coins API (`coins.llama.fi`) — primary external fallback
- **Free, no key.** Endpoints: `GET /prices/current/{coins}`, `GET /prices/historical/{timestamp}/{coins}`, `POST /batchHistorical` (multiple timestamps per coin per call), `GET /chart/{coins}` (series), `GET /prices/first/{coins}` (launch price — useful for airdrop FMV), `GET /block/{chain}/{ts}`.
- Coin IDs: `{chain}:{address}` (e.g. `ethereum:0xdac1…`, `solana:So111…`) or `coingecko:{id}` — covers all your EVM chains + Solana in one API.
- Comma-batched coins per call (practical batch ~30–100, URL-length bound; `batchHistorical` is the bulk workhorse). `searchWidth` window (default ~4–6 h) returns nearest stored price; treat results as **hour-grade, not minute-grade**. Response includes `confidence` — gate at ≥ 0.5, keep the value in the audit trail.
- **Rate limit ~500 req / 5 min (~100/min) free**; Pro is $300/mo (1M calls/mo, 1000/min) — you should not need it.
- Coverage caveat: CoinGecko-listed tokens + adapter-priced tokens (LP tokens, vault shares — a hidden gem for pricing LP/receipt tokens). **Long-tail pump.fun/low-cap memecoins are often missing or low-confidence** → that's what L3 is for.

### L3 — GeckoTerminal API (`api.geckoterminal.com/api/v2`) — memecoin/pool workhorse
- **Free, 30 calls/min** (higher via a paid CoinGecko key through the CoinGecko `/onchain` mirror endpoints).
- `GET /networks/{network}/pools/{pool}/ohlcv/{timeframe}` — timeframes **day / hour / minute**, aggregates (1m,5m,15m; 1h,4h,12h; 1d), **limit ≤ 1000 candles/req, default 100**, `before_timestamp` pagination, **max 6-month window per call** (page back for older). Pool discovery: `GET /networks/{net}/tokens/{addr}/pools` (top pools by liquidity). ~200 networks incl. all your EVM chains + Solana; covers pump.fun-graduated pools.
- This gives **free per-pool minute candles for exactly the low-caps commercial software misprices**. One tx-minute lookup = 1 pool-discovery call (cacheable per token) + 1 OHLCV call.

### L4 — Solana specialists (rarely needed — execution derivation covers SOL-leg trades natively)
- **Birdeye Data Services**: free "Standard" tier = **30,000 CU/month**, ~1 rps; historical price + OHLCV endpoints cost multiple CUs each → budget for only a few thousand lookups/mo. Use surgically for Solana tokens GT misses.
- **SolanaTracker Data API**: free tier ~10k req/mo (some pages say 2.5k @ 3 rps; paid from €14.99/mo); strong pump.fun coverage (bonding curve, trades, OHLC).
- **Jupiter Price API**: current prices only — useless for historical; skip.

### L5 — CoinGecko Demo (coin-level) — metadata + recent daily only
- Free Demo key: **10,000 calls/mo, ~30 calls/min** (marketing says 100/min; docs/support say 30 — plan for 30), and the killer restriction: **historical endpoints limited to the past 365 days** on free. `market_chart` auto-granularity: 1 d→5-min, 2–90 d→hourly, >90 d→daily. Use for: token metadata/id mapping, current prices, sanity checks — **not** deep history.
- Paid escape hatch: **Analyst $129/mo — 500k credits, 500/min, full-depth history + hourly data + onchain (GeckoTerminal) endpoints at higher limits**. Renting this for ONE month during the initial 200k-tx backfill is the single best paid option if free ladders prove too slow; cancel after.

### L6 — Alchemy Prices API
- Free with any Alchemy account; historical prices **by contract address** — but only ~10k+ major/mid-cap tokens across ~15 chains. Mid-cap fallback only; won't know your memecoins.

### Non-options / discovery-only
- **DexScreener API**: free, **no historical OHLCV publicly** — pairs/search/token-pools endpoints only (300 req/min; profiles/boosts 60 req/min). Use for token→pool discovery and current liquidity metadata, not pricing.
- **CryptoCompare (now CoinDesk Data API)**: has free minute data but 7-day minute retention on free; not worth a slot. Kaiko/Amberdata/Codex(Defined): paid, overkill.

### Rate-limit math for the backfill

Key insight first: **200k transactions ≠ 200k API lookups.** Execution derivation + propagation prices all swap legs locally; majors come from the local kline DB. External lookups are only needed for: income-event FMV, deposits/withdrawals needing FMV, unpriced clusters, opening lots. After dedup to (token, hour) buckets, expect **~10–40k external lookups**, one-time, then cached forever.

| Source | Free limit | Effective throughput | 20k lookups takes |
|---|---|---|---|
| binance.vision bulk | none | ~unlimited | n/a (bulk, minutes) |
| DefiLlama `/batchHistorical` | ~500 req/5min | ≥20 (coin,ts) pairs/req → ~2,000 lookups/min | **~10–20 min** |
| GeckoTerminal OHLCV | 30 req/min | 1 pool-minute-window/req (1000 candles ≈ 16 h of 1m) | 5k pool-day fetches ≈ **~3 h** |
| CoinGecko Demo | 10k/mo, 30/min | 10k/month hard cap | don't lean on it |
| Birdeye free | 30k CU/mo | few k lookups/mo | Solana overflow only |
| Coinbase candles | ~3–10 rps | 300 candles/req | cross-checks only |

Conclusion: the whole historical backfill fits in **one overnight run on $0**, provided lookups are deduped and cached. The only realistic paid spend is one month of CoinGecko Analyst ($129) if long-tail coverage gaps get annoying.

---

## 4. Local caching schema (SQLite/DuckDB)

Granularity policy: **minute** for anchors + execution-derived; **hour** for DefiLlama-sourced; **pool-candles as fetched** (1m/1h/1d); resolution function tries finer→coarser buckets before hitting the network.

```sql
-- canonical asset identity; wrapped/bridged variants alias to a price series
CREATE TABLE asset (asset_id INTEGER PRIMARY KEY, chain TEXT, address TEXT, symbol TEXT, decimals INT,
                    UNIQUE(chain, address));
CREATE TABLE asset_price_alias (asset_id INT, price_series_asset_id INT);  -- WETH→ETH, USDbC→USDC

-- A1 anchor klines (bulk-loaded; DuckDB/Parquet partitioned by symbol-month)
CREATE TABLE kline_1m (symbol TEXT, ts INT, open REAL, high REAL, low REAL, close REAL, volume REAL,
                       source TEXT, PRIMARY KEY(symbol, ts));

-- every price we ever derive or fetch is an observation (append-only = audit trail)
CREATE TABLE price_observation (
  asset_id INT, ts INT, price_usd REAL, confidence REAL,
  method TEXT,           -- 'execution' | 'propagated' | 'kline' | 'defillama' | 'geckoterminal' | 'birdeye' | 'manual'
  source_ref TEXT,       -- tx_hash | pool_address | api url
  hop_depth INT, stale BOOLEAN, created_at INT,
  PRIMARY KEY(asset_id, ts, method, source_ref));

-- fetched pool candles (GT/Birdeye), cached forever
CREATE TABLE pool_candles (network TEXT, pool TEXT, timeframe TEXT, ts INT,
                           o REAL, h REAL, l REAL, c REAL, v REAL, fetched_at INT,
                           PRIMARY KEY(network, pool, timeframe, ts));
CREATE TABLE token_pool (asset_id INT, network TEXT, pool TEXT, dex TEXT, liquidity_usd REAL, rank INT);

-- resolved answer per (asset, bucket) — what the tax engine actually reads
CREATE TABLE price_resolved (asset_id INT, bucket_ts INT, bucket TEXT,  -- 'minute'|'hour'|'day'
                             price_usd REAL, confidence REAL, method TEXT, source_ref TEXT,
                             PRIMARY KEY(asset_id, bucket_ts, bucket));

-- negative cache: never re-ask a source for data it doesn't have
CREATE TABLE price_miss (asset_id INT, source TEXT, ts_from INT, ts_to INT, checked_at INT);
```

`price_resolved.source_ref` flows into the lot-level audit trail → every 8949 line can cite *how* its price was determined (tx hash for execution prices — the killer feature made visible).

---

## 5. FMV at receipt (income events) and NFTs

- **Staking/lending/airdrop income**: FMV at receipt via the same resolver — execution observations first (the reward token often trades that day in your own wallet), then kline/DefiLlama/GT at the receipt hour. For continuous drip rewards (rebasing, per-block interest), batch to daily FMV at day-close — document the convention once, apply consistently. `GET coins.llama.fi/prices/first/{coin}` helps sanity-check "was this token even worth anything at receipt" for airdrops.
- **NFTs — execution principle again**: marketplace fills (Seaport `OrderFulfilled`, Blur, Magic Eden, Tensor) carry the payment leg in the tx → price sales/purchases from the tx itself + A1 anchor for the ETH/SOL leg. Mint cost = mint price + gas. This covers ~95% of NFT events with zero external API.
- **NFT FMV fallback landscape has collapsed**: Reservoir API sunset 2025-10-15; SimpleHash sunset March 2025 (Phantom acquisition). Remaining free-ish: **OpenSea API v2** (free key; historical sale events per collection), **Alchemy NFT API** (floor price = current-only; sales history endpoints; free CU tier), Magic Eden API for Solana. Practical policy for airdropped/NFT-to-NFT FMV: nearest same-collection sale around the event time (OpenSea events), else flag for manual valuation; value spam-airdrop NFTs at $0 (defensible: no market) with a review flag.

---

## Recommendations

1. **Build execution-first, oracle-last.** Pipeline order per tx: net wallet deltas → decode all internal hops → anchor via A0/A1 → forward+backward propagation over the day's ratio graph. Target: >90% of swap legs priced with `method='execution'|'propagated'` and zero API calls. This is the product's moat; the fallback ladder is plumbing.
2. **Bulk-load Binance Vision 1m klines** for ~10 anchor symbols into DuckDB/Parquet on day one (~<0.5 GB, no rate limits). Add Coinbase `USDT-USD`/`USDC-USD` daily series for the depeg guard. Never call a network API for ETH/SOL/BTC/BNB prices again.
3. **Fallback ladder, in order**: (L2) DefiLlama `coins.llama.fi` batched historical, gate `confidence ≥ 0.5` — free, batchable, all your chains, one ID scheme; (L3) GeckoTerminal pool OHLCV for memecoins DefiLlama misses — 30/min is fine because everything is cached-once; (L4) Birdeye/SolanaTracker only for Solana stragglers; (L5) CoinGecko Demo for metadata/ID-mapping only (365-day history limit makes it useless for backfill). DexScreener = pool discovery only, no historical data.
4. **Dedupe then fetch**: resolve to (token, hour) buckets before any API call; with `batchHistorical` batching, the entire external backfill for 200k txs is an overnight $0 job. Keep a **negative cache** so re-runs cost nothing.
5. **Budget escape hatch**: if long-tail coverage frustrates, rent **CoinGecko Analyst for one month ($129)** during the initial backfill (full history depth + hourly + higher onchain limits), then cancel. Skip DefiLlama Pro ($300/mo) — the free tier's limits are sufficient at your scale.
6. **Persist every price as an append-only `price_observation` with `method`, `confidence`, `source_ref`** and surface it per-lot in the dashboard/8949 audit trail — "priced from your own tx `0xabc…` vs USDC" is exactly the credibility commercial tools lack.
7. **Policies to hardcode now**: stable depeg guard at ±0.5%; propagation staleness τ = 30–60 min (memecoins) / 24 h (liquid); hop decay 0.95; unpriceable trades set FMV(received)=FMV(given) with review flag; spam NFT airdrops FMV $0 flagged; income FMV convention = receipt-hour (drip income = day-close).
8. **NFTs**: price from marketplace fill events in the tx; OpenSea API v2 + Alchemy NFT API as the only surviving free fallbacks (Reservoir and SimpleHash are dead) — design the NFT path so external FMV lookup is the rare exception.

## Sources
- [DefiLlama Coin Prices API docs](https://docs.llama.fi/coin-prices-api) · [DefiLlama Pro pricing](https://docs.llama.fi/pro-api) · [DefiLlama API skill summary](https://raw.githubusercontent.com/NeverSight/skills_feed/refs/heads/main/data/skills-md/agiprolabs/claude-trading-skills/defillama-api/SKILL.md)
- [CoinGecko API pricing](https://www.coingecko.com/en/api/pricing) · [CoinGecko public-plan rate limit](https://support.coingecko.com/hc/en-us/articles/4538771776153-What-is-the-rate-limit-for-CoinGecko-API-public-plan) · [365-day free-tier history limit (GitHub issue)](https://github.com/portfolio-performance/portfolio/issues/3896) · [historical granularity](https://support.coingecko.com/hc/en-us/articles/4538747001881-What-granularity-do-you-support-for-historical-data)
- [GeckoTerminal API docs/FAQ](https://apiguide.geckoterminal.com/faq) · [CoinGecko onchain pool OHLCV reference](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)
- [Birdeye pricing](https://docs.birdeye.so/docs/pricing) · [Birdeye rate limiting](https://docs.birdeye.so/docs/rate-limiting) · [Birdeye compute-unit costs](https://docs.birdeye.so/docs/compute-unit-cost)
- [DexScreener API reference](https://docs.dexscreener.com/api/reference)
- [Binance public data (data.binance.vision)](https://github.com/binance/binance-public-data) · [Binance Vision bucket](https://data.binance.vision/)
- [Coinbase Exchange get-product-candles](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles)
- [Reservoir sunset announcement](https://x.com/reservoir0x/status/1912207186941313091) · [Reservoir/SimpleHash shutdown coverage](https://crypto.news/reservoir-infra-provider-for-coinbase-and-metamask-shuts-down-nft-services/) · [NFT API landscape 2025](https://nftpricefloor.com/blog/top-nft-api-2025)
- [Alchemy Prices API — historical by address](https://www.alchemy.com/docs/data/prices-api/prices-api-endpoints/prices-api-endpoints/get-historical-token-prices) · [Alchemy Prices API launch](https://www.alchemy.com/blog/prices-api)
- [SolanaTracker Data API](https://www.solanatracker.io/data-api) · [SolanaTracker pump.fun API](https://www.solanatracker.io/pumpfun-api)