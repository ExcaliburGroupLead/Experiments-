# Summit challenge pilot

This is an opt-in build for disposable records. The regular tracker has no automatic upgrade. Saving the first planning feature, day rating or parallel challenge saves the old record before writing version 4. The standalone preview opens a separate SQLite database. Use **Settings → Backups & transfer** for recovery. A recovery export contains the old tracker records only. Use the regular backup with photos to transfer images.

## Test run

Start with `npm run preview -- --planner` or the pinned Snack in the README. Use test data. For the official dates below, use an isolated simulator clock or a disposable test fixture. Do not change a daily phone's clock.

| Check | Result on the review branch |
| --- | --- |
| Open Goals and cancel a new plan before Start. Reopen the existing 75 program. | Passed in a simulated mobile layout and a browser. No saved draft or version change. |
| Make Walk 28, then its own copy. Reject a 29-day weekly plan. Build a weekday plan with an optional quota. | Passed with synthetic records. The first week and inclusive end date are reviewable. |
| With January 1 selected, add a manual goal for 100 sessions. Enter 47 minutes in Walk 28 and select the goal and outdoor confirmation. | Passed. One goal session, one day in the walking block, one outdoor credit and the other workout open. A value of 44 cannot create the outdoor credit. |
| Undo the change. Re-enter it, unlink a destination and archive one of the plans. | Passed. Check the other destinations and earlier history. |
| Review a strict missed requirement. Confirm the miss, undo the decision and enter a correction on the original day. | Passed in a simulated layout. An optional task cannot fail a plan. |
| Close January 1 and leave January 2 blank. Restart January 3. Test March 16 and March 17 as the original inclusive end and first ineligible day. | Automated date tests passed. January 1 and 2 still have 12 scheduled tasks together. |
| Preview, restore, undo and interrupt a backup transaction. Try a stale format against a migrated account. | SQLite, web API and sync checks passed. Recovery export downloaded from a local web database after a reload. |
| Compare the 320 and 393 point mobile layout. Verify semantic control names and that the editor fits. | Simulated with React Native Web, fixed test dates and mocked native modules. |
| Physical iPhone and Android, VoiceOver, TalkBack, largest text, camera, notification delivery, share sheet and offline relaunch | Pending hardware testing. |
| Device permissions and Apple Health readings | Not included. Only isolated step, time-window and workout matching tests use synthetic input. |

### Optional iPhone smoke test

