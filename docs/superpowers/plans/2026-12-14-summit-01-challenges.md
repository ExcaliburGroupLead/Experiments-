# Challenges and activity credit Implementation Plan

> **For agentic workers** · Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Track completion using the checkboxes. Start only after plan review.

**Goal** — Run strict and flexible challenges together without rewriting prior attempts or double-counting progress.

**Architecture** — Keep the mobile TypeScript rules as the canonical source and generate a checked copy for the independently built web app. Add a strict versioned reader before any v4 writes. Separate scheduling, credited activities and presentation.

**Tech stack** — TypeScript, Zod 3, React Native, Expo SDK 58, web React, SQLite, D1 and Node tests.

**Spec** — [Summit requirements · A1–A5](../specs/2026-12-14-summit.md) · [Roadmap and priorities](../../summit/README.md)

## Global constraints

- Start from the reviewed mobile branch containing the web project. Use Node 24.3+ in the 24.x line. Install locked packages in each affected client with `npm ci` before the first test.
- Each check uses `node:test` and `node:assert/strict` as `assert` unless identified as a physical-device check. Import the named symbols from the files mapped below. Fixture names in each case are local test data.
- Keep the manual and offline mobile path available. No production writes, merges, real health data in fixtures or distribution credentials in Git.
- Preserve January 1 to March 16, 2027 inclusive. Practice begins December 13, 2026. Keep all v1–v3 import paths.
- Allow 1–365 calendar days, 1–12 tasks and at least one required opportunity. Whole 7-day blocks only for quotas. Keep one photo task only on 75 Hard.
- Run the copy script after every canonical edit. Commit both copies. Never edit a generated rule independently.
- Legacy web records have a 1,800,000-byte ceiling. Default all new writers off until readers and upgrade fences pass.

## Review focus

- Archived blank days retain their denominator, even when an old end date is absent (1).
- A start change cannot strand a log or create a second 75 Soft rest (2).
- Cloning a plan never changes an earlier attempt, even through nested arrays (3).
- An oversized UTF-8 backup and an unsupported field cannot partially replace history (4).
- Two events on one date count once toward a days-per-week target, but actual minutes survive (5–6).

## Starting point

The existing catalog and elapsed-day logic are useful. Search both clients for `hard75`, `soft75`, `75:`, `74`, `75`, `workout1` and `photo` before changing renderers. Preserve the original challenge tracker in the parent directory. The web build uses its own package scripts. `M` and `W` in explanatory text mean the mobile and web packages respectively.

---

## File map

Each row is a reviewable change. Run shell commands from the repository root. Stage only the listed paths after inspecting the diff.

