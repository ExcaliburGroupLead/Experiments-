# Research Notes: Bitcoin + Long-Tail Chain Ingestion

Scope: personal local-first tax engine, 200k+ total txs (BTC + long-tail is typically a small fraction of that; the design should assume ≤ tens of thousands of BTC txs and hundreds–thousands per long-tail chain). All facts checked August 2026.

---

## 1. Bitcoin

### 1.1 Data sources

**mempool.space REST API** (`https://mempool.space/api/`)
- Free, no key. Rate limits are **not published**; community-observed ~10 req/s before HTTP 429; repeated abuse → IP ban. Enterprise sponsorship exists for higher limits.
- Esplora-compatible surface (mempool backend wraps an electrs/esplora fork). Key endpoints:
  - `GET /api/address/:addr` → `chain_stats` (`funded_txo_count/sum`, `spent_txo_count/sum`, `tx_count`) + `mempool_stats`. This is the cheap "is this address used?" probe for gap-limit scanning (1 call per address).
  - `GET /api/address/:addr/txs` → up to 50 mempool txs + first 25 confirmed.
  - `GET /api/address/:addr/txs/chain?after_txid=<txid>` → next 25 confirmed per page (cursor pagination).
  - `GET /api/tx/:txid` → full tx JSON **with `fee` precomputed and every `vin[].prevout` embedded** (value + scriptpubkey + address). This is the decisive format advantage over raw bitcoind RPC: no prev-tx fan-out needed to compute per-input values.
  - `GET /api/address/:addr/utxo`, `/api/tx/:txid/hex`, block endpoints.
- **No xpub endpoint on the public REST API.** Xpub scanning must be done client-side (derive → probe addresses).
- Fully self-hostable (docker: bitcoind + electrs + mempool). If BTC history is large (heavy address reuse, >10k txs), self-hosting removes all rate-limit concerns for ~1 TB disk + initial sync time.

