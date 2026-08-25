# Solana Full-History Ingestion + Swap Parsing — Research Notes (Aug 2026)

## 1. Landscape summary

| Source | What it gives | Free tier (verified Aug 2026) | Verdict for this project |
|---|---|---|---|
| **Helius RPC** (standard) | `getSignaturesForAddress`, `getTransaction`, archival to genesis on ALL plans (incl. free) | 1M credits/mo, 10 RPS; archival calls = **1 credit each** | **Primary ingestion path.** 200k txns ≈ ~205k credits ≈ one free month |
| **Helius `getTransactionsForAddress` (gTFA)** | Helius-exclusive RPC: up to 1,000 full txns/call, time/slot filters, and a `tokenAccounts: none\|balanceChanged\|all` filter that pulls the wallet's ATA history server-side | **Paid only** (Developer $49/mo+); ~10 credits base, metered by results | **Best-value shortcut** — one month of $49 solves the ATA-enumeration problem outright |
| **Helius Enhanced Transactions API** | Parsed/human-readable txns: `POST /v0/transactions` (100 credits/call, 100 sigs) and `GET /v0/addresses/{addr}/transactions` (~110 credits, 100 txns/page) | Included in free credits | **Deprecated/maintenance mode** — no new parsers (PumpSwap-era programs come back `UNKNOWN`). Use only as a labeling assist, not as ground truth |
| **Solscan Pro API v2** | Account activities, DeFi activities, transfers; every v2 endpoint = flat 100 CU | No meaningful free tier; pricing sales-gated, community pegs it at **~$199–200/mo** | Skip. Great explorer, bad value vs Helius for bulk backfill |
| **Shyft** | REST parsed tx history (max 100 tx/call, `tx_num`, `before_tx_signature` paging), gRPC (Yellowstone) streams, open-source parsers for Raydium/Jupiter/Meteora/pump.fun/PumpSwap | Free API key, ~10 RPS, "unlimited credits"; **parsed history depth limited to ~3–4 days** on some endpoints | Not for backfill. **Steal their parser code** (open-source) and optionally use gRPC for go-forward live tracking |
| **SolanaFM** | Explorer API incl. transfers CSV endpoint | $0 tier ~10 RPS (transfers CSV capped at 1 RPS); dev portal has had multi-month DNS/availability problems | Unreliable; skip |
| **Flipside** | Was: free SQL over decoded Solana tables | **Studio/Dashboards/API/SDK deprecated June 20, 2025**; pivoted to "FlipsideAI" | Dead for this use case |
| Public RPC (`api.mainnet-beta.solana.com`) | Standard RPC | ~100 req/10s per IP, no SLA, archival not guaranteed | Emergency fallback only |
| Others | Alchemy Solana free: 30M CU/mo, claims fast archival; Chainstack free 3M req/mo/25 RPS; Syndica free ~10M req/mo | — | Good **secondary keys to parallelize the backfill** for $0 |

## 2. The correct ingestion architecture (raw-first, parse locally)

Do NOT depend on any vendor's "parsed" output as ground truth. Fetch **raw transactions with `maxSupportedTransactionVersion: 0` and `encoding: jsonParsed`**, store them verbatim (compressed JSON in SQLite/DuckDB), and run your own deterministic parser over `meta.preTokenBalances/postTokenBalances` + `meta.preBalances/postBalances`. Raw-first means re-parsing is free forever; vendor-parsed-first means re-fetching 200k txns every time a bug is found.

### 2.1 Signature discovery — the ATA problem (the #1 correctness trap)
`getSignaturesForAddress(wallet)` only returns txns whose **account keys include the wallet address**. SPL token activity lives on the wallet's token accounts (usually ATAs), which are *separate addresses*. Incoming transfers/airdrops where the sender funded the ATA never reference the owner wallet → **missed entirely** if you only scan the main address.

Closure algorithm (free-tier version):
1. Seed set = wallet address.
2. `getTokenAccountsByOwner(wallet)` for BOTH `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` (SPL Token) and `TokenzQd...` (Token-2022) → all currently-open token accounts.
3. Fetch full signature history for every address in the set (`getSignaturesForAddress`, 1,000 sigs/page, paginate with `before`).
4. Fetch each tx; every tx's `preTokenBalances/postTokenBalances` entries carry an `owner` field — harvest every token-account pubkey whose owner is the wallet (this recovers **closed** ATAs). Also derive canonical ATA addresses for every mint ever seen (deterministic PDA of owner+mint) and probe them.
5. Add new token accounts to the set; repeat 3–5 to fixed point. Dedupe signatures (one tx often appears under wallet + several ATAs).

