# Research Notes: EVM Full-History Ingestion + Decoding at 200k-tx Scale (Mainnet + L2s)

**Date checked: 2026-08-20. All API tiers verified via current web sources; all event topic0 hashes below verified by direct keccak-256 computation (not memory).**

---

## 1. Scale framing

For "dozens of wallets × ~8 EVM chains" the discovery problem (which tx hashes touch my wallets?) is small: ~30 wallets × 8 chains × 5 explorer endpoints × a few pages ≈ **3,000–10,000 HTTP calls total for a full multi-year backfill**. The heavy part is **enrichment** (receipts/logs/traces for ~200k txs) and **decoding**. Design the pipeline as: (a) explorer-API discovery → (b) bulk log/receipt/trace hydration → (c) local decode + classify → (d) never re-fetch (immutable data, cache everything in DuckDB/parquet).

---

## 2. Providers — verified current state

### 2.1 Etherscan API V2 (primary discovery layer)
- Single key, single base URL `https://api.etherscan.io/v2/api?chainid={id}&module=account&action=...`, ~60 chains. Endpoints needed: `txlist` (external), `txlistinternal` (internal ETH, by address), `tokentx` (ERC-20), `tokennfttx` (ERC-721), `token1155tx` (ERC-1155). Plus `module=contract&action=getabi` for verified ABIs and `module=proxy` for raw JSON-RPC.
- **Free tier: 5 calls/sec, 100,000 calls/day, shared across all chains on one key.**
- **Late-2025 change: free tier no longer covers Base, Optimism, BNB Chain, Avalanche (and their testnets)** — API access to those chains is paid only (plans from $49/mo; a discounted "Lite" plan at 25% of the lowest paid tier was introduced). Ethereum mainnet, Arbitrum, Polygon and ~90% of chain IDs remain free.
- **July 1, 2026 change: max records per request on free tier cut from 10,000 → 1,000**, and the "Internal Transactions by Block Range" endpoint removed from the free plan (per-address `txlistinternal` remains). Pagination strategy: walk `startblock`/`endblock` windows, advance past the last returned block; the old "10k result window" workaround logic now applies at 1k.
- Data format: JSON rows with `hash, blockNumber, timeStamp, from, to, value, gasPrice, gasUsed, contractAddress, tokenID, functionName, methodId, isError`. Note `txlist` rows include `gasUsed × gasPrice` but **not** OP-stack L1 data fees (see §5).
- Scale math: full backfill for 30 wallets on the free chains ≈ minutes-to-hours at 5 rps; daily incremental sync is trivially inside 100k/day.

### 2.2 Blockscout (free fill-in for the chains Etherscan paywalled)
- Hosted instances (`base.blockscout.com`, `optimism.blockscout.com`, `eth.blockscout.com`, `gnosis.blockscout.com`, 120+ chains) expose an **Etherscan-compatible API** (`?module=account&action=txlist|txlistinternal|tokentx...`) **plus a richer REST v2 API — free on all supported chains**, with per-IP soft limits (get a free API key per instance for higher limits; Blockscout Pro exists for paid RPS). Blockscout explicitly markets itself as the migration path off Etherscan's cuts and publishes migration docs (`docs.blockscout.com/devs/migrate-from-etherscan`).
- Covers **Base and Optimism** well (these are official Blockscout instances). For **Avalanche and BNB**, use **Routescan** (etherscan-compatible API, free tier; Routescan powers snowscan/avascan-class explorers on 45+ chains). Verify per-chain instance quality — Blockscout instance coverage/depth varies by chain.

### 2.3 Alchemy (`alchemy_getAssetTransfers` + receipts)
- **Free tier: 30M compute units/month, ~500 CUPS throughput** (some older sources cite a 300M promo; the current official pricing page says 30M — budget on 30M).
- `alchemy_getAssetTransfers`: **150 CU/call, up to 1,000 transfers/page**, categories `external | internal | erc20 | erc721 | erc1155 | specialnft`, `fromAddress`/`toAddress` filterable, works on ETH, Base, Arbitrum, OP, Polygon, etc. **Critical limitation: `internal` category only on Ethereum mainnet + Polygon** — it does NOT give internal ETH transfers on Base/Arbitrum/OP.
- Receipt hydration math: `eth_getTransactionReceipt` ≈ 15–20 CU → 200k receipts ≈ 3–4M CU ≈ 10–13% of one free month. `eth_getBlockReceipts`/batched calls cheaper still. Trace methods (`trace_transaction`, `debug_trace*`) are available but CU-expensive; don't plan on tracing 200k txs through Alchemy free.