| Task | Create and test | Modify |
| --- | --- | --- |
| 1 · Restore honest denominators after restarts | `challenge-app/summit-mobile/tests/history.test.ts`, `challenge-app/summit/tests/history.test.ts` | `challenge-app/summit-mobile/lib/model.ts`, `challenge-app/summit/lib/model.ts`, `challenge-app/summit-mobile/src/History.tsx`, `challenge-app/summit/app/views.tsx` |
| 2 · Share schedule guards and enforce parity | `challenge-app/summit-mobile/lib/core/schedule.ts`, `challenge-app/summit/lib/core/schedule.ts`, `challenge-app/summit-mobile/scripts/copy-core.mjs`, `.github/workflows/summit-core.yml`, `challenge-app/summit-mobile/tests/schedule.test.ts` | `challenge-app/summit-mobile/src/Challenge.tsx`, `challenge-app/summit/app/modals.tsx` |
| 3 · Define versioned rules and five templates | `challenge-app/summit-mobile/lib/core/plan.ts`, `challenge-app/summit/lib/core/plan.ts`, `challenge-app/summit-mobile/tests/plan.test.ts` | None |
| 4 · Read and fence versioned records before writing them | `challenge-app/summit-mobile/lib/core/archive.ts`, `challenge-app/summit/lib/core/archive.ts`, `challenge-app/summit/drizzle/0001_summit_archive.sql`, `challenge-app/summit-mobile/tests/archive.test.ts`, `challenge-app/summit/tests/archive.test.ts`, `challenge-app/summit/tests/sync.test.mjs`, `challenge-app/summit-mobile/tests/device.test.ts` | `challenge-app/summit-mobile/lib/backup.ts`, `challenge-app/summit/lib/backup.ts`, `challenge-app/summit-mobile/lib/model.ts`, `challenge-app/summit/lib/model.ts`, `challenge-app/summit-mobile/lib/device.ts`, `challenge-app/summit/lib/useSync.ts`, `challenge-app/summit/app/api/records/route.ts`, `challenge-app/summit-mobile/src/Settings.tsx`, `challenge-app/summit/app/modals.tsx` |
| 5 · Score daily work and weekly commitments separately | `challenge-app/summit-mobile/lib/core/score.ts`, `challenge-app/summit/lib/core/score.ts`, `challenge-app/summit-mobile/tests/score.test.ts` | `challenge-app/summit-mobile/lib/logic.ts`, `challenge-app/summit/lib/logic.ts`, `challenge-app/summit-mobile/lib/model.ts`, `challenge-app/summit/lib/model.ts` |
| 6 · Link activities once and make their credits reversible | `challenge-app/summit-mobile/lib/core/activity.ts`, `challenge-app/summit/lib/core/activity.ts`, `challenge-app/summit-mobile/tests/activity.test.ts` | `challenge-app/summit-mobile/lib/core/archive.ts`, `challenge-app/summit/lib/core/archive.ts`, `challenge-app/summit-mobile/lib/model.ts`, `challenge-app/summit/lib/model.ts`, `challenge-app/summit-mobile/lib/device.ts` |
| 7 · Ship the builder and daily flow behind a pilot switch | `challenge-app/summit-mobile/src/PlanBuilder.tsx`, `challenge-app/summit/app/plan-builder.tsx`, `challenge-app/summit-mobile/lib/core/presentation.ts`, `challenge-app/summit/lib/core/presentation.ts`, `challenge-app/summit-mobile/tests/pilot.md`, `challenge-app/summit-mobile/tests/presentation.test.ts` | `challenge-app/summit-mobile/App.tsx`, `challenge-app/summit-mobile/src/ui.tsx`, `challenge-app/summit-mobile/src/Challenge.tsx`, `challenge-app/summit-mobile/src/Goals.tsx`, `challenge-app/summit-mobile/src/GoalEditor.tsx`, `challenge-app/summit-mobile/src/Today.tsx`, `challenge-app/summit-mobile/src/History.tsx`, `challenge-app/summit-mobile/src/Journal.tsx`, `challenge-app/summit-mobile/src/Settings.tsx`, `challenge-app/summit/app/page.tsx`, `challenge-app/summit/app/modals.tsx`, `challenge-app/summit/app/today.tsx`, `challenge-app/summit/app/habits.tsx`, `challenge-app/summit/app/views.tsx`, `challenge-app/summit/app/api/records/route.ts` |

### Task 1 · Restore honest denominators after restarts

**Interfaces**

- Consumes `initial()`, `items(s,d)`, `record(s,d,item,value)` and `closeRun(s,id,now,next)` in each existing `lib/model.ts`.
- Produces `historyItems(s: State, d: string): Item[]` and `historySummary(s: State, d: string): ReturnType<typeof summary>` in both model files.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/history.test.ts`, `challenge-app/summit/tests/history.test.ts`. Use the same fixture in both packages. Set the third argument of newRun to the simulated clock.

```ts
test('restart preserves every eligible prior day', () => {
  let s = initial()
  for (const task of items(s,'2027-01-01')) s = record(s,'2027-01-01',task,task.target)
  const d = '2027-01-03'
  const next = closeRun(s,s.runs[0].id,d,newRun(d,'hard75',d))
  assert.equal(historySummary(next,'2027-01-01').done,6)
  assert.equal(historySummary(next,'2027-01-02').n,6)
  assert.equal(historySummary(next,d).n,6)
  assert.equal(items(next,'2027-01-02').some(x=>x.run?.archived),false)
  delete next.runs[1].end
  assert.equal(historySummary(next,'2027-01-02').n,0)
})
```

- [ ] Run the focused check. Expect a missing history export, or 0 instead of 6 when wired to the old selector.

```sh
node --test challenge-app/summit-mobile/tests/history.test.ts challenge-app/summit/tests/history.test.ts
```

- [ ] Implement historical projection in both models. Include scheduled archived tasks until the exclusive restart day. Never exceed the original duration. With an unknown end, include only dates with logs. Keep editable items separate.

- [ ] Switch Calendar, Insights and per-task historical denominators to the projection, including a partial-history caption for unknown archive ends. Keep attempt detail able to show earlier same-day logs.

- [ ] Verify the same cases and the affected client. Expect zero failures. Confirm 6/12 and 50% for Jan 1–2 in both clients.

```sh
node --test challenge-app/summit-mobile/tests/history.test.ts challenge-app/summit/tests/history.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/tests/history.test.ts challenge-app/summit/tests/history.test.ts challenge-app/summit-mobile/lib/model.ts challenge-app/summit/lib/model.ts challenge-app/summit-mobile/src/History.tsx challenge-app/summit/app/views.tsx
git commit -m "Preserve eligible historical tasks after restart"
```

### Task 2 · Share schedule guards and enforce parity

**Interfaces**

- Consumes The two `Run` shapes and `addDays(key,delta)` and `mondayOf(key)` from `../dates.ts` in each package.
- Produces `checkMove(r: Run, start: string, duration: number): {error: "outside"|"rest"|"invalid"|null, toPractice: string[]}` in `lib/core/schedule.ts`. The Node script copies only `.ts` sources under `lib/core`, with a read-only `--check` mode.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/schedule.test.ts`. Use a Hard run with a March 16 log. Use a Soft run starting Friday Jan 1 with a practice rest on Dec 31 and an official rest on Jan 2.