Paid shortcut: **Helius gTFA with `tokenAccounts: "all"` (or `balanceChanged`)** does this server-side, 1,000 full txns per call with a `paginationToken`. Known caveat: the token-account `owner` metadata Helius indexes for this filter starts ~slot 111,491,819 (~Dec 2021/2022) — for older activity you still need the manual closure loop. Also cannot mix time-based and slot-based filters in one request.

Heavy pump.fun traders routinely have **hundreds to thousands of ATAs** — the closure loop is thousands of extra `getSignaturesForAddress` calls (1 credit each, negligible) but real wall-clock time at 10 RPS. Budget for it or buy one gTFA month.

### 2.2 Fetch
- `getTransaction(sig, {maxSupportedTransactionVersion: 0})` per signature; 1 credit on Helius, archival to genesis on the free plan. JSON-RPC batching of archival calls is limited (~10/batch) — throttle to plan RPS.
- 200k txns @ 10 RPS ≈ 5.5 hours single-key; parallelize across Helius free + Alchemy free + Chainstack free keys to cut to ~1–2h.
- Store: signature (PK), slot, blockTime, raw JSON (zstd), error flag. **Keep failed txns** (fees still spent; and bot spam is heavy in this niche) but exclude from swap parsing.

## 3. Swap-leg extraction — pre/post balances as ground truth

For every tx, compute per-(owner, mint) deltas:
- SPL legs: `postTokenBalances − preTokenBalances` matched on `accountIndex`, using the embedded `owner` + `mint` + `uiTokenAmount` (raw amount + decimals).
- SOL leg: `postBalances − preBalances` on the wallet's index, **corrected for**: `meta.fee`, rent deposits to accounts created in-tx, rent refunds from accounts closed in-tx, and Jito tips (see below).

Wallet's net negative asset = sell leg, net positive = buy leg → **implied execution price = |sold|/|bought|**, exactly the project's killer feature. This works for *any* venue — Jupiter multi-hop routes net out automatically, aggregators, TG bots, snipers — with zero program-specific decoding. Program-specific decoding is then only needed for **classification** (swap vs LP add vs stake) and for splitting rare multi-action txns.

### Program IDs to classify against (verified where noted)
| Protocol | Program ID | Notes |
|---|---|---|
| pump.fun bonding curve | `6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P` (verified) | Anchor `TradeEvent` in logs (self-CPI); 1% fee to fee recipient |
| PumpSwap AMM | `pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA` (verified) | Post-graduation venue since **2025-03-20**; before that graduates went to Raydium V4. `BuyEvent`/`SellEvent` |
| Jupiter v6 | `JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4` | Emits per-hop `SwapEvent` via Anchor self-CPI; separate programs for DCA & limit orders (fills executed by keepers — user wallet is NOT the fee payer; track the DCA/limit position PDA as user-owned) |
| Raydium AMM v4 / CLMM / CPMM | `675kPX9M…1Mp8` / `CAMMCzo5…rWqK` / `CPMMoo8L…KP1C` | Confidence high; confirm at implementation |
| Orca Whirlpool | `whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc` | |
| Meteora DLMM / DAMM / DBC | `LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo` / `Eo7WjKq6…5UaB` / `dbcij3LW…` (verify DBC) | DBC = launchpad bonding curves (many 2025+ memecoins) |
Classification = "which of these program IDs appears in top-level or inner instructions"; extend the table over time; anything unmatched but with a 2-asset delta = generic swap.

### wSOL (`So11111111111111111111111111111111111111112`)
Wrap = SOL transfer into a wSOL token account + `syncNative`; unwrap = `closeAccount` (lamports back to owner). **Not a disposal** — collapse SOL↔wSOL into one asset. Most routes create/close a temp wSOL ATA inside the swap tx, so the true SOL leg only appears in native `pre/postBalances`, not token balances. Netting native + wSOL deltas per tx handles this automatically.

### Rent
- Token account rent-exempt deposit: **0.00203928 SOL** (165 bytes), paid on ATA creation, refunded on `closeAccount`. Treat as a refundable deposit (transfer-to-self), not cost/income — but pump.fun snipers churn thousands of ATAs; unclosed ones are stranded SOL (option: treat as fee/expense when position abandoned; make it a policy flag).
- Detect via `createAssociatedTokenAccount`/`createAccount`/`closeAccount` inner instructions + lamport deltas on the ATA address.

### Fees
- `meta.fee` = base fee (5,000 lamports/signature) + priority fee (`computeUnitPrice × computeUnitLimit`), already aggregated — charged only when wallet is fee payer.
- **Jito tips are NOT in `meta.fee`** — they're plain SOL transfers to one of ~8 known Jito tip accounts (snipe/TG bots add them on nearly every trade). Maintain the tip-account list and classify those transfers as transaction costs (add to basis / reduce proceeds).
- TG bot fees (Trojan/BonkBot/Maestro/Bloom): SOL transfers to bot fee wallets inside the swap tx — `solana-dex-parser` ships fee detection for BananaGun, Maestro, Nova, Bloom, Mintech, Apepro; reuse its address lists.

