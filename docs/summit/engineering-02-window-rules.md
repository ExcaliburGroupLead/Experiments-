# Engineering 2 · Custom challenge scoring

**Simple by default, customizable by choice.** This checkpoint implements a pure evaluator for an explicitly separate personal plan. It has no app caller or persistence hook. The [existing scorer and archive behavior](2026-12-24-format-qa.md) still govern every installed plan. The numbers in these tests are synthetic and confer no approval on template thresholds.

## Try the API

The canonical [native module](../../challenge-app/summit-mobile/lib/core/windowRules.ts) reaches the web core via the existing copy script. Run these commands from the repository root with the clients’ dependencies installed.

```sh
node challenge-app/summit-mobile/scripts/copy-core.mjs --check
node --test challenge-app/{summit,summit-mobile}/tests/{window-rules,format-review}.test.ts
```

For a personal version, use the existing `clonePlan` and `freezePlan` with fresh plan and attempt IDs. A new edition needs its own frozen attempt. This example assumes those functions and the new API are imported from the same client's core.

```ts
const plan = clonePlan(template('read30'), 'personal-reading')
const attempt = freezePlan(plan, '2027-01-01', 'example-run', 'America/Chicago', 3)
const snapshot = parseRules({
  format: 'summit-custom-rules-1',
  attempt,
  success: {kind: 'perTask', overrides: [{kind: 'qualifyingDays', taskId: 'read', minimum: 25}]},
})
const result = evaluateRules(snapshot, [
  {attemptId: attempt.id, id: 'entry-1', revision: 1, taskId: 'read', day: '2027-01-01', amount: 10},
], new Date('2027-01-03T18:00:00Z'))
// One qualifying day toward 25. Finished and won are both false.
```

## Scoring contract for review

- **Scheduled tasks.** Empty per-task overrides retain the plan's daily check, quantity, duration, selected weekdays and seven-day quotas. Weekly blocks start on the attempt date. Live progress includes today's qualifying activity. Block closure and a strict shortfall wait for the next tracking day. Weekly progress exposes distinct qualifying dates per block. A surplus cannot transfer between weeks.
- **Window rules.** A per-task `total` interprets that task's target as an amount over the window. A per-task `qualifyingDays` counts dates reaching the task's daily target. A plan-wide `completeDays` counts dates when every required task scheduled that day qualifies. Dates with zero required tasks never count. Whole-day rules reject required weekly quotas, which have no fixed daily slot. The parser rejects unreachable minima, duplicated overrides, mandatory tasks with no dates and extra schema fields.
- **Miss and finish.** A closed gap under restart policy returns `review`. Continue policy keeps recording with the same threshold. Window-wide targets settle at the end. An explicit `finish: 'early'` permits an earlier win once every required target is met. Otherwise the last day stays open until its cutoff. Late corrections can change either result. Confirming a miss, applying a restart, locking an award and managing retired attempts remain outside the evaluator.
- **Attribution.** Supply an instant and the frozen attempt zone and cutoff. Each event carries the selected actual date and a quantity in the task's unit. Entry timestamps have no scoring role. Pre-start, future, after-end and unscheduled rows score zero. A consumer must separately reject future-dated submissions at write time. The evaluator cannot determine when a row was originally submitted. No new zone change policy is implied.
- **Corrections.** Highest revision per event ID replaces the whole event before date filtering. Zero retracts an event. Repeated identical revisions count once. Conflicting retries or reassignment of an ID to another task are errors. Stable ordering and compensated sums protect fractional targets. Optional task progress stays separate from the outcome. Linked goal allocations, cross-device revision assignment and conflict resolution remain the caller's responsibility.
- **Compatibility.** The custom envelope includes the immutable attempt, edition, rules and finish mode. All five reserved preset IDs are rejected here. Standard 75 Hard and Soft stay on their original run paths, including their photo, rest and restart behavior. Never extract the inner attempt for a v4 write because doing so would drop its success contract. Archive import/export needs explicit version support before activation. The current calendar helpers still assume the host can represent every relevant calendar date. Historic civil dates skipped entirely by a time-zone change need additional testing.

## Next three implementation steps

Estimates assume one engineer, exclude waiting for product decisions and are planning ranges.

1. **Freeze the contract and event adapter** (2–3 days, medium risk). Decide early-award corrections, rest exemptions, explicit strict-miss confirmation and the unit/precision policy. Map verified allocations to stable event IDs with retry and correction tests.
2. **Version storage and recovery** (4–6 days, high risk). Store the complete envelope alongside immutable history. Reject unsupported restores before replacement. Prove round-trip, old-reader behavior, conflicting edits and recovery on two devices with the chosen sync layer.
3. **Connect a private builder and Today trial** (3–5 days, medium risk). Require explicit confirmation of a personal copy. Exercise calendar corrections, optional goals, cancellation, progress and final outcomes through both clients with synthetic attempts before considering rollout.

## Local verification

Node 24.19.0 on the source from draft #18 at `ee7a071` plus this isolated module and tests. Full suites under America/Chicago passed 62/62 web and 157/157 native. Replaying both focused suites under Asia/Kathmandu passed 30/30. The core parity check, full web typecheck and targeted strict TypeScript check of the native module and tests passed. The local mobile checkout shares web dependencies. Full Expo typechecking belongs to the clean GitHub Actions install. No app UI, device, sync, or migration claims follow from these pure API checks.