```ts
test('cannot shift a schedule through history', () => {
  assert.equal(checkMove(hard,'2026-12-31',75).error,'outside')
  assert.equal(checkMove(soft,'2026-12-31',75).error,'rest')
  assert.equal(checkMove(hard,'2199-12-31',75).error,'invalid')
  assert.deepEqual(checkMove(soft,'2027-01-02',75).toPractice,[])
})
```

- [ ] Run the focused check. Expect an unresolved schedule module.

```sh
node --test challenge-app/summit-mobile/tests/schedule.test.ts
```

- [ ] Extract the native guard and calculate dates newly classified as practice. Use it again immediately before saving on both web and mobile. Show the affected dates before confirmation.

- [ ] Generate the web copy from mobile. Make CI run the parity check and both test suites on changes to either package. Fail on extra, missing or changed rule files. Run `node challenge-app/summit-mobile/scripts/copy-core.mjs` to regenerate before each parity check. Preserve standalone builds by using relative imports only.

- [ ] Verify the same cases and the affected client. Expect zero failures. Temporarily change one generated line and confirm the check fails, then regenerate it.

```sh
node --test challenge-app/summit-mobile/tests/schedule.test.ts && node challenge-app/summit-mobile/scripts/copy-core.mjs --check && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/core/schedule.ts challenge-app/summit/lib/core/schedule.ts challenge-app/summit-mobile/scripts/copy-core.mjs .github/workflows/summit-core.yml challenge-app/summit-mobile/tests/schedule.test.ts challenge-app/summit-mobile/src/Challenge.tsx challenge-app/summit/app/modals.tsx
git commit -m "Align scheduling safeguards across Summit clients"
```

### Task 3 · Define versioned rules and five templates

**Interfaces**