### Staking rewards
- Inflation rewards are **not transactions** — they're epoch-boundary credits. Only recoverable via `getInflationReward([stakeAccounts], {epoch})`, iterating every epoch (~2 days → ~180/yr) per stake account. `null` = no reward that epoch. Needs a provider with long-term reward storage (Helius archival supports it; batch ≤10). Cost: (#stake accounts × #epochs) calls ≈ trivial credits, moderate time.
- Discover stake accounts: `getProgramAccounts` on Stake program filtered by withdraw authority = wallet, plus createStakeAccount txns in history.
- Jito MEV rewards to native stakers arrive via merkle-claim transactions (visible in normal history) — no special handling.
- FMV for each epoch reward is one of the few places an external price API (CoinGecko/Coinbase candles) is legitimately needed.

### MEV / bot noise
The user's own txns are what matter; sandwiches against them don't change their executed amounts (pre/post deltas already reflect realized execution — another argument for this method over quote-time prices). If the user *ran* bots: same pipeline, just more wallets; expect huge failed-tx counts (fees deductible-ish policy flag) and heavy ATA churn.

## 4. Open-source parsers — quality judgments

- **`solana-dex-parser`** (cxcx-ai, TypeScript, npm `solana-dex-parser`, ~114★): **best fit.** Parses Jupiter, Raydium V4/CPMM/CLMM, Orca Whirlpool, Meteora DLMM/Pools/DAMM v2, pump.fun, PumpSwap-era launchpads, Moonit, + trading-bot fee detection; hybrid approach (transfer/balance analysis + event decoding for Jupiter/pump.fun); returns trades, fees, liquidity events, balance deltas by mint. TypeScript = fits the pnpm/turbo monorepo. Vet it (memecoin-tooling repos vary in rigor), but its architecture matches the recommended design exactly — worth vendoring even if only as reference.
- **staketaxcsv** (hodgerpodger, Python, powers stake.tax): battle-tested end-to-end *tax* CSV generator with a real Solana module (`staketaxcsv/sol`): handlers for Jupiter (swap/DCA/limit/perps/airdrops), Raydium LP/stake, Orca, Marinade, Saber, Serum v3, Metaplex, NFT markets, Wormhole, generic `handle_swap_v2` + `handle_unknowns` fallback. **No Meteora or pump.fun handlers**; author documents unsolved Serum history and slow staking-reward fetching; hits transaction caps and RPC rate limits. Verdict: excellent *reference semantics* (how a tax tool buckets Solana events) and a usable fallback for older DeFi-era activity; **inadequate alone for a 2024–2026 pump.fun/Jupiter memecoin trader**.
- **`@debridge-finance/solana-transaction-parser`** (npm): generic Anchor-IDL-driven instruction parser; parses System/Token/ATA programs out of the box, unfolds CPIs. High quality, but low-level — you supply IDLs; good substrate for classification, not a swap extractor.
- **`@shyft-to/solana-transaction-parser`** + Shyft's gRPC tutorial repos: ready-made decode examples for Raydium, pump.fun, PumpSwap, Jupiter, Meteora; oriented to live streams but the decoding logic ports directly.
- **Tee-py/`solana-txn-parser`** (npm `solana-parser`, ~209★): clean Anchor-log-scanning approach but only pump.fun + Raydium V4 done, Jupiter "coming soon" — too incomplete.
- **0xfnzero/solana-streamer** (Rust): PumpFun/PumpSwap/Bonk/Raydium CPMM event parsing; only relevant if a Rust live-stream component is ever wanted.

## 5. Cost math for 200k txns (Helius credits, free = 1M/mo)

| Path | Calls | Credits | Feasible free? |
|---|---|---|---|
| Signature discovery (wallet + ~1–3k ATAs, 1k sigs/call) | ~1–5k | ~1–5k | Yes |
| Raw `getTransaction` × 200k | 200k | **~200k** | **Yes — 20% of one free month**, ~5.5h at 10 RPS |
| Enhanced parsed history (deprecated) 100 tx/page | 2k | ~220k | Yes, but parser is stale — don't rely on it |
| gTFA full-tx mode (1k txns/call, ATA-inclusive) | ~200–400 | small | **No — needs $49 Developer month** |
| `getInflationReward` (2 stake accts × 4 yrs ≈ 1.5k epochs) | ~1.5k | ~1.5k | Yes |

## Recommendations

