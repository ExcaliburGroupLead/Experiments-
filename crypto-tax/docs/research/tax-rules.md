# US Crypto Tax Rules as Engine Requirements — TY2019→2026 (verified Aug 2026)

Scope: requirements for a personal, local-first tax engine. Legal facts verified via web sources Aug 2026; each item tagged **[MUST]** (compliance/non-negotiable), **[SHOULD]** (strongly advisable), **[USER-CHOICE]** (gray area — engine must expose a per-category configurable position with a documented rationale).

---

## 0. Regulatory baseline snapshot (as of Aug 2026)

| Authority | Subject | Status |
|---|---|---|
| Notice 2014-21 (+FAQs) | Crypto = property; income at FMV on receipt | In force; still the foundational guidance |
| Rev. Rul. 2019-24 | Hard forks / airdrops = ordinary income at dominion & control | In force |
| Rev. Rul. 2023-14 | Staking rewards = income at dominion & control, FMV then | In force; *Jarrett II* (filed Oct 2024) challenging it, unresolved |
| Notice 2023-27 | NFT collectibles look-through, §408(m) / 28% rate | In force (interim guidance; final guidance never issued) |
| CCA 202302011 | No worthlessness deduction while token still trades > $0 | In force (non-precedential but the IRS's stated position) |
| T.D. 10000 / Treas. Reg. §1.1012-1(j), §1.6045 | Wallet-by-wallet basis from 1/1/2025; FIFO default; broker 1099-DA | In force |
| Rev. Proc. 2024-28 | Safe harbor: allocate pre-2025 universal lots to wallets | In force; **global-allocation deadline = due date incl. extensions of the 2025 return (Oct 15, 2026) — still open** |
| Notice 2025-7 → Notice 2026-20 | Relief: taxpayer's own contemporaneous records/standing orders satisfy spec-ID for broker-held assets | Extended **through Dec 31, 2026** (Notice 2026-20, Mar 18, 2026) |
| T.D. 10021 (DeFi front-end "broker" rule) | Repealed | Nullified via CRA (H.J.Res. 25, signed Apr 10, 2025); cannot be reissued in substantially similar form. **No DeFi 1099-DAs, ever, under current law** |
| §1091 wash sales | Does **not** apply to digital assets (property, not securities/stock) | Still true for TY2025 & TY2026. Lummis PARITY Act (S., Jun 2025) + Miller-Horsford House draft (Dec 2025, W&M hearing Jun 9, 2026) would extend wash-sale + optional §475 mark-to-market — **not enacted as of Aug 2026** |
| OBBBA (Jul 2025) | No crypto-specific provisions; made TCJA suspension of misc. itemized deductions **permanent** (from 2026) | Kills the "abandonment loss" deduction route permanently for investors |
| White House PWG report (Jul 30, 2025) | Asked Treasury/IRS for guidance on wrapping, de minimis, staking/mining review, securities-loan treatment for crypto lending | Recommendations only — no guidance issued yet; confirms wrapping/LP/lending remain officially unaddressed |

---

## 1. Lot tracking & cost-basis methods

- **[MUST]** Lot-level ledger: every acquisition creates a lot {asset, quantity, wallet/account, acquisition datetime (to the second — holding period and spec-ID need it), unit basis in USD, source (buy/income/transfer-in/fork...), tx hash}. Every disposal consumes lots and records {proceeds, basis, holding period ST/LT, disposal method used}.
- **[MUST]** **Wallet-by-wallet (per account) lot tracking is mandatory for all dispositions on/after Jan 1, 2025** (Treas. Reg. §1.1012-1(j), T.D. 10000). Lots live in a specific wallet/exchange account; a sale from wallet A may only consume wallet A's lots.
- **[MUST]** **Universal (pooled) tracking for pre-2025 tax years** — that's how the old FAQ regime worked and how prior returns were filed. Engine must run universal mode for TY≤2024 and per-wallet mode for TY≥2025 *in the same continuous history*.
- **[MUST]** **FIFO is the default** within a wallet absent adequate specific identification. Engine's compliance baseline = per-wallet FIFO.
- **[MUST]** Transfers between the user's own wallets are **non-taxable** and carry basis + holding period to the destination wallet. This forces a **transfer-matching subsystem** (match withdrawal→deposit across wallets/exchanges by asset/amount/time/tx-hash); an unmatched deposit otherwise becomes phantom zero-basis income, an unmatched withdrawal a phantom disposal. This is the single largest correctness burden at 200k txs.
- **[MUST]** Side-by-side FIFO / LIFO / HIFO computation per tax year with delta report — but clearly label which method was *actually elected/filed* per year; the others are simulations. Methods other than FIFO are legally "specific identification with a standing rule," not freestanding methods.
- **[SHOULD]** Long/short-term split uses trade-date; holding period tacks on transfers and on carryover basis positions (e.g., wrapped assets if treated as non-taxable).

## 2. Rev. Proc. 2024-28 transition (pre-2025 universal lots → wallets)

- **[MUST]** Implement the safe-harbor allocation: take all lots with "unused basis" as of **Jan 1, 2025 00:00** and allocate them to the wallets where units were actually held at that moment. Requires a **holdings snapshot per wallet as of 1/1/2025** (units per asset per wallet) — engine must be able to reconstruct this from history and let the user confirm/override.
- **[MUST]** Support both allocation styles and record which was used (allocation is **one-time and irrevocable**):
  - **Specific unit allocation** — user maps identified lots to identified wallets; must have been completed before the **first sale/disposition of that asset on/after 1/1/2025** (or return due date if earlier relevant) — for an active trader this window is long gone, so it's mostly a *documentation-of-what-was-done* mode.
  - **Global allocation** — a written ordering rule (e.g., "highest-basis lots to wallets alphabetically," "oldest lots to Coinbase first"), rule established by 1/1/2025, with the actual allocation **completed by the due date incl. extensions of the 2025 return — Oct 15, 2026**. If the user filed an extension, **the engine can still execute this now (Aug 2026)**; treat as a launch-critical feature.
- **[MUST]** Emit a signed/timestamped allocation report (rule text, snapshot, resulting per-wallet lots) for the user's records — the safe harbor is conditioned on maintaining "sufficient records," and it's void if allocation contradicts previously filed returns.
- **[MUST]** Allocated totals must reconcile to prior filed returns (see §11): sum of allocated remaining basis/units = units on hand per last filed year. Engine must hard-check this.
- **[SHOULD]** If the user missed the safe harbor entirely, fall back to a documented reasonable allocation and flag audit risk; do not silently continue universal tracking into 2025+.

## 3. Specific identification / HIFO mechanics

- **[MUST]** Spec-ID requires **adequate identification of the units sold** (wallet, acquisition date, basis) — HIFO/LIFO are just standing spec-ID rules. Per-wallet only from 2025 (cannot HIFO across wallets).
- **[MUST — the answer to the core question]** *Can a local engine's recorded designation satisfy spec-ID?* **Yes, currently, for both custody types:**
  - **Self-custody wallets**: taxpayer's own books and records identifying the units (or a standing order) made **no later than the date and time of the sale** satisfy §1.1012-1(j).
  - **Broker-held (Coinbase etc.)**: the regs nominally require telling the broker at/before sale, but **Notice 2025-7 (TY2025) and Notice 2026-20 (TY2026)** allow the taxpayer's **own contemporaneous books-and-records entries or standing orders** instead, through **Dec 31, 2026**. From 1/1/2027 (unless extended again), spec-ID for broker-held assets must be communicated to the broker (standing instruction like "HIFO" set in Coinbase settings counts) — engine should warn about this cliff and reconcile against the broker's method rather than assume its own.
- **[MUST]** **Contemporaneity engine**: designations must be *timestamped when made*. A designation recorded after the disposal date is retroactive and non-compliant for 2025+; engine must (a) support standing rules (per-wallet HIFO/LIFO/spec) that auto-apply at ingest time and log an immutable designation record, and (b) visually distinguish contemporaneous vs retroactive designations. For pre-2025 years, retroactive method application from complete records was universal industry practice under old FAQs 39–41 — allow it, but label it.
- **[SHOULD]** Store the four old-FAQ evidentiary fields per lot/disposal: acquisition date+time, basis+FMV at acquisition, sale date+time, FMV at sale.

## 4. Income events (ordinary income; feeds lot creation at FMV basis)

- **[MUST]** **Staking rewards** (Rev. Rul. 2023-14): ordinary income at FMV when the taxpayer gains **dominion & control** (can sell/transfer). Engine implications: locked/vesting rewards (e.g., unclaimed protocol rewards, locked ETH pre-Shapella-style) are *not* income until claimable/claimed — model a per-protocol "income recognition point" = **[USER-CHOICE]** between (a) each accrual/epoch, (b) at claim tx. Track *Jarrett II*; if the taxpayer-favorable "no income until disposal" position ever wins, engine should be able to re-run with rewards as zero-basis created property = **[USER-CHOICE]** (aggressive, litigation position).
- **[MUST]** **Airdrops & hard forks** (Rev. Rul. 2019-24): ordinary income at FMV when received with dominion & control; basis = FMV; unwanted/unclaimed airdrops not income until claimed. Spam/dust airdrops on EVM chains: **[USER-CHOICE]** to mark as spam (0 income, 0 basis, hidden) — practical necessity at 200k txs.
- **[MUST]** **Mining**: income at FMV on receipt; if a trade/business → Schedule C + SE tax; hobby → other income. **Staking is not currently SE-taxable for a passive investor** (no explicit guidance) — engine tags income by type {staking, mining, interest/lending, LP fees, referral, cashback, airdrop, fork} and lets the user route each type to Schedule 1 "other income" vs Schedule C = **[USER-CHOICE]**.
- **[MUST]** **FMV at receipt** for every income event — this is where the user's execution-price engine can't help (no counterleg); external price fallback is legitimate here. Record the price source per income event for audit.
- **[SHOULD]** Annual ordinary-income summary by category and by payer/protocol (maps to 1099-MISC boxes Coinbase may issue for staking ≥$600).

## 5. DeFi gray areas — per-category configurable positions

No IRS guidance exists for any of these (confirmed by the Jul 2025 White House report demanding Treasury/IRS guidance on wrapping, lending, staking mechanics; nothing issued as of Aug 2026). The engine **[MUST]** implement each as a policy switch with both computations available, a per-category (even per-protocol) override, and a "positions memo" export documenting what was chosen. Defaults suggested below.

- **[USER-CHOICE] LP deposit/withdraw** (Uniswap V2-style pool tokens, V3 NFT positions, Curve, etc.):
  - Position A (conservative, most common in commercial software): deposit = taxable disposal of both legs for LP token at FMV; withdraw = disposal of LP token for the two assets.
  - Position B (aggressive): non-taxable contribution/redemption (§721-like "continuing interest" analogy); LP token carries the summed basis; gains recognized only on eventual asset sale; LP *fee accrual* recognized at withdrawal.
  - Engine must track V3 positions as NFTs with per-position accounting either way.
- **[USER-CHOICE] Wrapping (ETH↔WETH, SOL↔wSOL)**: A = taxable disposal (literal reading, conservative); B = non-taxable (1:1 same-asset claim, dominant practitioner position; explicitly on the IRS guidance wishlist). Default B; if B, wrapped lot inherits basis + holding period.
- **[USER-CHOICE] Bridging same asset cross-chain**: A = non-taxable self-transfer (dominant position when the received asset is economically identical — basis and holding period migrate to the destination-chain wallet, which the per-wallet engine must support); B = taxable disposal (conservative; stronger argument when the output is a *different* instrument — canonical vs bridged USDC.e, wormhole-wrapped assets, LSD conversions). Engine should classify bridge outputs (same-asset vs different-asset) and allow the choice per bridge/asset pair.
- **[USER-CHOICE] Lending deposits (Aave aTokens, Compound cTokens)**: A = taxable exchange for the receipt token; B = non-taxable deposit (receipt token = evidence of deposit). Sub-choice for yield: cToken appreciation / aToken rebase recognized as (i) interest income as it accrues, (ii) income at withdrawal, or (iii) capital gain at redemption (only coherent under Position A).
- **[USER-CHOICE] Rebase / elastic-supply tokens (stETH, OHM-era, ampl)**: (i) income at each rebase at FMV (technically defensible under 2023-14 logic, computationally heavy — engine would need daily balance snapshots), (ii) no income, adjust per-unit basis, recognize at disposal (practical default for negative rebases especially), (iii) income at claim for discrete-claim designs.
- **[USER-CHOICE] On-chain perps (GMX/dYdX-style)**: realized PnL as capital gain/loss at position close vs §1256 treatment (almost certainly unavailable — not regulated futures contracts; do not default to it). Funding payments = ordinary income/expense.
- **[MUST]** Whatever positions are chosen must be applied **consistently across years** and any change of position flagged (see §11).

## 6. NFTs / collectibles

- **[MUST]** Per-asset (or per-collection) **collectible flag** driving Notice 2023-27 look-through: NFT referencing art/gems/etc. → §408(m) collectible → **LTCG capped at 28%** (feeds Schedule D 28%-Rate-Gain Worksheet). Most PFP/art NFTs plausibly collectibles; utility/game/domain NFTs plausibly not = **[USER-CHOICE]** per collection, default "collectible" for art.
- **[MUST]** NFT buys/sells in ETH/SOL are two-sided: disposal of the crypto leg + acquisition of the NFT (and vice versa). Mints: basis = mint cost + gas. Royalties received = ordinary income (creator scenario).
- **[SHOULD]** Free NFT mints/airdrops → income at FMV if determinable, else $0 basis note.

## 7. Losses: worthless / rugged / scam tokens

- **[MUST]** Per CCA 202302011: **no deduction for mere decline to near-zero while the token still trades anywhere above $0**. Worthlessness/abandonment losses for investors were §67 misc. itemized deductions — suspended 2018–2025 and **permanently eliminated by OBBBA from 2026** ⇒ the abandonment route is effectively dead.
- **[MUST]** The only reliable route = **actual disposal**: sell for de-minimis consideration or affirmatively dispose (there are marketplaces for this). Engine must recognize burn-address sends and $0.000x sales as closed dispositions realizing capital loss, and provide a "**realize dead lots**" report listing rugged/zero-liquidity holdings with unrealized losses so the user can dispose before year-end. **[USER-CHOICE]**: treat a send to a canonical burn address (0x...dead, 0x0) as a disposal at $0 proceeds (defensible) vs abandonment (no deduction).
- **[SHOULD]** Theft/scam losses (drained wallet, fraud): post-TCJA personal theft losses disallowed unless federally-declared disaster; profit-motive theft loss under §165(c)(2) is a contested but used position (some 2024–25 IRS memos allow investment-scam theft losses). Tag stolen lots as **[USER-CHOICE]**: (a) no deduction (conservative), (b) §165(c)(2) theft loss in year of discovery, (c) frozen (no treatment) — never silently drop them from the ledger.

## 8. Fees & gas

- **[MUST]** Acquisition-side fees (trading fee, gas on a buy/mint) **capitalize into basis**; disposition-side fees **reduce amount realized**. This must interoperate with execution-price capture (fee legs excluded from implied price, then re-applied to basis/proceeds).
- **[MUST]** Fees paid in crypto are themselves **disposals of the fee asset** (gas in ETH = micro-disposal of ETH at FMV): at 200k txs this generates enormous micro-disposal volume — engine must compute it (a **[USER-CHOICE]** toggle to ignore sub-$X fee disposals is an accuracy/practicality tradeoff, non-compliant strictly, common in practice).
- **[USER-CHOICE] Gas on self-transfers / approvals / claims**: (a) nondeductible personal expense (conservative default), (b) add to basis of the related asset, (c) investment expense (dead post-OBBBA).
- **[USER-CHOICE] Gas on failed transactions** (huge for snipe bots): no guidance. (a) nondeductible (conservative), (b) capital loss ($0 proceeds disposal of the gas ETH — weak but argued), (c) Schedule C expense if trader-in-business. Engine must at least *detect and total* failed-tx gas per year.

## 9. Wash sales / legislation watch

- **[MUST]** §1091 does **not** apply to digital assets for TY2025 or TY2026 — loss harvesting with immediate rebuy remains legal. Engine must *not* disallow crypto losses by default.
- **[SHOULD]** Ship a wash-sale computation module behind a flag anyway: (a) PARITY Act / Miller-Horsford would apply §1091 (30-day) to digital assets and add elective §475 mark-to-market for traders — advanced through W&M hearings Jun 9, 2026, plausibly enactable with a future effective date; (b) tokenized equities/security tokens may *already* be securities subject to §1091; (c) a wash-sale simulator ("what would my liability be if enacted") is cheap given lot data.
- **[SHOULD]** Also behind flags: $300 de-minimis exemption and 5-year staking/mining deferral from the pending bills — do not implement as law.

## 10. 1099-DA reconciliation (Coinbase et al.)

- **[MUST]** Model what brokers actually send: **TY2025 forms (received early 2026): gross proceeds only** — date/time, units, asset, proceeds; **no basis** for most rows. **TY2026+: basis only for "covered" assets** (acquired *and* held at that broker on/after 1/1/2026); anything transferred in from a wallet or acquired pre-2026 = **noncovered (Box 9 checked, basis blank)**. Key boxes: 1a asset code, date/time, units, gross proceeds, basis (if covered), noncovered checkbox, transfer-in info (12a units / 12b date). Some brokers optionally include tx IDs/addresses.
- **[MUST]** Reconciliation engine: match each 1099-DA row to an internal disposal by (asset, timestamp±tolerance, quantity, proceeds, tx id when present); classify {matched-agree, matched-proceeds-mismatch, matched-basis-mismatch, on-form-not-in-ledger, in-ledger-not-on-form}; output an exceptions report. IRS CP2000-style matching on gross proceeds starts with TY2025 — **total proceeds per broker on the return must be ≥ / explainably ≠ the 1099-DA total**.
- **[MUST]** Form 8949 grouping for 2025+: new digital-asset checkbox categories — transactions **on a 1099-DA with basis reported**, **on a 1099-DA without basis**, and **not on any 1099-DA** (self-custody/DeFi) — engine must bucket every disposal into the right 8949 part/box and support basis-correction adjustment columns (codes/adjustments, e.g. code B) when the broker's covered-basis is wrong (broker doesn't know FIFO-vs-HIFO or your transferred-in basis).
- **[MUST]** DeFi/self-custody activity will **never** get a 1099-DA (T.D. 10021 repealed via CRA, Apr 2025) — the engine is the sole source of truth there; no reconciliation expected.
- **[SHOULD]** Import 1099-DA data via broker CSV; also ingest legacy Coinbase "gain/loss report" / 1099-MISC (staking income) for prior years.