- Consumes The existing challenge catalog as reference. Preserve its hard75 and soft75 task keys, units, order and recovery semantics.
- Produces `Plan`, `Attempt`, `parsePlan(input: unknown): Plan`, `freezePlan(p: Plan, start: string, id: string, zone: string, cutoff: number): Attempt`, `template(id: string): Plan` in `lib/core/plan.ts`.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/plan.test.ts`. Obtain a fresh `walk28` template for each case. Test unknown fields both at root and nested task level.

```ts
test('edition, limits and quota blocks', () => {
  const p = template('walk28')
  const a = freezePlan(p,'2027-01-01','r','America/Chicago',0)
  p.tasks[0].target = 1
  assert.equal(a.plan.tasks[0].target,30)
  assert.equal(a.lastDay,'2027-01-28')
  for (const days of [0,29,366]) assert.throws(()=>parsePlan({...p,days}))
  assert.throws(()=>parsePlan({...p,tasks:[p.tasks[0],p.tasks[0]]}))
  assert.throws(()=>parsePlan({...p,tasks:p.tasks.map(t=>({...t,required:false}))}))
  assert.throws(()=>parsePlan({...p,unknown:true}))
  assert.equal(template('hard75').tasks.length,6)
  assert.equal(template('soft75').tasks.length,4)
})
```

- [ ] Run the focused check. Expect a missing template module.

```sh
node --test challenge-app/summit-mobile/tests/plan.test.ts
```

- [ ] Define strict Zod shapes. Plan has id, edition, title, days, miss policy `restart|continue` and tasks. Each task has id, title, kind `check|count|duration|photo`, unit, target, required, metric and schedule `daily|weekdays|quota`. Add weekday IDs 0–6 or quota N only to their matching shapes. Reject duplicates, nonpositive or nonfinite amounts, no due days and unsupported rules.

- [ ] Implement the five rows of the spec as `hard75`, `soft75`, `walk28`, `read30`, `focus14`. Only the original Hard preset may use the legacy photo action. A custom clone changes its ID and replaces that action with a self-reported check.

- [ ] Save a deep copy and an inclusive lastDay in each Attempt with the supplied ID, date, IANA zone and cutoff. A new edition never mutates prior attempts. Regenerate the web copy.

- [ ] Verify the same cases and the affected client. Expect zero failures. 

```sh
node --test challenge-app/summit-mobile/tests/plan.test.ts && node challenge-app/summit-mobile/scripts/copy-core.mjs --check && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/core/plan.ts challenge-app/summit/lib/core/plan.ts challenge-app/summit-mobile/tests/plan.test.ts
git commit -m "Introduce validated immutable template editions"
```

### Task 4 · Read and fence versioned records before writing them

**Interfaces**

- Consumes Existing `backup(text)` converters, `validate`, SQLite restore/undo, D1 revision checks and `freezePlan` from task 3.
- Produces `ArchiveV4`, `readArchive(text: string, zone: string): ArchiveV4`, `encodeArchive(a: ArchiveV4): string`, `fitsWeb(text: string): boolean` in `lib/core/archive.ts`. Browser and native loaders delegate to this reader before enabling writes.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/archive.test.ts`, `challenge-app/summit/tests/archive.test.ts`, `challenge-app/summit/tests/sync.test.mjs`, `challenge-app/summit-mobile/tests/device.test.ts`. Use the existing v1/v2 conversion fixtures and a v3 fixture with an archived run, one photo, one journal entry, a linked goal and a manual amount. Use an empty v4 test record for the gateway tests. Keep the base snapshot in the existing transactional undo store. Include an unknown nested v3 key and require rejection before conversion.

```ts
test('read old formats without repeated allocation', () => {
  for (const text of [v1,v2,v3]) {
    const a=readArchive(text,'America/Chicago')
    assert.deepEqual(readArchive(encodeArchive(a),'America/Chicago'),a)
    assert.deepEqual(readArchive(text,'America/Chicago'),a)
  }
  assert.equal(fitsWeb('é'.repeat(900000)),true)
  assert.equal(fitsWeb('é'.repeat(900001)),false)
  assert.throws(()=>readArchive(v3WithUnknownTaskField,'UTC'))
  assert.throws(()=>readArchive('{"format":"summit-5"}','UTC'))
})
// Add to existing route and device harnesses respectively.
test('stale writer', async()=>assert.equal((await putLegacyAfterUpgrade()).status,426))
test('failed import', ()=>assert.deepEqual(restoreWithInjectedFailure(),priorSnapshot))
```

- [ ] Run the focused check. Expect new archive functions missing and a v3 writer accepted after promotion.

```sh
node --test challenge-app/summit-mobile/tests/archive.test.ts challenge-app/summit/tests/archive.test.ts challenge-app/summit/tests/sync.test.mjs challenge-app/summit-mobile/tests/device.test.ts
```

- [ ] Use a strict `summit-4` envelope with `data.version=4`, plans, attempts, activity and allocation maps, plus existing habits, journal, profile, diet, book and rollover. Preserve legacy run data as a read-only migration baseline. Keep optional photo bytes outside data. Define empty activity maps until task 6. Preserve unknown input bytes in the preflight copy and refuse unsupported shapes before conversion.

- [ ] Make legacy IDs deterministic from record paths and original run identifiers, including v1 random IDs and photo references. Compare pre/post 75-linked totals, archived dates, rest flags, note and image bytes. Save a local and server-side previous snapshot transactionally, without pictures in D1.

