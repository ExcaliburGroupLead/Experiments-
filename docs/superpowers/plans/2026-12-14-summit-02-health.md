# Apple Health Implementation Plan

> **For agentic workers** · Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Track completion using the checkboxes. Start only after plan review.

**Goal** — Let people confirm workouts and see step progress on iPhone while preserving a complete manual path.

**Architecture** — Use a local Swift Expo module behind an optional TypeScript provider. Calculate Health contributions in a device-only overlay. Keep independent self-reports separate from imported measurements.

**Tech stack** — Expo SDK 58, React Native, Swift HealthKit, Expo Modules API, TypeScript and Node tests.

**Spec** — [Summit requirements · B1–B4](../specs/2026-12-14-summit.md) · [Roadmap and priorities](../../summit/README.md)

## Global constraints

- Start from the reviewed mobile branch containing the web project. Use Node 24.3+ in the 24.x line. Install locked packages in each affected client with `npm ci` before the first test.
- Each check uses `node:test` and `node:assert/strict` as `assert` unless identified as a physical-device check. Import the named symbols from the files mapped below. Fixture names in each case are local test data.
- Keep the manual and offline mobile path available. No production writes, merges, real health data in fixtures or distribution credentials in Git.
- Request read access only for linked step count and workout types. No write permission, routes or unrelated data.
- Use an explicit IANA zone and cutoff 0–6 a.m. Apply half-open calendar intervals. Strict minimum 45 minutes, two separate workouts, outdoor and timing confirmation.
- The preview requires no native module to load. A real Health test requires a provisioned development build on an actual iPhone. No store release in this plan.
- No Health-derived records in JSON, CSV, sync, analytics, logs, shared status, photos, journal or OS cloud backups.

## Review focus

- Repeated or nonexistent local clock times and travel cannot reassign yesterday (1).
- Replaying a reading cannot add steps, including a lower corrected total (1).
- An empty query is not proof of denial or a zero, and manual entries survive (2).
- Overlapping Watch and third-party sessions and one long workout cannot fill both slots (3).
- A late async response after disconnect cannot expose an old account’s information (4).

## Starting point