## 11. Prior-return reconciliation (opening state)

- **[MUST]** **Opening-state import**: ingest (a) prior Form 8949 rows (PDF/CSV) and Schedule D totals per filed year, (b) prior software lot/closing-position exports (CoinTracker/Koinly/TaxBit/CoinTracking CSV formats), (c) capital-loss carryforward, and reconstruct **as-filed remaining lots** (units + basis + acquisition dates per asset). This as-filed lot set — not a from-zero recomputation — is the authoritative opening inventory for the next unfiled year and the input to the Rev. Proc. 2024-28 allocation.
- **[MUST]** **Divergence engine**: recompute history from raw chain/exchange data and diff against as-filed per year: {units disposed, proceeds, basis, gain, ending inventory}. Classify divergences: missing wallets, wrong prices (the user's core complaint), duplicate/missing transfers, method drift.
- **[MUST]** Present the amend-vs-prospective decision per year with the correct legal frame:
  - Basis/lot-selection errors are **errors, not accounting-method changes** → fix = **amended return (1040-X)**, no Form 3115. Refund claims generally limited to **3 years from filing** (as of Aug 2026: TY2023+ typically amendable for refund; older years only worth amending if tax was *underpaid* — no statute if fraud, 6 yr if >25% understatement).
  - **Prospective adjustment** (keep filed years as-is, use as-filed lots as opening state going forward) is the practical default when deltas are small or years are closed — but the engine must then **force-carry the as-filed basis**, not the recomputed basis (no double-using basis already deducted). Flag that Rev. Proc. 2024-28's safe harbor requires the allocation to be consistent with filed returns — recomputed-but-not-amended history can void it.
  - **[USER-CHOICE]** per year: amend / prospective-carry / hybrid (amend open years, carry closed ones). Engine generates amended 8949s + a delta memo either way.
- **[SHOULD]** Immutable "filed snapshot" per tax year (lots, method, positions config, report hashes) so future recomputes never silently rewrite a filed year.

## 12. Outputs & estimated tax

- **[MUST]** Per year: Form 8949 (all parts/boxes, ST/LT, adjustment codes), Schedule D incl. 28% collectibles worksheet + loss carryforward, ordinary-income schedule by category (Schedule 1 / Schedule B-ish detail / Schedule C-ready if elected), the Form 1040 digital-asset question answer, and a lot-level audit trail (every disposal → consumed lots → acquisition tx hashes).
- **[MUST]** Export as CSV + IRS-format 8949 (and TXF/TurboTax- & 8949-attachment-PDF **[SHOULD]**) — at 200k txs, per-row 8949 entry is impossible; support the "attach statement, summarize per box" pattern.
- **[SHOULD]** **Estimated-tax module**: crypto gains have no withholding → §6654 underpayment penalties are the practical bleed. Compute YTD realized gain + income, apply safe harbors (pay ≥90% of current-year liability or 100%/110% of prior-year (AGI >$150k) via equal quarterly 1040-ES installments; annualized-installment method for lumpy trading years), output per-quarter payment targets. This is a killer companion feature to real-time execution pricing.
- **[SHOULD]** Positions memo generator: one document listing every [USER-CHOICE] setting + rationale, per year — this is the audit-defense artifact.

---

## Recommendations

1. **Build the ledger bi-modal from day one**: universal pooling for TY≤2024, per-wallet for TY≥2025, joined by a first-class **Rev. Proc. 2024-28 allocation step** (snapshot at 2025-01-01T00:00Z, global-allocation rule executor, irrevocable signed report). If the user is on extension for TY2025, this feature has a **hard real-world deadline of Oct 15, 2026** — prioritize it.
2. **Make disposal-method designation an event, not a report-time computation**: standing per-wallet rules (FIFO/LIFO/HIFO/spec) applied at ingest with immutable timestamps. That is exactly what Notices 2025-7/2026-20 make sufficient through 2026, and it future-proofs against the 2027 broker-communication cliff (where the engine flips to *reconciling against* Coinbase's standing-order setting instead of overriding it).
3. **Implement gray areas as a typed policy object** (`{lp: A|B, wrap: A|B, bridge: per-pair, lending: ..., rebase: ..., failedGas: ...}`) versioned per tax year, with both computations cached so the dashboard can show the tax delta of each position — same UX pattern as the FIFO/LIFO/HIFO delta view. Suggested defaults: wrap=non-taxable, bridge(same asset)=non-taxable, LP=taxable (conservative), lending deposit=non-taxable + income-at-claim, failed gas=nondeductible.
4. **Treat transfer-matching as the core correctness engine** (self-transfers, bridges, exchange deposits/withdrawals). Every unmatched edge should surface as a dashboard exception, because each one silently corrupts wallet-level basis under the 2025 regime.
5. **Do not implement wash sales, de minimis, or staking deferral as law** — ship them as simulators. Re-check legislation (PARITY Act / Miller-Horsford) each filing season; nothing enacted as of Aug 2026.
6. **1099-DA reconciliation is a diff tool, not an import source of truth**: gross-proceeds totals must tie out per broker; basis fields (2026+) will usually be wrong or blank for a multi-wallet power user — engine supplies basis via 8949 adjustment codes.
7. **Opening state comes from filed returns, not recomputation**: build the prior-8949/prior-software importer before the full-history recompute, and make "as-filed carry vs amend" an explicit, per-year, logged decision. Never let a recompute silently change a filed year.
8. **Route all income-event FMV through the fallback price service with per-event source logging**; execution-derived pricing (the killer feature) covers disposals/swaps, not income receipts.

## Sources

- [RSM — Rev. Proc. 2024-28 safe harbor](https://rsmus.com/insights/tax-alerts/2024/end-universal-wallet-rev-proc-2024-28-safe-harbor-relief.html) · [The Tax Adviser — universal accounting ends](https://www.thetaxadviser.com/news/2024/oct/universal-accounting-for-digital-assets-concludes-but-safe-harbor-available/) · [AICPA Rev. Proc. 2024-28 FAQs](https://www.aicpa-cima.com/resources/article/digital-asset-safe-harbor-rev-proc-2024-28-faqs) · [CoinTracker deadline detail](https://www.cointracker.io/blog/rev-proc-2024-28)
- [RSM — Notice 2025-7 relief](https://rsmus.com/insights/tax-alerts/2025/temporary-relief-digital-assets-sold-broker-irs-notice-2025-7.html) · [Journal of Accountancy — Notice 2026-20 extension through 2026](https://www.journalofaccountancy.com/news/2026/mar/adequate-identification-relief-extended-through-2026/) · [Current Federal Tax Developments — Notice 2026-20 technical review](https://www.currentfederaltaxdevelopments.com/blog/2026/3/18/extension-of-temporary-relief-for-digital-asset-identification-a-technical-review-of-notice-2026-20)
- [IRS — final broker regs & guidance (T.D. 10000)](https://www.irs.gov/newsroom/final-regulations-and-related-irs-guidance-for-reporting-by-brokers-on-sales-and-exchanges-of-digital-assets) · [The Tax Adviser — 1099-DA reporting maze (Mar 2026)](https://www.thetaxadviser.com/issues/2026/mar/navigating-the-form-1099-da-reporting-maze/) · [IRS — Understanding your Form 1099-DA](https://www.irs.gov/businesses/understanding-your-form-1099-da) · [Instructions for Form 8949 (2025)](https://irs.gov/instructions/i8949)
- [Current Federal Tax Developments — H.J.Res. 25 / T.D. 10021 repeal](https://www.currentfederaltaxdevelopments.com/blog/2025/4/11/the-demise-of-defi-broker-reporting-an-analysis-of-hj-res-25-and-the-overturned-td-10021) · [Cooley — DeFi broker repeal](https://www.cooley.com/news/insight/2025/2025-04-21-congress-repeals-digital-asset-regulations-applicable-to-decentralized-finance-platforms)
- [Fenwick — Rev. Rul. 2023-14](https://www.fenwick.com/insights/publications/irs-issues-revenue-ruling-2023-14-on-staking) · [DLx Law — Jarrett II status](https://dlxlaw.com/news-events-blog/irs_tax-treatment-of-crypto-rewards/)
- [IRS Notice 2023-27 (PDF)](https://www.irs.gov/pub/irs-drop/n-23-27.pdf) · [McDermott — NFT collectibles](https://www.mwe.com/insights/irs-releases-notice-on-the-taxation-of-nfts-as-collectibles/)
- [IRS CCA 202302011 (PDF)](https://www.irs.gov/pub/irs-wd/202302011.pdf) · [ASKramer — worthless/abandoned crypto](https://www.askramerlaw.com/publications/are-crypto-losses-tax-deductible-as-worthless-or-abandoned-property) · [Katten — OBBBA misc. itemized deductions permanent](https://katten.com/the-OBBBA-act-key-year-end-tax-changes-for-private-wealth-clients)
- [Lummis — digital asset tax bill](https://www.lummis.senate.gov/press-releases/lummis-unveils-digital-asset-tax-legislation/) · [Ways & Means — Jun 9, 2026 digital asset tax hearing](https://waysandmeans.house.gov/2026/06/09/new-legislation-modernizes-tax-rules-for-digital-assets-improving-access-to-a-growing-market-and-maintaining-americas-competitive-advantage/) · [The Block — Miller-Horsford framework](https://www.theblock.co/post/383433/bipartisan-house-lawmakers-unveil-crypto-tax-framework-with-stablecoin-safe-harbor-staking-deferral-bloomberg) · [TokenTax — wash sale status 2026](https://tokentax.co/blog/wash-sale-trading-in-crypto)
- [The Tax Adviser — White House digital asset tax recommendations](https://www.thetaxadviser.com/issues/2026/jan/white-house-makes-recommendations-on-digital-asset-transactions/) · [MoFo — White House crypto report takeaways](https://www.mofo.com/resources/insights/250806-key-takeaways-from-the-white-house-crypto-report)
- [Engineered Tax Services — amend vs Form 3115](https://engineeredtaxservices.com/amending-vs-form-3115-fixing-tax-errors-the-right-way/) · [IRS Form 3115 instructions](https://www.irs.gov/instructions/i3115)