- [ ] Implement `putLegacyAfterUpgrade()` in the current web route harness by seeding a v4 row and issuing a valid stale-format PUT. Negotiate reader version on GET and PUT. Fence both old operations with 426 on upgraded records. Keep the old compare-and-swap version check. Reject oversized payloads before changing the stored version. Existing web harnesses strip imports. Supply each new dependency explicitly in the test bindings.

- [ ] Implement `restoreWithInjectedFailure()` in the existing device harness using its SQLite failure trigger. Return the reread state and photos after the exception. Compare with `priorSnapshot` captured before restore. Add export, preview and recovery actions. Keep v4 writing disabled until task 7. Regenerate the web core.

- [ ] Verify the same cases and the affected client. Expect zero failures. An old tab cannot overwrite the new record. The owner retains an export path.

```sh
node --test challenge-app/summit-mobile/tests/archive.test.ts challenge-app/summit/tests/archive.test.ts challenge-app/summit/tests/sync.test.mjs challenge-app/summit-mobile/tests/device.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/core/archive.ts challenge-app/summit/lib/core/archive.ts challenge-app/summit/drizzle/0001_summit_archive.sql challenge-app/summit-mobile/tests/archive.test.ts challenge-app/summit/tests/archive.test.ts challenge-app/summit/tests/sync.test.mjs challenge-app/summit-mobile/tests/device.test.ts challenge-app/summit-mobile/lib/backup.ts challenge-app/summit/lib/backup.ts challenge-app/summit-mobile/lib/model.ts challenge-app/summit/lib/model.ts challenge-app/summit-mobile/lib/device.ts challenge-app/summit/lib/useSync.ts challenge-app/summit/app/api/records/route.ts challenge-app/summit-mobile/src/Settings.tsx challenge-app/summit/app/modals.tsx
git commit -m "Accept Summit v4 safely while protecting earlier records"
```

### Task 5 · Score daily work and weekly commitments separately

**Interfaces**

- Consumes `Attempt` from task 3. Evidence is a read-only list of `{day:string, taskId:string, amount:number, rest?:boolean, missed?:boolean}`. Use ISO dates, never UTC milliseconds for calendar days.
- Produces `score(a: Attempt, evidence: Evidence[], asOf: string): Score` and `due(a: Attempt,d: string): string[]` in `lib/core/score.ts`. Score exposes `blocks`, `required`, `earned`, `review`, `restartDue`, `won`. The legacy runStats façade keeps its current fields. Treat asOf as the last closed date for range scores. For a live date show open tasks and provisional progress separately.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/score.test.ts`. Make walk, focus and hard attempts from task 3 starting Jan 1, 2027. Let `walkDay(day)` return an eligible 30-minute record for its first task. Let `miss` mark the first required Hard slot missed on Jan 1. Use literal Evidence entries with a date and task ID. Close quotas at the end of the block day, never during that morning.

```ts
test('distinct days count once and the block closes on Day 7',()=>{
  const e=['01','01','02'].map(n=>walkDay('2027-01-'+n))
  assert.equal(score(walk,e,'2027-01-06').blocks[0].days,2)
  assert.equal(score(walk,e,'2027-01-06').required,0)
  assert.equal(score(walk,e,'2027-01-07').required,1)
  assert.deepEqual(due(focus,'2027-01-02'),[])
  assert.equal(score(hard,[],'2027-01-02').review,true)
  assert.equal(score(hard,[miss],'2027-01-02').restartDue,true)
  assert.equal(score(hard,[],'2027-03-16').won,false)
})
```

- [ ] Run the focused check. Expect `score` absent or every day treated as mandatory.

```sh
node --test challenge-app/summit-mobile/tests/score.test.ts
```

- [ ] Project due slots from the edition. Sum compatible contributions per date before applying thresholds. Use half-open attempt weeks for quotas, and Monday–Sunday periods for the existing Soft rest. Score a quota once on the closing date. Keep earlier in-progress counts visible.

- [ ] Make both program facades consume this scorer for v4. Require an explicit correction or a confirmed miss for unresolved prior work. No strict win with gaps. Keep optional, off and practice dates outside official denominators. Regenerate web.

- [ ] Verify the same cases and the affected client. Expect zero failures. 

```sh
node --test challenge-app/summit-mobile/tests/score.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/core/score.ts challenge-app/summit/lib/core/score.ts challenge-app/summit-mobile/tests/score.test.ts challenge-app/summit-mobile/lib/logic.ts challenge-app/summit/lib/logic.ts challenge-app/summit-mobile/lib/model.ts challenge-app/summit/lib/model.ts
git commit -m "Score plan schedules, quotas and pending reviews"
```

### Task 6 · Link activities once and make their credits reversible

**Interfaces**

- Consumes `ArchiveV4` from task 4, `Evidence` from task 5. Use `Activity={id:string,day:string,metric:string,amount:number,unit:string}`. A `Target` is either `{attemptId:string,taskId:string}` or `{goalId:string}`.
- Produces `assign(a: ArchiveV4, event: Activity, targets: Target[]): ArchiveV4`, `credits(a: ArchiveV4,id: string): Target[]`, `unlink(a: ArchiveV4,id: string,target: Target): ArchiveV4`, `goalAmount(a: ArchiveV4,goalId: string): number`, `pace(remaining: number, daysLeft: number, whole: boolean): number|null` and `undoCredit(a: ArchiveV4): ArchiveV4` in `lib/core/activity.ts`.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/activity.test.ts`. Use a synthetic Jan 5 event `e` with id `w1`, metric `walk`, unit `min` and amount 47. Create a compatible walking task, outdoor and general Hard slots in one attempt, an empty session goal and a practice-minutes goal. `p` is a 20-minute practice record.