1. **Provider: Helius free tier as primary; the backfill fits in one month's 1M credits.** Add Alchemy (30M CU/mo) and Chainstack (3M req/mo) free keys behind a round-robin rate limiter to triple throughput at $0. If the ATA closure loop gets painful or pre-2023 gaps appear, **buy exactly one month of Helius Developer ($49)** and drain full history via `getTransactionsForAddress` with `tokenAccounts: "all"`, 1,000 txns/call — then cancel. That is the cheapest *reliable* path to provably complete history.
2. **Raw-first storage:** persist raw `getTransaction` JSON (jsonParsed, version-0) locally; never treat any vendor's parsed output as source of truth. Helius Enhanced API is deprecated and blind to PumpSwap-era programs; Solscan Pro (~$199/mo, sales-gated) and Shyft history (3–4 day depth) are not backfill options; Flipside is dead; SolanaFM is unreliable.
3. **Parse swaps from `preTokenBalances/postTokenBalances` + lamport deltas** (owner-tagged, decimals included) — this is the ground truth that directly yields actual-execution prices for both legs, venue-agnostic. Use program-ID matching (table above) only to classify event type; decode Anchor events (Jupiter `SwapEvent`, pump.fun `TradeEvent`, PumpSwap `Buy/SellEvent`) only where per-hop detail or classification demands it.
4. **Vendor/fork `solana-dex-parser` (TypeScript)** as the classification layer — it already covers Jupiter/Raydium/Orca/Meteora/pump.fun/PumpSwap plus TG-bot fee address lists; keep **staketaxcsv's sol module** as reference semantics for tax bucketing and for legacy-era (Serum/Saber/Marinade) coverage.
5. **Must-implement correctness items:** ATA closure loop (owner field harvesting + ATA derivation per seen mint); dedupe signatures across wallet+ATAs; collapse SOL↔wSOL; rent deposit/refund as non-taxable transfers; `meta.fee` + separate Jito-tip + bot-fee classification into basis/proceeds; keep failed txns for fee accounting; `getInflationReward` epoch sweep for stake accounts with external FMV only there.
6. **Go-forward syncing:** nightly incremental `getSignaturesForAddress` (`until` = last seen sig) per address set stays deep inside free tier; Shyft gRPC/webhooks only if near-real-time is ever wanted.

Sources: [Helius pricing](https://www.helius.dev/pricing) · [Helius plans docs](https://www.helius.dev/docs/billing/plans) · [Helius credits](https://www.helius.dev/docs/billing/credits) · [Helius Enhanced Transactions reference (core-ai)](https://github.com/helius-labs/core-ai/blob/main/helius-plugin/skills/build/references/enhanced-transactions.md) · [Enhanced Transactions FAQ/deprecation](https://www.helius.dev/docs/faqs/enhanced-transactions) · [Introducing getTransactionsForAddress](https://www.helius.dev/blog/introducing-gettransactionsforaddress) · [gTFA token-account filters](https://www.helius.dev/blog/solana-token-accounts-history) · [Helius historical data](https://www.helius.dev/docs/rpc/historical-data) · [Chainstack Helius overview 2026](https://chainstack.com/helius-rpc-provider-a-practical-overview/) · [Solscan Pro API docs](https://pro-api.solscan.io/pro-api-docs/v2.0) · [Solscan pricing gating (eco.com comparison)](https://eco.com/support/en/articles/14895608-best-solana-block-explorers-2026-solscan-vs-helius-vs-solanafm) · [free-solscan-api ($200/mo claim)](https://github.com/paoloanzn/free-solscan-api) · [Shyft transaction APIs](https://docs.shyft.to/solana-apis/transactions/transaction-apis) · [Shyft PumpSwap parsing](https://shyft.to/blog/how-to-stream-and-parse-pumpswap-transactions-on-solana) · [SolanaFM rate limits](https://docs.solana.fm/reference/rate-limits-1) · [Flipside deprecation](https://docs.flipsidecrypto.xyz/data/data-products/data-studio-sql-analysts/get-started) · [staketaxcsv](https://github.com/hodgerpodger/staketaxcsv) · [solana-dex-parser](https://github.com/cxcx-ai/solana-dex-parser) · [Tee-py solana-txn-parser](https://github.com/Tee-py/solana-txn-parser) · [debridge solana-tx-parser](https://github.com/debridge-finance/solana-tx-parser-public) · [getSignaturesForAddress docs](https://solana.com/docs/rpc/http/getsignaturesforaddress) · [Solana public RPC limits](https://solana.com/docs/references/clusters) · [getInflationReward guide](https://www.helius.dev/docs/rpc/guides/getinflationreward) · [PumpSwap launch (The Block)](https://www.theblock.co/post/347360/pump-fun-launches-dex-called-pumpswap-to-instantly-migrate-graduated-tokens) · [Chainstack pump.fun migration listener](https://docs.chainstack.com/docs/solana-listening-to-pumpfun-migrations-to-raydium) · [Alchemy Solana RPC guide](https://www.alchemy.com/overviews/solana-rpc) · [RPC Fast free endpoints comparison](https://rpcfast.com/blog/free-solana-rpc-endpoints)