Tasks 1–3 can start with synthetic fixtures in parallel with the builder. Use [the activity contract](2026-12-14-summit-01-challenges.md) for integration. [The Apple and Expo references](../../summit/2026-12-14-research.md#technical-and-rule-sources) define the platform boundary. Choose a small local Expo module so the precise permission set and output shape are reviewable. Re-evaluate a maintained bridge if it passes the same contract tests.

---

## File map

Each row is a reviewable change. Run shell commands from the repository root. Stage only the listed paths after inspecting the diff.

| Task | Create and test | Modify |
| --- | --- | --- |
| 1 · Bound the tracking day and reconcile steps | `challenge-app/summit-mobile/lib/health/window.ts`, `challenge-app/summit-mobile/lib/health/steps.ts`, `challenge-app/summit-mobile/tests/health-window.test.ts` | None |
| 2 · Add a read-only HealthKit adapter | `challenge-app/summit-mobile/modules/summit-health/expo-module.config.json`, `challenge-app/summit-mobile/modules/summit-health/ios/SummitHealth.podspec`, `challenge-app/summit-mobile/modules/summit-health/ios/SummitHealthModule.swift`, `challenge-app/summit-mobile/modules/summit-health/index.ts`, `challenge-app/summit-mobile/plugins/withSummitHealth.cjs`, `challenge-app/summit-mobile/lib/health/provider.ts`, `challenge-app/summit-mobile/tests/health-provider.test.ts` | `challenge-app/summit-mobile/app.json`, `challenge-app/summit-mobile/eas.json`, `challenge-app/summit-mobile/package.json`, `challenge-app/summit-mobile/package-lock.json`, `challenge-app/summit-mobile/scripts/archive.py`, `challenge-app/summit-mobile/scripts/snack.mjs` |
| 3 · Match an eligible session to one slot | `challenge-app/summit-mobile/lib/health/match.ts`, `challenge-app/summit-mobile/src/WorkoutReview.tsx`, `challenge-app/summit-mobile/tests/health-match.test.ts` | `challenge-app/summit-mobile/src/Today.tsx`, `challenge-app/summit-mobile/src/ui.tsx`, `challenge-app/summit-mobile/App.tsx` |
| 4 · Keep local evidence out of saved and shared data | `challenge-app/summit-mobile/lib/health/session.ts`, `challenge-app/summit-mobile/src/HealthSettings.tsx`, `challenge-app/summit-mobile/tests/health-device.md`, `challenge-app/summit-mobile/tests/health-session.test.ts` | `challenge-app/summit-mobile/src/Settings.tsx`, `challenge-app/summit-mobile/App.tsx`, `challenge-app/summit-mobile/src/Today.tsx`, `challenge-app/summit-mobile/src/History.tsx`, `challenge-app/summit-mobile/src/store.ts`, `challenge-app/summit-mobile/lib/device.ts`, `challenge-app/summit-mobile/plugins/withSummitHealth.cjs` |

### Task 1 · Bound the tracking day and reconcile steps

**Interfaces**

- Consumes ISO date keys, the frozen attempt zone and cutoff. `Steps={health:number|null,manual:number|null,stale:boolean}`. `blank` has null values and stale false.
- Produces `windowFor(day: string, zone: string, cutoff: number): {startMs:number,endMs:number}` in `window.ts`. `readSteps(old: Steps, n: number|null): Steps` and `effective(s: Steps): number|null` in `steps.ts`.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/health-window.test.ts`. Use America/Chicago for the DST boundary cases. Do not set a global process time zone.

```ts
test('a local day is not always 24 hours',()=>{
  const zone='America/Chicago'
  const length=(d:string)=>{const w=windowFor(d,zone,0)
    return (w.endMs-w.startMs)/3600000}
  assert.equal(length('2027-03-14'),23)
  assert.equal(length('2027-11-07'),25)
  assert.equal(windowFor('2027-03-14',zone,2).startMs,Date.parse('2027-03-14T08:00:00Z'))
  assert.equal(windowFor('2027-11-07',zone,1).startMs,Date.parse('2027-11-07T06:00:00Z'))
})
test('replace snapshots and respect overrides',()=>{
  const s=readSteps(blank,8025)
  assert.equal(effective(readSteps(s,8025)),8025)
  assert.equal(effective(readSteps(s,7900)),7900)
  assert.equal(effective(readSteps({...s,manual:8200},null)),8200)
  assert.equal(effective(readSteps(blank,null)),null)
})
```

- [ ] Run the focused check. Expect missing window and step modules.

```sh
node --test challenge-app/summit-mobile/tests/health-window.test.ts
```

- [ ] Find each local cutoff independently using calendar days and `Intl.DateTimeFormat` with the explicit time zone. Choose the earliest instant for repeated times and the first valid minute after a gap. Keep prior assigned dates stable during travel.

- [ ] Use replacement semantics per interval. A manual override wins until explicitly cleared. Null makes existing data stale. Never convert null into zero, clear an attestation or transmit the snapshot.

- [ ] Verify the same cases and the affected client. Expect zero failures. 

```sh
node --test challenge-app/summit-mobile/tests/health-window.test.ts && npm --prefix challenge-app/summit-mobile run typecheck
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/health/window.ts challenge-app/summit-mobile/lib/health/steps.ts challenge-app/summit-mobile/tests/health-window.test.ts
git commit -m "Define calendar windows and idempotent step snapshots"
```

### Task 2 · Add a read-only HealthKit adapter

**Interfaces**

- Consumes `windowFor` from task 1. `Metric="steps"|"workouts"`; `Workout={id:string,startMs:number,endMs:number,durationSec:number,indoor:boolean|null}`. IDs stay in process memory.
- Produces `provider(native: HealthPort|null): HealthPort` in `provider.ts`. HealthPort has `available(): Promise<boolean>`, `request(metric: Metric): Promise<void>`, `steps(startMs:number,endMs:number): Promise<number|null>` and `workouts(startMs:number,endMs:number): Promise<Workout[]>`. Use `requireOptionalNativeModule` only at the app boundary.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/health-provider.test.ts`. Use a fake native implementation with an empty result and a log of requested metrics. An absent module reports unavailable.

```ts
test('only request the selected metric',async()=>{
  const p = provider(fake)
  assert.equal(await provider(null).available(),false)
  assert.deepEqual(requested,[])
  await p.request('steps')
  assert.deepEqual(requested,['steps'])
  assert.equal(await p.steps(0,1000),null)
  assert.deepEqual(await p.workouts(0,1000),[])
})
```

- [ ] Run the focused check. Expect provider unavailable as an import.

```sh
node --test challenge-app/summit-mobile/tests/health-provider.test.ts
```

- [ ] Add an iOS-only local module and an Expo development profile with expo-dev-client. Import the native module optionally. A missing module returns a manual path with no system prompt. Keep Snack on a null adapter. Include the module, podspec and plugin in the ZIP allowlist.

- [ ] Set `com.apple.developer.healthkit` only on the enabled iOS build. Provide `NSHealthShareUsageDescription` with “Summit reads the steps or workouts you choose to help track your goals on this iPhone.” Never request a write type. Check `HKHealthStore.isHealthDataAvailable()` before linking.

- [ ] Use `HKStatisticsQuery` with cumulative sum for steps and a bounded `HKSampleQuery` for workouts. Read duration, start, end and optional indoor metadata. Carry a stable in-memory reference per workout. Do not fetch routes. Only a positive query returns a match. Show the empty-state copy specified by B2 when no readable result exists.

- [ ] Verify the same cases and the affected client. Expect zero failures. Additionally generate the iOS project in a clean checkout on macOS. Inspect entitlements and build the development scheme. Confirm Expo Go and Android open with manual mode.

```sh
node --test challenge-app/summit-mobile/tests/health-provider.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit-mobile run bundle
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/modules/summit-health/expo-module.config.json challenge-app/summit-mobile/modules/summit-health/ios/SummitHealth.podspec challenge-app/summit-mobile/modules/summit-health/ios/SummitHealthModule.swift challenge-app/summit-mobile/modules/summit-health/index.ts challenge-app/summit-mobile/plugins/withSummitHealth.cjs challenge-app/summit-mobile/lib/health/provider.ts challenge-app/summit-mobile/tests/health-provider.test.ts challenge-app/summit-mobile/app.json challenge-app/summit-mobile/eas.json challenge-app/summit-mobile/package.json challenge-app/summit-mobile/package-lock.json challenge-app/summit-mobile/scripts/archive.py challenge-app/summit-mobile/scripts/snack.mjs
git commit -m "Gate optional HealthKit reads behind a native provider"
```

### Task 3 · Match an eligible session to one slot

**Interfaces**

- Consumes Workout and HealthPort from task 2. `Review={continuous:boolean,outdoor:boolean,spacingConfirmed:boolean,day:string}`. `used` is the list of already accepted workout references for this attempt and day.
- Produces `match(w: Workout, used: Workout[], review: Review, slot: "outdoor"|"either"): "short"|"duplicate"|"overlap"|"gap"|"confirm"|"eligible"` in `match.ts`. `WorkoutReview({onAccept,onDismiss}: ReviewProps)` receives callbacks `(r:Review)=>void` and `()=>void`.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/health-match.test.ts`. Use a 2,700-second outdoor workout `w` starting at 08:00. `ok` confirms all conditions. `second(ms)` produces another ID with the same duration starting ms after the end of w.

```ts
test('duration, overlap, separation and confirmation',()=>{
  assert.equal(match({...w,durationSec:2699},[],ok,'either'),'short')
  assert.equal(match({...w,durationSec:5400},[w],ok,'either'),'duplicate')
  assert.equal(match({...w,id:'other'},[w],ok,'outdoor'),'overlap')
  assert.equal(match(second(10799999),[w],ok,'either'),'gap')
  assert.equal(match(second(10800000),[w],ok,'outdoor'),'eligible')
  assert.equal(match({...w,indoor:null},[],{...ok,outdoor:false},'outdoor'),'confirm')
  assert.equal(match(w,[],{...ok,continuous:false},'either'),'confirm')
})
```

- [ ] Run the focused check. Expect no matching function.

```sh
node --test challenge-app/summit-mobile/tests/health-match.test.ts
```

- [ ] Reject duplicate IDs and overlapping intervals before evaluating time gap. Determine elapsed time from the earlier end to the later start in either logging order. Do not split long sessions. Apply the three-hour guard only to the strict pair. Flag conflicting indoor metadata and require an explicit manual correction outside automatic matching. Compare start and end times regardless of which workout was assigned first. Older-day edits must trigger a new conflict review.

- [ ] Show start, duration, assigned day, measured gap and proposed credit destinations on a review sheet. Require confirmations for continuity, spacing and applicable outdoor status. A qualifying first session never completes its sibling. A dismissed suggestion leaves manual controls working.

- [ ] Verify the same cases and the affected client. Expect zero failures. 

```sh
node --test challenge-app/summit-mobile/tests/health-match.test.ts && npm --prefix challenge-app/summit-mobile run typecheck
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/health/match.ts challenge-app/summit-mobile/src/WorkoutReview.tsx challenge-app/summit-mobile/tests/health-match.test.ts challenge-app/summit-mobile/src/Today.tsx challenge-app/summit-mobile/src/ui.tsx challenge-app/summit-mobile/App.tsx
git commit -m "Review workout evidence before allocating a single slot"
```

### Task 4 · Keep local evidence out of saved and shared data

**Interfaces**

- Consumes `HealthPort`, `readSteps`, `match`, and the v4 activity contract. Only independently entered self-reports go through normal `assign`. Health suggestions and automatic values use a session-only overlay.
- Produces `healthSession(p:HealthPort, config:LinkConfig): {refresh(day:string):Promise<void>,disconnect():void,view():HealthView}` where HealthView holds `steps:number|null`, `suggestions:Workout[]` and `stale:boolean`. Refresh takes its zone, cutoff and requested metrics from `LinkConfig={zone:string,cutoff:number,metrics:Metric[]}`.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/health-session.test.ts`. Use a deferred workout request bearing the synthetic ID `watch-sentinel`, a committed manual 20-minute activity and a device store. Let `allOutputs()` collect encoded archive, CSV, outgoing records and intercepted logs as strings. Use a new deferred promise per call and set `resolveWorkouts` to its resolver. Instrument the real output boundaries with test sinks.

```ts
test('disconnect invalidates outstanding reads',async()=>{
  const h=healthSession(delayed,{zone:'America/Chicago',cutoff:0,metrics:['workouts']})
  const pending=h.refresh('2027-01-05')
  h.disconnect()
  resolveWorkouts([w])
  await pending
  assert.deepEqual(h.view().suggestions,[])
  assert.equal(h.view().steps,null)
  assert.equal(goalAmount(manual,minutes.goalId),20)
  for (const out of allOutputs()) assert.doesNotMatch(out,/watch-sentinel|durationSec|healthEvidence/)
})
```

- [ ] Run the focused check. Expect session module missing.

```sh
node --test challenge-app/summit-mobile/tests/health-session.test.ts
```

- [ ] Refresh on foreground, link, date open or explicit refresh. Invalidate earlier requests with a session generation on day change, account change, disconnect and restore. Never persist raw measurements. Keep only local opt-in settings in protected, backup-excluded storage. On reconnect requery. Show unconfirmed progress as “On this iPhone”. Apply account-generation checks before every update. For device-only credits project a throwaway copy of the active record, never the durable store or its notification, backup and sync selectors. Use a separate, independently authored manual action for any persistent credit.

- [ ] Use Apple file protection and backup exclusion on any protected native store, including SQLite sidecars and cached attachments. Verify a disconnect clears cached measurements. Preserve independent self-reports. Add output allowlists for all data leaving this feature.

- [ ] In `tests/health-device.md` record real-device checks for no Watch, Watch plus phone, deny one type, revoke, partial reads, duplicate import, late correction, delete, 44:59, two outdoors, DST, day reassignment and disconnect mid-query. Check actual export, OS backup, traffic and logs with sentinel values. Include a manual-only Android smoke test. Build a synthetic step fixture for the same day under a new time zone. Assert that the previously confirmed day key is unchanged.

- [ ] Verify the same cases and the affected client. Expect zero failures. A passing mock is insufficient for distribution. Withhold live integration until hardware, privacy and App Review checks pass.

```sh
node --test challenge-app/summit-mobile/tests/health-session.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit-mobile test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/health/session.ts challenge-app/summit-mobile/src/HealthSettings.tsx challenge-app/summit-mobile/tests/health-device.md challenge-app/summit-mobile/tests/health-session.test.ts challenge-app/summit-mobile/src/Settings.tsx challenge-app/summit-mobile/App.tsx challenge-app/summit-mobile/src/Today.tsx challenge-app/summit-mobile/src/History.tsx challenge-app/summit-mobile/src/store.ts challenge-app/summit-mobile/lib/device.ts challenge-app/summit-mobile/plugins/withSummitHealth.cjs
git commit -m "Isolate device evidence and suppress stale results"
```