```ts
test('one action has three credits but one workout slot',()=>{
  const a=assign(empty,e,[outdoor,walk,year])
  assert.equal(credits(a,'w1').length,3)
  assert.equal(goalAmount(assign(a,e,[year]),year.goalId),1)
  assert.throws(()=>assign(a,e,[otherHardSlot]))
  assert.equal(credits(unlink(a,'w1',walk),'w1').length,2)
  assert.deepEqual(credits(undoCredit(unlink(a,'w1',walk)),'w1'),credits(a,'w1'))
  assert.equal(goalAmount(assign(empty,p,[minutes]),minutes.goalId),20)
  assert.equal(pace(10,21,true),4)
  assert.equal(pace(10,0,true),null)
})
```

- [ ] Run the focused check. Expect missing allocation functions.

```sh
node --test challenge-app/summit-mobile/tests/activity.test.ts
```

- [ ] Key each event by ID, with a unique link per attempt or goal. Repeated identical allocation is a no-op. Reject an incompatible unit, ineligible date or second slot in the same attempt. Only offer a cross-plan link after explicit human confirmation. Count one event for a session goal and exact volume for a minutes goal.

- [ ] Implement explicit removal and one-operation undo as an atomic before/after allocation change. Never count a v3 baseline fact again when creating a v4 allocation. Retain same-day maximum and 45-minute estimates for previously linked legacy programs. Add strict shapes for activities and links to the v4 reader.

- [ ] Calculate weekly pace as remaining × 7 / daysLeft, rounding up only for whole units. Return null when no days remain. Regenerate web.

- [ ] Verify the same cases and the affected client. Expect zero failures. 

```sh
node --test challenge-app/summit-mobile/tests/activity.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/lib/core/activity.ts challenge-app/summit/lib/core/activity.ts challenge-app/summit-mobile/tests/activity.test.ts challenge-app/summit-mobile/lib/core/archive.ts challenge-app/summit/lib/core/archive.ts challenge-app/summit-mobile/lib/model.ts challenge-app/summit/lib/model.ts challenge-app/summit-mobile/lib/device.ts
git commit -m "Explain and reverse cross-challenge and annual credit"
```

### Task 7 · Ship the builder and daily flow behind a pilot switch

**Interfaces**

- Consumes `parsePlan`, `freezePlan`, `score`, `due`, `credits`, `pace`, `readArchive`, `fitsWeb` from tasks 3–6. `ReminderInput` uses boolean enabled, quiet, review and an integer remainingRequired.
- Produces `reviewPlan(p: Plan,start: string): {dates:string[],lastDay:string,policy:string}`, `reminder(input: ReminderInput): string|null`, `dayLabel(state: DayState): string` in `lib/core/presentation.ts`. Each UI exports `PlanBuilder({draft,onStart,onCancel}: BuilderProps)` with draft Plan, onStart receiving Attempt, and onCancel returning void.