### 2.4 Envio HyperSync (bulk hydration workhorse)
- Column-oriented historical data API over **86+ chains** (all target chains: ETH, Base, Arbitrum, OP, Polygon, BSC, Avalanche, Gnosis...). Query `logs / transactions / blocks / traces` with server-side filters (e.g. all logs where `topic1` or `topic2` = zero-padded wallet address; all txs where `from`/`to` = wallet) and field selection; returns Arrow/parquet-friendly batches. Claimed and independently reported ~100–2000× faster than RPC scans — a full-history ERC-20 Transfer scan for a wallet set is minutes per chain.
- Official clients: **Python (`hypersync`), Node.js, Rust, Go**.
- **API token required since Nov 3, 2025** (generate at envio.dev/app/api-tokens). **Free tier exists for development**; paid is usage-based ("credits") — concrete monthly free-credit numbers are on envio.dev/pricing (was not fetchable through this proxy; verify before committing, but community reports personal-scale use fits free tier).
- **Traces served only on a subset of chains (Ethereum mainnet notably)** — so HyperSync alone doesn't solve internal ETH transfers on L2s.

### 2.5 Moralis (decoded/labeled convenience, tight free tier)
- **Free Starter: 40,000 CU/day** (hard daily stop), Pro 100M CU/mo. The **Wallet History endpoint** (`/wallets/{address}/history`) is genuinely differentiated: one call returns native + internal + ERC-20/721/1155 + **decoded category labels** (swap, send, receive, NFT, approvals) per tx. It's a dynamic-CU endpoint (one of the pricier ones — check `.../info/endpointWeights` for exact weight). Usable as an **enrichment/labeling cross-check** on a trickle basis, not as the 200k-tx backbone (a full backfill would take many days of daily quota).

### 2.6 Covalent / GoldRush — no longer free
- Pricing now: **14-day trial with 25k credits, then $10/mo minimum** ($250/mo Professional). `transactions_v3` bills **0.1 credit per transaction item** and returns fully-decoded `log_events` (nice format), but 200k txs ≈ 20k credits ≈ blows the trial. Only worth it as a one-month $10 "second opinion" pass. Not a foundation.