**Blockstream Esplora** (`https://blockstream.info/api/`)
- Same API shape (mempool.space copied Esplora's API). Public instance rate limit ≈ **50 req/s** (nginx config, per GitHub issues #302/#449); no key needed.
- Blockstream now also sells a **managed "Explorer API": free tier 500,000 requests/month**, metered above that, with Electrum RPC on paid tiers. 500k/mo free is far more than this project needs for BTC.
- Known electrs limitation (matters only if you self-host or hit a whale address): addresses with very large histories can time out / hit `txid_limit`; bump `txid_limit` / `MIN_HISTORY_ITEMS_TO_CACHE` in electrs config, or use Fulcrum as the Electrum-protocol indexer for heavy addresses.

**Practical throughput math**: scanning an xpub with gap limit 20 across 4 script types × 2 chains (external/change) with zero history = ~160 address probes ≈ 30 s at a polite 5 req/s. A wallet with 2,000 used addresses and 10,000 txs ≈ 2,000 probes + ~400 pagination calls ≈ 10 min at 5 req/s. Public APIs are sufficient; build a global token-bucket throttle (≤5 req/s mempool.space, ≤20 req/s blockstream.info) with 429-aware exponential backoff and permanent local caching of confirmed txs (they never change; cache by txid forever, re-fetch only unconfirmed).

### 1.2 Xpub / descriptor scanning

- Derivation standards: **BIP44** `m/44'/0'/n'` → P2PKH (`1...`), **BIP49** `m/49'/0'/n'` → P2SH-P2WPKH (`3...`), **BIP84** `m/84'/0'/n'` → P2WPKH (`bc1q...`), **BIP86** `m/86'/0'/n'` → P2TR (`bc1p...`). Each account has external chain `/0/*` and **change chain `/1/*`** — always scan both.
- **SLIP-132**: `ypub`/`zpub`/`Ypub`/`Zpub` are xpubs with alternate version bytes encoding the script type. Normalize to raw xpub (swap 4 version bytes, re-base58check) but keep the script-type hint.
- Accept **output descriptors** as first-class input (`wpkh([fpr/84h/0h/0h]xpub.../0/*)`, `tr(...)`) — Sparrow/Bitcoin Core/Specter export these and they remove all guessing. When given a bare xpub with no path info, scan all four purposes and keep whichever shows history.
- **Gap limit**: BIP44 standard = **20 consecutive unused addresses** terminates the scan (Electrum default 20). Snipe-bot/heavy users can exceed this; make it configurable (offer 20 default, 100–200 paranoid mode) and scan external and change chains with independent gap counters. Also scan account index `n' = 0,1,2...` with an account-level gap of 1–2 for wallets (Ledger Live, Wasabi) that create multiple accounts.

**Libraries — Python** (recommended language for this module):
- **`embit`** (Stepan Snigirev, powers Specter/SeedSigner): minimal, correct, and the only one with real **output-descriptor parsing** (`embit.descriptor`), BIP32/taproot, all four address types. Best fit. No network code — pair it with your own Esplora client.
- **`hdwallet`** (talonlab `python-hdwallet`, v3.x): 200+ coins, explicit BIP44/49/84/86 support, P2TR; good if you want one derivation lib shared across BTC/LTC/DOGE etc. Heavier surface, no descriptors.
- **`bitcoinlib`**: batteries-included (own SQLite wallet DB, built-in blockchain providers incl. mempool.space/blockstream with provider rotation). Convenient but opinionated — its internal DB/scan model will fight your own pipeline. Use only if you want to prototype fast.
- `bip_utils`: solid pure-derivation alternative to hdwallet.

**Libraries — TypeScript** (if the module lives in the pnpm monorepo instead):
- **`@scure/bip32` + `@scure/base` + `@scure/btc-signer`** (paulmillr, audited): modern, zero-native-deps, handles derivation + address encoding incl. taproot. Preferred.
- `bitcoinjs-lib` + `bip32` + `tiny-secp256k1`: the classic stack; works, needs WASM/native ecc, taproot support present since v6. No descriptor parser in either TS stack — descriptors would need a small hand-rolled parser (or accept only xpub+purpose in TS). This gap is a concrete reason to do the BTC scanner in Python with embit.
- `swan-bitcoin/xpub-tool` exists for ypub/zpub conversion reference.

### 1.3 Self-transfers, change, fee attribution

Key structural insight: **because ingestion is xpub-based, change detection is deterministic, not heuristic.** After scanning, you hold the complete set of owned scriptpubkeys per wallet. For each tx touching a wallet:
- Inputs owned + output pays an owned change-chain (`/1/*`) address → change output; exclude from disposals (it's the same lot continuing).
- Any output to an owned address of the *same* wallet → internal; to an owned address of a *different* wallet → **self-transfer** (no disposal, but move lots between wallets — critical for wallet-by-wallet lot tracking post-2025).
- Heuristics are only needed for **watch-only single addresses** (no xpub) where the counterpart side is unknown. Then apply the standard BlockSci-style stack, in order of reliability: (1) script-type match with inputs, (2) fresh-address (never seen before on-chain), (3) non-round amount (recipient legs tend to be round; BlockSci uses power-of-10 multiples, default 10^6 sats), (4) output-position fingerprint, (5) smaller-than-smallest-input. Combine ≥2 agreeing signals; when ambiguous, surface for manual review in the dashboard rather than guessing. (References: BlockSci change heuristics docs; Möser & Narayanan "Resurrecting Address Clustering in Bitcoin", FC'22.)
- CoinJoin (Wasabi/Whirlpool) breaks *third-party* clustering but not own-wallet accounting — owned outputs are still recognized by derivation. Just flag equal-output-value txs as probable CoinJoin so the classifier doesn't call them trades.

**Fee attribution**: Esplora returns `fee` per tx directly (sats). Rules to implement:
- Outgoing payment: fee attaches to the disposal (reduce proceeds / add to spent amount). Multi-recipient sends: prorate fee across non-change outputs by value.
- Self-transfer: the fee sats are themselves a disposal of BTC at FMV (the conservative/common treatment) — emit a micro-disposal event, or offer a config toggle to capitalize into the moved lots' basis instead. Make it a policy switch, not hardcoded.
- Incoming txs: fee was paid by sender; no attribution.

### 1.4 Ordinals / BRC-20 edge cases

- Inscriptions ride on specific sats inside otherwise-normal UTXOs (typical postage 546–10,000 sats). Plain UTXO accounting will misread an NFT purchase/sale as a dust-sized BTC transfer — **the BTC amounts are meaningless; the economic event is the inscription changing hands.**
- Marketplace sales (Magic Eden etc.) are PSBT atomic swaps: one tx where your input is the inscription UTXO and a payment output comes back to you → must be classified as *NFT sale with BTC proceeds*, not "received BTC".
- **BRC-20** is worse: balances exist only in indexer state. Transfers are two-phase (inscribe a `transfer` JSON inscription to yourself, then send that inscription). On-chain you see two dust self-ish transactions; the token amount is inside the JSON envelope in the witness.
- Indexers: **Hiro Ordinals API is deprecated March 9, 2026 — do not build on it**; its designated successor is **Xverse's Ordinals API**. **Best in Slot API v3** (docs.bestinslot.xyz) covers inscriptions + BRC-20 + Runes and has a free key tier. Self-hosting `ord --index-sats` is heavy (hundreds of GB) — not worth it personally.
- Pragmatic design: per-wallet boolean `touches_ordinals`. For flagged wallets, cross-reference each UTXO/tx against Best in Slot (or Xverse) to (a) tag inscription-bearing UTXOs, (b) reclassify buys/sells, (c) decode BRC-20 deploy/mint/transfer. For everyone else, add a cheap detector: any owned output in 546–1,000-sat range or witness containing the `ord` envelope marker → raise a review flag. Don't attempt full sat-tracking; tag-and-review is the right cost/benefit for one user.

---

## 2. Long-tail chains

### 2.1 Cosmos ecosystem

- **LCD (REST)**: `GET /cosmos/tx/v1beta1/txs?events=message.sender='<addr>'` (SDK ≤0.46) or `?query=` (SDK ≥0.47 — chains are split across versions, handle both). You must run **two queries per address** (`message.sender` and `transfer.recipient`) and union. Pagination via `pagination.key` has known bugs (cosmos-sdk #10511: `next_key` sometimes null) — fall back to `page=`/`limit=` offset pagination. Public LCDs: use **cosmos.directory** proxies (`https://rest.cosmos.directory/{chain}`) which rotate across community nodes (Polkachu et al.), free, fair-use. Caveat: many public nodes prune tx indexes; for old tax years you may need an archive LCD per chain — this is the single biggest pain of DIY Cosmos ingestion.
- **Mintscan API** (api.mintscan.io, Cosmostation): exists as a commercial API service; no self-serve free tier — application/enterprise oriented. Not a dependable free building block.
- **The pragmatic answer: `staketaxcsv`** (github.com/hodgerpodger/staketaxcsv, Python, actively maintained). One CLI per chain: `python3 staketaxcsv/report_osmo.py <address> --format all`. Covers 30+ chains: ATOM, OSMO, JUNO, INJ, SEI, TIA, dYdX, DYM, STRD, KUJI, EVMOS, LUNA/LUNC, AKT, FET, NTRN, SAGA, ARCH, plus non-Cosmos SOL, ALGO, IOTX. It already decodes staking rewards, IBC transfers, LP ops into a normalized CSV (its "default" format plus koinly/cointracking exports), mostly against free LCD/RPC nodes with no API keys. Since one of your projects is already a Python pipeline, **vendor staketaxcsv as a library/subprocess adapter** and map its default CSV into your canonical schema instead of writing per-chain Cosmos decoders. Its known gaps (e.g. some REStake/authz patterns, issue #152) land in the manual-review queue.
- Do NOT use its SOL module if you build first-class Solana ingestion elsewhere; do use it for Cosmos.

### 2.2 XRP — automate natively (trivial)

- `account_tx` on any rippled node returns the **complete, ordered, paginated** (via `marker`) history of an account, including `meta` (AffectedNodes) from which exact balance changes are derivable (`xrpl-py` / `xrpl.js` both ship balance-change utilities).
- Free full-history endpoints: **`wss://xrplcluster.com`** (XRPLF community full-history cluster; fair use ≈ 5 concurrent connections, ~1000 messages/min — one full account pull at 200 tx/page is seconds) and `s2.ripple.com` (Ripple's full-history public server). XRPSCAN REST API is a free convenience layer but native `account_tx` is more complete and needs no third party. XRPL accounting is simple (no tokens for most users; trust-line IOUs and AMM if the user touched them). **Effort: ~1 day. Always automate.**

### 2.3 Tron — automate iff activity exists

- **TronGrid** (developers.tron.network): free API key = **100k requests/day, 15 req/s** (throttled to ~5 qps after daily cap; no-key access gets 403-penalized). Endpoints: `/v1/accounts/{addr}/transactions` and `/v1/accounts/{addr}/transactions/trc20` (fingerprint-cursor pagination). TRC-20 (USDT) transfers are first-class; internal/contract-internal txs coverage is weak. TronScan's API (apilist.tronscanapi.com) is a free secondary source. For a typical "USDT on Tron + some TRX staking" profile, 100k/day is orders of magnitude more than needed. **Effort: 1–2 days if the user has Tron wallets; otherwise CSV.**

### 2.4 Sui — borderline; RPC first

- JSON-RPC `suix_queryTransactionBlocks` with `FromAddress` and `ToAddress` filters (two queries, union) and options `{showBalanceChanges: true, showEffects: true}` — **`balanceChanges` gives per-address net coin deltas per tx**, which maps almost directly onto your ledger model. Available on the public fullnode (`https://fullnode.mainnet.sui.io:443`, aggressive per-IP rate limits, ~100 req/30 s class) and free-key RPC providers (BlockPI, BlockVision, Dwellir). Caveat: public fullnodes prune old checkpoints — deep history may require an indexer API. **Blockberry** (docs.blockberry.one) is the Suiscan indexer API with a free key tier (limits low, on the order of a few req/s — verify at signup). DEX/DeFi classification on Sui (Cetus etc.) is manual-ish. **Recommendation: automate raw balance-change ingestion via RPC only if user holds Sui; classify long-tail events manually.**

### 2.5 TON — borderline; toncenter v3 / tonapi

- **toncenter**: no key = 1 req/s; free key (via @tonapibot Telegram bot) ≈ 10 req/s. Prefer **API v3** (`/api/v3/transactions?account=...`, also `/api/v3/jetton/transfers`) — indexer-backed, offset pagination. Raw TON txs are message-based and painful to classify; jetton (token) transfers need the v3 jetton endpoints or **tonapi.io** (tonconsole.com; free tier ~1 rps) whose `/v2/accounts/{id}/events` returns **pre-classified events** (jetton transfer, DEX swap, NFT trade) — the best-labeled data of any long-tail chain. **Recommendation: tonapi.io events endpoint if user has TON; 1 rps is fine for one account's history. Otherwise CSV.**

### 2.6 Where manual CSV is the right answer

Anything not listed above (Polkadot, Cardano, NEAR, Aptos, Litecoin/Doge beyond trivial, Monero by definition, dead chains, obscure L1s with <50 lifetime txs). Rule of thumb: **if (lifetime txs on chain < ~200) or (no free indexed API with a tx-by-address endpoint), don't automate — export from the chain's explorer or wallet and normalize via the fallback CSV.** Also use the CSV path as the escape hatch for anything the automated decoders misclassify.

---

## Recommendations

1. **Bitcoin module in Python with `embit`** (descriptor parsing is the differentiator) + a thin Esplora client hitting **blockstream.info/api primary (~50 rps public), mempool.space secondary (~5 rps polite)**, global token-bucket + 429 backoff, immutable txid-keyed local cache in SQLite. Accept descriptors, xpubs (all SLIP-132 forms), and bare addresses. Gap limit 20 default, configurable, independent per external/change chain, account-index gap 2. If TS is mandated instead: `@scure/bip32` + `@scure/btc-signer`, accept xpub+purpose only (skip descriptors).
2. **No heuristics for change on xpub wallets** — derive the full owned-scriptpubkey set and classify deterministically (change = owned `/1/*` output; self-transfer = owned output in another tracked wallet). Reserve the BlockSci heuristic stack (script-type + fresh-address + round-number, ≥2 agreeing) for watch-only addresses, and route ambiguity to a dashboard review queue.
3. **Fee handling**: use Esplora's per-tx `fee`; prorate across non-change outputs on multi-sends; make self-transfer-fee treatment (micro-disposal vs capitalize) a policy flag.
4. **Ordinals**: per-wallet flag; integrate **Best in Slot v3** (free key) — *not* Hiro (deprecated 2026-03-09; successor is Xverse's API). Tag inscription UTXOs and reclassify marketplace PSBT swaps; add a dust+envelope detector for unflagged wallets. No sat-level tracking.
5. **Cosmos: vendor `staketaxcsv` as the ingestion adapter** (it is Python, keyless, 30+ chains, emits a normalized CSV). Map its default CSV into your canonical schema. Only fall back to raw LCD (`rest.cosmos.directory/{chain}`, dual sender/recipient event queries, offset pagination) for chains/patterns it misses. Skip Mintscan API (no real free tier).
6. **Priority order for long-tail build-out**: (1) Bitcoin — full first-class support; (2) Cosmos via staketaxcsv; (3) XRP via native `account_tx` on xrplcluster.com (trivial, always do); (4) Tron via TronGrid free key (only if wallets exist); (5) TON via tonapi.io events / toncenter v3 (only if wallets exist); (6) Sui via `suix_queryTransactionBlocks` + balanceChanges (only if wallets exist); (7) everything else → manual CSV.
7. **Universal fallback CSV schema** (superset of staketaxcsv/Koinly so their exports map losslessly; one row = one ledger event):
   ```
   timestamp_utc, chain, wallet_id, tx_hash, action,
   sent_asset, sent_amount, received_asset, received_amount,
   fee_asset, fee_amount, counterparty, fmv_usd_override, tag, source, notes
   ```
   `action` enum: `trade | transfer_in | transfer_out | self_transfer | income_staking | income_airdrop | income_interest | income_other | spend | gift_sent | gift_received | lp_add | lp_remove | bridge_out | bridge_in | nft_buy | nft_sell | fee_only | lost`. A `trade` row with both sent and received legs populated feeds the execution-price engine identically to decoded on-chain swaps (both legs known → implied price), preserving the killer feature even for manually imported chains. `fmv_usd_override` is the manual escape hatch for income events; `wallet_id` is mandatory to keep wallet-by-wallet lot tracking intact for 2025+.

Sources: [mempool.space API docs](https://mempool.space/testnet/docs/api), [Bitcoin API comparison (Spark)](https://www.spark.money/tools/bitcoin-api-comparison), [Esplora rate-limit issues #302](https://github.com/Blockstream/esplora/issues/302)/[#449](https://github.com/Blockstream/esplora/issues/449), [Blockstream Explorer API launch](https://blog.blockstream.com/introducing-the-new-blockstream-explorer-api-faster-easier-and-more-transparent/), [electrs large-address issue #1047](https://github.com/romanz/electrs/issues/1047), [BlockSci change heuristics](https://citp.github.io/BlockSci/reference/heuristics/change.html), [Möser & Narayanan FC'22](https://fc22.ifca.ai/preproceedings/87.pdf), [embit](https://embit.rocks/), [python-hdwallet](https://github.com/talonlab/python-hdwallet), [swan xpub-tool](https://github.com/swan-bitcoin/xpub-tool), [Hiro Ordinals API (deprecation notice)](https://docs.hiro.so/en/apis/ordinals-api), [Best in Slot API](https://docs.bestinslot.xyz/reference/api-reference/ordinals-and-brc-20-and-runes-and-bitmap-v3-api-mainnet+testnet+signet/inscriptions), [staketaxcsv](https://github.com/hodgerpodger/staketaxcsv), [cosmos-sdk txs pagination issue #10511](https://github.com/cosmos/cosmos-sdk/issues/10511), [Mintscan API](https://api.mintscan.io/), [xrplcluster](https://xrplcluster.com/), [XRPL public servers](https://xrpl.org/docs/tutorials/public-servers), [account_tx](https://xrpl.org/account_tx.html), [XRPSCAN docs](https://docs.xrpscan.com/), [TronGrid rate limits](https://developers.tron.network/reference/rate-limits), [toncenter rate limits](https://docs.ton.org/api/rate-limit), [tonapi free limits](https://docs.tonconsole.com/tonapi/dapp/free-limits), [suix_queryTransactionBlocks](https://docs.sui.io/sui-api-ref), [Blockberry Sui API](https://docs.blockberry.one/reference/sui-quickstart)