- [ ] Write the regression cases in `challenge-app/summit-mobile/tests/presentation.test.ts`. Use task 3 presets and an enabled reminder with quiet and review false. Add an initially failing manual checklist with one row per surface below.

```ts
test('review shows consequences and only reminds when needed',()=>{
  const x=reviewPlan(template('walk28'),'2027-01-01')
  assert.equal(x.dates.length,7)
  assert.equal(x.lastDay,'2027-01-28')
  assert.equal(reminder({...on,remainingRequired:0}),null)
  assert.equal(reminder({...on,remainingRequired:1,quiet:true}),null)
  assert.equal(reminder({...on,remainingRequired:1}),'One task left today')
  assert.equal(new Set((['off','rest','complete','missed','review'] as const).map(dayLabel)).size,5)
})
```

- [ ] Run the focused check. Expect the new builder, status labels and reminder helper missing.

```sh
node --test challenge-app/summit-mobile/tests/presentation.test.ts
```

- [ ] Build the three setup screens on both clients. Start from a preset, clone or blank. Edit duration, tasks and miss policy, then review seven days, the end date, the restart result and what stays private. Save only on Start. Validate every save against the core.

- [ ] Replace fixed map size, two-program switch, 45-minute default for every duration and single-attempt Today assumptions. Keep legacy timer values scoped by attempt and task. Add primary selector, required versus extra counts, corrected-day label, credit destinations, undo, remaining pace and accessible day states. Preserve photo lookups for legacy Hard runs.

- [ ] Replace the repeating generic alert on mobile with a next eligible one-shot reminder. Refresh after changes, start, foreground and date rollover. Cancel on completion or opt-out. Never promise delivery while suspended. The web shows the same outstanding list in-app.

- [ ] In `M/tests/pilot.md` record a reproducible 320-point and large-text run, screen reader labels, cancellation without writes, clone without history changes, two simultaneous plans, 47-minute walk, correct-yesterday flow and true miss. Include a dry run with Jan 1, Mar 16 and Mar 17 on disposable records.

- [ ] Keep `SUMMIT_V4_WRITE` off server-side and `EXPO_PUBLIC_SUMMIT_V4_WRITE` off locally by default. Require reader compatibility, rollback rehearsal and the pilot gates in the spec before enabling for a new opt-in test account. Do not migrate the current active record automatically. Regenerate web.

- [ ] Verify the same cases and the affected client. Expect zero failures. Record physical pass or blocked per platform in the pilot checklist. Build output alone is insufficient.

```sh
node --test challenge-app/summit-mobile/tests/presentation.test.ts && npm --prefix challenge-app/summit-mobile run typecheck && npm --prefix challenge-app/summit run typecheck && npm --prefix challenge-app/summit-mobile test && npm --prefix challenge-app/summit test && npm --prefix challenge-app/summit-mobile run bundle && npm --prefix challenge-app/summit run build
```

- [ ] Commit this change for review.

```sh
git add -- challenge-app/summit-mobile/src/PlanBuilder.tsx challenge-app/summit/app/plan-builder.tsx challenge-app/summit-mobile/lib/core/presentation.ts challenge-app/summit/lib/core/presentation.ts challenge-app/summit-mobile/tests/pilot.md challenge-app/summit-mobile/tests/presentation.test.ts challenge-app/summit-mobile/App.tsx challenge-app/summit-mobile/src/ui.tsx challenge-app/summit-mobile/src/Challenge.tsx challenge-app/summit-mobile/src/Goals.tsx challenge-app/summit-mobile/src/GoalEditor.tsx challenge-app/summit-mobile/src/Today.tsx challenge-app/summit-mobile/src/History.tsx challenge-app/summit-mobile/src/Journal.tsx challenge-app/summit-mobile/src/Settings.tsx challenge-app/summit/app/page.tsx challenge-app/summit/app/modals.tsx challenge-app/summit/app/today.tsx challenge-app/summit/app/habits.tsx challenge-app/summit/app/views.tsx challenge-app/summit/app/api/records/route.ts
git commit -m "Add the guarded builder and multi-plan daily experience"
```