The pinned preview needs Expo Go SDK 58. Expo [plans to update the store app
to SDK 59 in early January 2027](https://expo.dev/changelog/sdk-59-beta), with
no exact date announced. Check the installed SDK before troubleshooting the QR.

On a matching phone, use disposable data: open Today, save one practice check,
fully close the app, reopen the same preview and confirm it persisted. Record
the phone, installed Expo Go SDK and preview source commit. Physical results
are still pending. Do not reinstall the app or transfer official challenge
records for the pilot. The separate web tracker does not depend on Expo Go.

## Daily planning verification

The automated runs used Node 24. The mobile project passed 133 tests and the web project passed 39. Both type checks passed, the web build succeeded and Expo exported both native platforms. The browser simulations use isolated test data.

| Exercise | Coverage |
| --- | --- |
| Start with a v3 record, add a task and reopen it. Try a future date, a nested step, an overdue task, a main task and a milestone. | Typed input, main task uniqueness, the original snapshot, goal association and future completion restrictions passed. |
| Make a milestone goal and four weekly tasks starting January 1 at 08:00. Finish the first task and edit the next three. | Browser and simulated mobile tests showed 25% complete. The January 1 record remained intact. Duplicate dates in a series and numeric logs on a milestone goal were rejected by the web API. |
| Expand the month agenda and open the next task from a marked date. Move it and check the counts. | Both clients opened the correct plan. The agenda groups tasks by current due date and keeps its totals separate from the official challenge. |
| Check January 31, a leap year, weekday repeats, edits and protected deletions. | Tests passed in Chicago, UTC and Auckland. A 365-day series survived backup and restore. Started work survived bulk removal. |
| Start a focus session, pause, leave, return, finish and explicitly credit a minute habit. Try replay and manual correction. | Exactly one session, a single credit and unchanged strict workouts and numeric goal fields passed. |
| Plan rest for an unlogged personal day, check the streak and remove the rest. | Browser and model checks passed. Program exemptions, retroactive rests and overwriting evidence were rejected. |
| Write a rating and nested notes. Search for text in a child. Reload and check the parent. | Generated preview with simulated services and web with a local database passed. The model rejects stale revisions, duplicate IDs, missing parents and invalid scores. |
| Check the weekly recap, 365-day grid, zoom, navigation, awards and vision snapshots. | Compact layouts, sample-size limits, chronology, date windows, reward deduplication, snapshot changes and wish-to-goal handoff passed. |
| Set an alert and change its date. Download or share a timed calendar event. | Mock scheduler, denied permissions, cancellation, calendar escaping and a real browser file download passed. Native delivery, share targets and calendar imports require device checks. |
| Transfer between clients and verify pre-upgrade recovery. | JSON validation, SQLite transactions and local web record writes passed. A physical transfer and cross-device sign-in are pending. |

## Notebook recovery — open pilot checks

These checks use disposable notes in the planner, not the January 1 tracker.
A simulated editor run at `be8d3f7` reproduced an unrecoverable stale-revision
retry. It did not establish a device or cross-device sync incident.

| Case | Pass condition |
| --- | --- |
| Temporary save failure with no revision change | Type a draft, reject one write, restore storage, then select Retry save. The latest draft saves once and survives reopening. |
| Stale revision with different text | Open revision 1, update the backing note to revision 2, then type different text in the editor. The saved revision stays unchanged. The unsaved draft is recoverable separately, with a clear way to view the saved version and no automatic overwrite or merge. |
| Dismissal with a draft still unsaved | On web try Close, Escape and the backdrop; on mobile try Back and any supported sheet-dismiss gesture. Cancel keeps editing. Closing retains a recoverable draft on reopening unless the writer explicitly discards it. Verify both versions using local test data. |

## Rescheduled series — open pilot check

Create four weekly tasks beginning January 1. Complete January 1 and move
January 8 to February 5 without changing its original position in the series.
Use disposable data and freeze the planner date at January 7.

- Starting from February 5, the bulk-delete confirmation should preview
  January 15, January 22 and February 5. Starting from January 15, it should
  preview only January 15 and January 22. The rule still follows original
  series order; the preview lists the affected **scheduled** dates.
- Cancel and reopen to verify nothing changed. Then confirm and reopen to
  verify the exact previewed tasks were removed and January 1 stayed complete.
  If linked to a milestone, show its count change in the same confirmation.
  Apply the same date preview when offering bulk edits. Recompute the preview
  if the affected tasks change before confirmation.

The selector was checked with simulated data; the confirmation and
reopen checks are pending on web and mobile.

## Web record budget — open pilot check

Use disposable planner data with existing goal history, notes, and a synthetic
75 Hard attempt. Repeating a checklist copies its steps into each task. The
web sync budget is 1,800,000 serialized UTF-8 bytes for the entire record.

- Try a 365-day series with twelve 100-character steps on a near-full record.
  Check both ASCII and multibyte text. Before committing, the repeat editor
  should explain the limit, retain the draft, and suggest fewer occurrences
  or shorter steps. Exporting a backup does not free storage.
- Reject the same oversized change via import without writing partial data.
  Reopen to confirm no new tasks and unchanged notes and 75 Hard history.
  Shorten the draft, save, and reopen again to verify the exact expected dates.

This is a planner-scale check, not a January 1 setup requirement. Browser and
device acceptance are pending.

## Scope

- The outdoor option applies to a compatible Walk 28 task during an official 75 Hard day. Practice is excluded. Timings, conditions and spacing require human confirmation. A manually completed workout is never silently claimed by a walk.
- Use a manual cumulative goal with unit `sessions`, `minutes` or a matching unit. Goals that already derive from a routine or program are excluded to prevent duplicate totals. Enter the total for each task and date. Revising that amount updates its selected destinations.
- The one-step undo is available until the next edit or reload. The version snapshot and restore undo are separate recovery actions. The regular checklist and streak cover 75 programs and personal habits. Insights presents custom obligations separately and counts each weekly target once when the block closes.
- The parallel plans use manual date attribution and the app's day cutoff. The stored zone and cutoff are available for subsequent device integration. Full travel automation, adaptive reminders, account sync between phone and web, live groups and Apple Health permissions are outside this pilot.