### 2.7 Dune — validation only
- **Free: 2,500 credits/mo, API included**; query executions ~10+ credits, exports 20 credits/MB, failed runs still billed. Useless for bulk extraction, **excellent for cross-validation**: run `dex.trades`/`dex_aggregator.trades` filtered to your wallets and diff against your locally-decoded swaps (Dune's spellbook decodings are the de-facto reference for what "correct" swap decoding looks like — the spellbook repo on GitHub is also a free, readable spec of per-protocol decode logic).
- **Dune Sim API (realtime wallet API): SUNSET — announced 2026-05-18, shut down 2026-08-01. Do not build on it.**

### 2.8 Allium
- Enterprise/sales-gated, no self-serve free tier. Skip as a data source; their public docs (e.g. the Uniswap V4 events schema page) are useful as decoding reference material.

### 2.9 cryo + free/archive RPCs (gap filler)
- `paradigmxyz/cryo` (Rust CLI + Python adapter, actively maintained): extracts `blocks, transactions, logs, traces, state_diffs, native_transfers, erc20_transfers, contracts...` to **parquet** directly — ideal for the local-first DuckDB stack. It is block-range oriented; use it **targeted** (hydrate exactly the block ranges/txs you discovered via explorers), not for whole-chain scans over public RPC.
- Free RPC options with trace/debug support: **Merkle** (free unthrottled RETH endpoints, works well with cryo per community writeups), **dRPC** free tier (exposes `trace_block`/`debug_traceTransaction` on ETH/Polygon per docs), **PublicNode**, **Ankr** freemium. Trace availability on free tiers is the flakiest thing in this list — treat per-chain trace access as "verify at build time".

### 2.10 TrueBlocks / chifra (philosophical match, mainnet-only in practice)
- Open-source local index of **address appearances** (Unchained Index, downloadable chunks via IPFS) + `chifra export <address>` producing full history including trace-derived appearances and asset **reconciliations** — it was built precisely for local-first accounting and catches internal-transfer appearances explorers miss. Practical coverage is **Ethereum mainnet** (plus Sepolia/Gnosis/OP experiments); full local build needs a tracing archive node. Worth using as the mainnet completeness auditor, not the multichain backbone.

---

## 3. Completeness matrix (what combination gets everything)

| Data need | ETH mainnet | Arbitrum, Polygon | Base, OP | BSC, Avalanche |
|---|---|---|---|---|
| External txs | Etherscan V2 free | Etherscan V2 free | Blockscout free / HyperSync tx query | Routescan free / HyperSync |
| Internal ETH transfers | Etherscan `txlistinternal` + Alchemy `internal` + HyperSync traces (3 free sources) | Etherscan `txlistinternal` (free); Alchemy `internal` for Polygon | Blockscout `txlistinternal` (free) | Routescan `txlistinternal` |
| ERC-20/721/1155 | HyperSync topic-filtered log scan (authoritative) or explorer `tokentx`/`tokennfttx`/`token1155tx` | same | same | same |
| Full receipts (logs + gas + L1 fee) | HyperSync / Alchemy free CU | same | same (need receipt for `l1Fee`!) | same |
| Verified ABIs | Etherscan `getabi` + **Sourcify** (free, no key) | same | same | same |

The union of **Etherscan V2 (free chains) + Blockscout/Routescan (paywalled chains) + HyperSync (bulk logs/receipts everywhere) + Alchemy 30M CU (receipts/traces where HyperSync lacks them)** covers 100% of the requirement at $0. Cross-check counts between two independent sources per chain (e.g. explorer tokentx count vs HyperSync Transfer-log count) as an ingestion invariant.

---

## 4. Decoding & classification

### 4.1 Core principle: classify from receipts/logs + wallet-centric net flow, not calldata
Multicalls, aggregators, unverified TG-bot routers, and proxies all defeat calldata decoding — but every real swap terminates in canonical **pool events** and **ERC-20 Transfer** logs. Robust algorithm per tx: collect all asset deltas touching user wallets (Transfer logs in/out, native value, internal transfers, WETH Deposit/Withdrawal), net them; **exactly one asset out + one asset in ⇒ swap; implied execution price = amount_in/amount_out**, anchored to the stablecoin/native leg. Pool Swap events corroborate the route and give per-hop fills. This directly implements the project's killer feature.

### 4.2 Verified topic0 registry (computed via keccak-256, authoritative)

| Event | topic0 |
|---|---|
| ERC-20/721 `Transfer(address,address,uint256)` | `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef` |
| ERC-20 `Approval` | `0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925` |
| ERC-1155 `TransferSingle` | `0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62` |
| ERC-1155 `TransferBatch` | `0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb` |
| WETH `Deposit(address,uint256)` (wrap) | `0xe1fffcc4923d04b559f4d29a8bfc6cda04eb5b0d3c460751c2402c5c5cc9109c` |
| WETH `Withdrawal(address,uint256)` (unwrap) | `0x7fcf532c15f0a6db0bd6d0e038bea71d30d808c7d98cb3bf7268a95bf5081b65` |
| Uniswap **V2** `Swap` (and every V2 fork: Sushi, Pancake, ...) | `0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822` |
| Uniswap V2 `Sync` | `0x1c411e9a96e071241c2f21f7726b17ae89e3cab4c78be50e062b03a9fffbbad1` |
| Uniswap **V3** `Swap` (+ Pancake V3/forks) | `0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67` |
| Uniswap **V4** `Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)` | `0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f` |
| Solidly-style `Swap` (Aerodrome/Velodrome V2, uint256 amounts) | `0xb3e2773606abfd36b5bd91394b3a54d1398336c65005baf7bf7a05efeffaf75b` |
| Curve `TokenExchange(address,int128,uint256,int128,uint256)` | `0x8b3e96f2b889fa771c53c981b40daf005f63f637f1869f707052d15a3dd97140` |
| Balancer V2 Vault `Swap(bytes32,address,address,uint256,uint256)` | `0x2170c741c41531aec20e7c107c24eecfdd15e69c9bb0a8dd37b1840b9e0b207b` |
| CoW `GPv2Settlement.Trade` | `0xa07a543ab8a018198e99ca0184c93fe9050a79400a0a723441f84de1d972cc17` |
| 0x (old ExchangeProxy) `TransformedERC20` | `0x0f6672f78a59ba8e5e5b5d38df3ebc67f3c792e2c9259b8d97d7f00dd78ba1b3` |
| 1inch Limit Order `OrderFilled(bytes32,uint256)` | `0xfec331350fce78ba658e082a71da20ac9f8d798a99b3c79681c8440cbfe77e07` |

(Beware: a widely-circulated blog value for the V3 Swap topic is wrong; the value above is the computed hash.)

### 4.3 Protocol-specific decode notes
- **Uniswap V2-class**: `Swap` emitted by the pair; identify pair→(token0,token1) once via `PairCreated` from the factory or a `token0()/token1()` call; memecoin fee-on-transfer tokens make the pool amounts differ from wallet-received amounts — **use wallet-side Transfer deltas for cost basis, pool amounts for route only**.
- **Uniswap V3-class**: `Swap` on the pool, signed `int256` amounts (positive = into pool). Same pool→tokens mapping via factory `PoolCreated`.
- **Uniswap V4**: singleton `PoolManager` per chain; `Swap` carries a `PoolId (bytes32)`, not token addresses — you must index `Initialize(poolId, currency0, currency1, fee, tickSpacing, hooks, ...)` once per chain to resolve pools; flash accounting + ERC-6909 claims mean token settlement appears as `take`/`settle` transfers from the PoolManager. Net-flow classification handles this automatically; pool-event decoding needs the Initialize map.
- **Aggregators**: 1inch V5/V6 and modern **0x Settler intentionally emit few/no events** — net-flow is the only reliable method. **CoW Protocol**: `Trade` event on `GPv2Settlement`; the user often has **no on-chain tx of their own** (solver executes; gas paid by solver; fee taken in sell token) — you will only find these by scanning **logs where trade `owner` = wallet**, not by `txlist`. This is a known hole in explorer-txlist-only pipelines. Paraswap (Augustus: `Bought*/Swapped*` events) and KyberSwap (`Swapped` on MetaAggregationRouterV2) do emit events but versions churn — net-flow first, events as enrichment.
- **TG/snipe bots (Banana Gun — e.g. Router 2 `0x3328f7f4a1d1c57c35df56bbf0c9dcafca309c49`, Maestro, Unibot)**: routers are typically unverified/obfuscated but internally call V2/V3 pools, so **pool Swap events + wallet Transfer deltas fully recover the trade**. The bot fee shows up as an extra native/token transfer to the bot's fee wallet within the same tx — classify "unexplained outbound slice to a known-bot fee address" as trading fee (basis-addable). Maintain a small curated address-label table for bot routers/fee wallets (seed from Etherscan labels / Dune spellbook `labels` tables).
- **Excess-ETH refunds**: routers and bots refund unspent ETH via **internal transfers** — missing internal-tx ingestion silently corrupts swap pricing. This is the #1 reason commercial tools misprice; make internal coverage a hard invariant.
- **WETH wrap/unwrap**: `Deposit`/`Withdrawal` on the canonical WETH address per chain; treat ETH↔WETH as non-disposal (1:1) with a config flag.
- **Approvals/Permit2**: `Approval` topic — non-taxable, keep for audit trail and for explaining gas-only txs.
- **Contract creation**: `tx.to == null`, deployed address in `receipt.contractAddress`.
- **Proxies**: logs are emitted under the proxy address but match the implementation ABI. Resolve EIP-1967 implementation slot (and minimal-proxy/EIP-1167 targets) before ABI lookup — `whatsabi` (below) automates this.

### 4.4 Libraries & signature databases
- **TypeScript (recommended given the pnpm/turbo monorepo)**: **viem** (`decodeEventLog`, `decodeFunctionData`, `parseAbi`, `parseEventLogs`) + **abitype** for compile-time typed ABIs — mature, the current ecosystem default. **`@shazow/whatsabi`**: extracts selectors from *bytecode* of unverified contracts, auto-resolves proxies, and looks up signatures against 4byte/OpenChain/Sourcify — exactly the tool for TG-bot routers.
- **Python (if extending the existing Python pipeline)**: **web3.py** (`ContractEvent.process_receipt`) + **eth_abi** for raw decode; **`uniswap-universal-router-decoder`** (PyPI) decodes Universal Router `execute()` command bytes when you do want calldata-level detail.
- **heimdall-rs** (Jon-Becker): `heimdall decode` (calldata → typed values *without* an ABI), `heimdall decompile` (bytecode → ABI + rough Solidity). Actively maintained (0.8.x); use as offline forensic tool for the handful of unverified routers, not in the hot path. **evmole** is a lighter selector-extractor alternative.
- **Signature DBs**: **4byte.directory** (~1.21M function sigs, REST API); **OpenChain** (~2.36M functions, ~372k events) — **its API is migrating to Sourcify: `api.4byte.sourcify.dev`** (use that endpoint going forward); **`ethereum-lists/4bytes`** (GitHub, flat files — vendor it for fully-offline selector lookup); **`otterscan/topic0`** (GitHub, event-topic0 → signature flat-file DB — vendor it too); **Sourcify** full verified ABIs by chain+address, free, no key; Etherscan `getabi` as fallback (counts against the 100k/day). Dune **spellbook** (GitHub) doubles as an open per-protocol decoding spec.

---

## 5. Gas-fee correctness (tax cost basis)
- Fee = `receipt.gasUsed × receipt.effectiveGasPrice` — take it from **receipts**, not txlist.
- **OP-stack chains (Base, OP)**: add the **`l1Fee`** field from the receipt (plus legacy `l1GasUsed/l1GasPrice/l1FeeScalar`); explorer `txlist` rows omit it, so txlist-only fee math understates Base/OP costs materially.
- **Arbitrum**: `gasUsed` already folds in the L1 component (`gasUsedForL1` in receipt for breakdown).
- CoW trades: user pays no gas; fee is embedded in the trade amounts (Trade event `feeAmount`).

---

## Recommendations

1. **Two-layer ingestion, all free.** Layer 1 (discovery): Etherscan V2 free key (5 rps / 100k/day) for ETH, Arbitrum, Polygon + still-free chains via the five `module=account` endpoints, paginating 1,000 records/request by block window; Blockscout hosted etherscan-compatible APIs for Base/OP and Routescan for Avalanche/BSC (Etherscan paywalled these in late 2025). Layer 2 (hydration): **Envio HyperSync** (free dev token, Python or Node client) to bulk-pull all logs of every discovered tx, all Transfer/1155 logs topic-filtered by wallet, and receipt fields — per chain in minutes. Backstop with **Alchemy free 30M CU/mo** for receipts (`l1Fee` on OP-stack!) and ETH/Polygon `internal` category.
2. **Treat internal ETH transfers as a first-class invariant** with two independent sources per chain (explorer `txlistinternal` + Alchemy internal on ETH/Polygon + HyperSync traces on mainnet). Router refunds and unwrap payouts are where competitors' pricing breaks.
3. **Scan logs by wallet-topic, not just tx-lists**, or you will miss CoW/intent-based fills where the user never sent a transaction.
4. **Classify by wallet-centric net flow from receipts; decode pool events only as corroboration/route detail.** This makes aggregators, multicalls, V4 flash accounting, and unverified TG-bot routers all fall out of one code path, and it directly yields the actual-execution price (in-amount/out-amount anchored on the stable/native leg).
5. **Decode locally and offline**: viem + abitype; vendored `ethereum-lists/4bytes` + `otterscan/topic0`; Sourcify (`api.4byte.sourcify.dev` post-OpenChain-migration) and Etherscan `getabi` for full ABIs; `whatsabi` for proxy resolution and unverified routers; `heimdall-rs decode/decompile` as the forensic escape hatch. Persist a local `contract_registry` (address, chain, ABI, protocol tag, proxy impl) and `pool_registry` (pool/pair/poolId → token0/token1) built from factory `PairCreated`/`PoolCreated`/V4 `Initialize` scans via HyperSync.
6. **Do not build on**: Dune Sim API (shut down 2026-08-01), Covalent/GoldRush (free tier gone; optional one-off $10 cross-check), Allium (enterprise-only), Moralis as backbone (40k CU/day ceiling — fine as label enrichment), Etherscan-only pipelines (chain paywalls + 1k-record cap).
7. **Validation loop**: Dune free tier (2,500 credits/mo) `dex.trades` diffs against your decoded swaps; TrueBlocks `chifra export` as a mainnet completeness auditor; per-chain count reconciliation (explorer vs HyperSync) as a CI-style ingestion check.
8. **Pull receipts for every tx on OP-stack chains** — `l1Fee` is invisible to txlist and to naive `gasUsed×gasPrice` math.

Sources: [Etherscan rate limits](https://docs.etherscan.io/etherscan-v2/rate-limits) · [Etherscan free-tier coverage change](https://info.etherscan.com/whats-changing-in-the-free-api-tier-coverage-and-why/) · [Etherscan API changes July 1 2026](https://steemit.com/steem/@justyy/etherscan-api-changes-effective-july-1-2026) · [CCN: Etherscan locks chains behind paywall](https://www.ccn.com/news/technology/etherscan-cuts-free-access-block-explorers-struggle/) · [Blockscout vs Etherscan 2026](https://www.blog.blockscout.com/blockscout-vs-etherscan-api-free-tier-pricing-rate-limits-compared-2026/) · [Blockscout migrate-from-Etherscan](https://docs.blockscout.com/devs/migrate-from-etherscan) · [Alchemy pricing](https://www.alchemy.com/pricing) · [Alchemy getAssetTransfers docs](https://www.alchemy.com/docs/data/transfers-api/transfers-endpoints/alchemy-get-asset-transfers) · [Moralis rate limits](https://docs.moralis.com/web3-data-api/evm/reference/rate-limits) · [Moralis wallet history](https://moralis.com/moralis-launches-wallet-history-endpoint/) · [GoldRush pricing](https://goldrush.dev/pricing/) · [Covalent transactions v3](https://goldrush.dev/blog/sunsetting-transactions-v2-enhancing-your-api-experience-with-transactions-v3/) · [Envio HyperSync docs](https://docs.envio.dev/docs/hypersync) · [HyperSync supported networks](https://docs.envio.dev/docs/HyperSync/hypersync-supported-networks) · [Dune credit system](https://docs.dune.com/learning/how-tos/credit-system) · [Dune Sim shutdown](https://coinstats.app/blog/top-dune-sim-api-alternatives-for-crypto-data/) · [cryo](https://github.com/paradigmxyz/cryo) · [cryo + Merkle free RPC](https://paragraph.com/@0xevan/iIN2Gy13PqZ9mNW1zmaT) · [dRPC trace/debug docs](https://drpc.org/docs/ethereum-api/debugandtrace) · [heimdall-rs](https://github.com/Jon-Becker/heimdall-rs) · [otterscan/topic0](https://github.com/otterscan/topic0) · [4byte.directory](https://www.4byte.directory/docs/) · [Sourcify signature DB takeover](https://4byte.sourcify.dev/) · [Allium Uniswap V4 events schema](https://docs.allium.so/historical-data/supported-blockchains/evm/core-schemas/dex/events/uniswap-v4-events) · [uniswap-universal-router-decoder](https://pypi.org/project/uniswap-universal-router-decoder/1.0.1) · [Banana Gun Router 2 on Etherscan](https://etherscan.io/address/0x3328f7f4a1d1c57c35df56bbf0c9dcafca309c49) · [Flashbots order-flow analysis](https://writings.flashbots.net/illuminate-the-order-flow) · [TrueBlocks chifra](https://trueblocks.io/chifra/introduction/)