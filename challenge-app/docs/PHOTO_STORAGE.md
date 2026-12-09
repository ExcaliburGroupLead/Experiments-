# Photo storage correction — rc.2

## Real baseline versus transactional storage

On Chromium **154.0.8037.57**, Debian 13, synthetic UTC browser profiles:

| Scenario | c27ff4c localStorage journal | rc.2 IndexedDB |
| --- | --- | --- |
| Sequential real photo uploads | Day 68 fails with 67 photos retained | All 75 save |
| Retained photo-map size | 2,616,257 encoded bytes at failure | 2,928,781 bytes for 75 distinct compressed photos |
| Restore a 75-day archive into empty storage | 2,928,033-byte archive restores, then Settings Delete fails | Restore and Settings Delete succeed |
| Retained archive plus second round | Already limited before completing one round | 150 photos, 5,857,561 encoded bytes; reload and replacement restore preserve full state/photos |
| Failure safety | Prior data/export survive, but later goal is blocked by latched error | Transaction abort preserves prior data; subsequent operations may retry |

Inputs are labeled 240×240 seeded-noise PNGs uploaded through the real file input and existing JPEG compressor (max edge 320, quality 0.7). No camera, personal image, network image or real progress was used. Sizes are ASCII JSON photo-map lengths, also their UTF-8 byte sizes, not compressed disk usage. The baseline 75-day fixture repeats actual successful compressed outputs to fill the days; rc.2 uses 75 distinct uploaded inputs, so its total differs slightly. The second round reuses the same synthetic input set on different run/day keys.

The baseline journal copies the previous photo map before replacing it, so usable capacity is much smaller than the final snapshot alone suggests. The fix does not reduce image quality, reject later challenge days, remove archives or change challenge rules.

## Commit and upgrade contract

- The `challenge-tracker` IndexedDB database, version 1, uses one `snapshots` object store. `meta` holds the revision and v2 app state; `photos` holds the photo map. Both change in one read/write transaction with a strict durability hint.
- The UI and committed photo view advance only on transaction `complete`. Abort leaves both prior records intact. Serial async actions compute against the latest acknowledged state. Exports wait behind queued operations. The saving indicator tells users a write is pending.
- Existing Web Locks ownership remains unchanged. Each transaction rechecks ownership and revision before writing; pagehide attempts to abort unfinished work. IndexedDB transaction ordering also protects takeover while an old write finishes. Strict durability is a browser hint, not a guarantee against hardware failure.
- On first open, valid v2/v1 localStorage is validated and copied atomically into IndexedDB. Original localStorage bytes remain until that commit succeeds. Failed/aborted upgrades retain their source and are retryable. An unresolved old recovery journal is **not automatically rolled back or discarded**: export recovery and explicitly restore through Settings.
- After commit, cleanup writes a small localStorage version guard and removes legacy photo/journal/v1 keys. Older app builds will reject the guard rather than silently edit stale data. Cleanup failure retains the original copy and displays guidance; it does not invalidate the committed database. No extra hidden photo archive is retained in IndexedDB after delete/erase.
- Corrupt saved data stays preserved for recovery export. Normal backup JSON remains format `challenge-app-backup`, version 2. Existing valid v1/v2 imports remain supported. Raw recovery files are not ordinary importable backups.

## Reproduce

From `challenge-app/`, using Node 24 and installed Chromium:

```bash
npm ci
npm run typecheck
npm run lint
CHROME_BIN=/usr/bin/chromium npm run test:reliability
CHROME_BIN=/usr/bin/chromium npm run test:ui
CHROME_BIN=/usr/bin/chromium npm run test:hosting-migration
CHROME_BIN=/usr/bin/chromium npm run smoke
CHROME_BIN=/usr/bin/chromium npm run test:photo-capacity
```

Run sequentially: browser scripts build/serve local bundles. Capacity uses port 4179 and writes synthetic summaries under ignored `.smoke/`. Reliability uses 4174–4175, UI 4176, migration 4177–4178 and smoke 4173. `TEST_FILTER='quota enforcement' npm run test:reliability` isolates the bounded quota scenario; it does not run the other checks.

To reproduce the original defect, use a **separate detached checkout** at c27ff4c and copy `scripts/photo-capacity-baseline.mjs` into that checkout before running it. It expects the old localStorage backend; do not run that baseline harness against rc.2. No real browser profile is involved.

## Failure evidence and limits

The baseline failure is the ordinary Chromium localStorage capacity limit with no mocked storage calls. The new bounded-quota test starts a fresh on-disk profile, configures Chromium's DevTools quota **before opening IndexedDB**, and verifies `overrideActive` and quota 100,000 bytes. It then exercises Settings restore and real compressor uploads. The browser enforces this artificially small quota; this is not a physical disk-full test. If a tiny goal also fails at the cap, the test requires unchanged state, preserved draft/export, and successful retry after restoring capacity without reloading.

Other failure tests inject request/cleanup errors or hold a transaction open before actually closing its page. They validate upgrade atomicity, interrupted legacy recovery, aborted restore, actual close/reopen, revision conflict, corrupt-data export, denied storage, and independent tab ownership. They do not simulate a machine power cut. The two-origin test still checks that backup portability is independent of the local persistence implementation.

Safari/Firefox, physical mobile devices, private-mode lifecycle, actual camera selection, native zoom and screen-reader acceptance remain open. Browser storage can still reach a real quota or be evicted/cleared. Keep backups; there is no cloud sync.

## Rollback restriction

Do **not** roll back an upgraded origin to a pre-rc.2 bundle and continue editing there. Those builds cannot read IndexedDB, and their localStorage guard is intentional. Preserve an export and restore the current compatible bundle at the same origin. If an older app must be evaluated, import a separate exported copy into a fresh test origin/profile; its old capacity limits still apply. No downgrade migration or deletion of the current database is authorized by this document.

## Final validation

Current rc.2 checks: 27 reliability, 9 UI, 20 smoke, 4 two-origin checkpoints, and all 5 full-capacity checkpoints passed. The capacity run also verified Settings erasure of 150 photos followed by an empty export after reload, and automatic upgrade/export/reload/deletion of the full 75-photo legacy archive. Typechecking/build and lint pass (four inherited warnings). See DEVELOPMENT.md for intermediate failures, corrections and final verification scope.

## Queued upload intent regression — 2026-11-22

At d2dfbd6, production Chromium reproduced a photo selected January 1 while a prior water save was pending silently completing January 2's photo after midnight. A pending same-day restart also accepted an old-round selection into the new round despite identical instance ID and start date. Rollover during decoding was already rejected correctly.

The queue now captures the actual local selection date and session-only round/replacement/hydration generations before waiting. Successful restart/restore invalidates stale requests; ordinary checklist saves do not. It rechecks before decoding, retains the post-decode validation, and passes the same intended date into photo/task bookkeeping. Stale requests display retry guidance. No persisted schema, compression, backup, lock or challenge-rule changes.

Reproduce with `CHROME_BIN=/usr/bin/chromium node scripts/photo-queue.mjs` from `challenge-app/` (Node 24; reserve localhost port 4180). It builds production and uses fresh UTC Chromium profiles, real file inputs and generated colored PNGs. Deterministic hooks hold a prior actual IndexedDB transaction or a real image's load callback; these are controlled timing tests, not physical crash tests. Normal UI controls exercise restart and Settings restore under the same ID. All six cases passed on Chromium 154.0.8037.57 / Debian 13: same-day positive control with exact JPEG comparison; queued midnight; decode midnight; same-day restart; same-ID restore; midnight rejection preserving an existing distinct photo byte-for-byte. Each compares persisted keys/flags/counters with Settings export and reload. Browser/device limits above remain unchanged.

## Daily controls and rendered-date intent — 2026-11-23

The follow-up production baseline at e9181c0 reproduced six failing scenarios: checklist/water/rest/goal actions queued behind a photo decode moved to the next day; isolated stale rendered diet, water, rest, goal and photo controls also wrote after midnight before refresh. Same-day queued updates composed correctly.

Every daily UI row now passes its displayed date into the action. The shared queue validates that date before execution, plus existing round/replacement/hydration generations. Same-day restart and same-ID Settings restore invalidate queued daily actions; ordinary checklist updates do not. Rejection shows retry guidance and leaves the snapshot untouched. This extends the photo guard without changing backups, storage transactions, compression, strict/flexible rules or history locks. Non-UI callers can omit the date and bind to their invocation date.

Run `CHROME_BIN=/usr/bin/chromium node scripts/daily-intent.mjs` (localhost port 4180, sequentially with other scripts). Nine production Chromium cases passed: queued rollover, same-day checks/two water increments/rest/goal/photo, five isolated stale controls, pending restart, and same-ID restore. Each checks persisted date keys/state against Settings export and reload; rejected cases equal the original snapshot. Tests use real synthetic image decoding with a deterministic callback hold, or a held actual IndexedDB transaction for replacement scenarios. No store-only surrogate was required. The existing six photo-queue cases also passed. Browser clock changes intentionally leave rendered rows stale in these cases; capacity/quota fixtures instead dispatch the app's visibility refresh when they intend to act on a new day.

## Inaccessible active snapshot — 2026-11-23

Production Chromium reproduced marker-only recovery at cf9b034: upgrading the same synthetic database to version 2 without touching either record made the version-1 app export only its localStorage migration pointer. An injected initial read abort also exposed a write-safety defect when metadata was missing: explicit replacement/erase could overwrite orphan photos that had not been read.

The app now requires a completed initial database read before any commit, including explicit replacement and erase. Failed open/read closes the handle and preserves all stored records and legacy keys. It neither resets nor downgrades the database. Settings explains that active progress/photos could not be exported and advises closing other tabs and reloading a compatible app version without clearing site data. A marker alone is not exportable. Genuine readable legacy remnants can be exported only as `challenge-app-partial-recovery`, with `activeSnapshotExported: false`, an explicit omission warning and a partial filename/UI label; this is not a portable or complete backup.

Successfully read raw corruption remains exportable for repair, and explicit known-good restore remains supported once the snapshot has been read. Normal portable backups are unchanged. No hidden source cleanup runs after a failed open/read.

Run `CHROME_BIN=/usr/bin/chromium node scripts/unreadable-storage.mjs` sequentially from challenge-app (localhost 4180). Four production cases passed on Chromium 154.0.8037.57 / Debian 13: genuine version mismatch, injected initial read abort, orphan-photo read abort, and mismatch with genuine legacy remnants. The harness creates synthetic progress and a real compressed photo, compares both records across the version-only upgrade, and requires unchanged records/photo bytes/localStorage after attempted Settings import/erase. It verifies marker-only export is disabled, partial labeling, successful reload after transient read failure, raw orphan-photo export after a completed read, and explicit portable restore/reload. `BASELINE=1` is only for the prior baseline: its diagnostic PASS labels mean the reproduction completed, not that the old behavior was safe. Read-abort injection is controlled fault coverage; the version mismatch is a real database operation. Physical-device and other-browser limits remain unchanged.

## Canvas preparation/draw failure recovery — 2026-11-25

At 8ae0659, production Chromium with injected missing 2D context, draw failure or canvas creation failure threw outside the image callback's catch: no retry message, no temporary URL revocation, and the durable queue remained pending. Encoding failure already recovered correctly. The resize helper now handles preparation, context acquisition, drawing and encoding in a protected callback and settles once through the existing null/retry path. Temporary object URLs are revoked on success/failure, including synchronous image setup failures. JPEG quality 0.7, max edge 320, day/round intent and transactional storage are unchanged.

The extended `node scripts/photo-queue.mjs` production harness passed all 10 cases on Chromium 154.0.8037.57 / Debian 13. Four canvas cases first upload a real synthetic red PNG, then inject a browser canvas failure while replacing it with a distinct blue PNG via the normal input. They require the existing retry message, exact prior snapshot/photo preservation, no uncaught page error, a subsequent durable diet check, successful Settings backup export, a normal retry with different saved bytes, and exact exported/reloaded state. Per-photo object URL tracking requires one revoke for each failed and successful replacement. `CANVAS_ONLY=1 node scripts/photo-queue.mjs` runs those four cases alone. Run sequentially; localhost port 4180 is shared with other focused harnesses.

Failures are controlled browser API injections, not actual GPU exhaustion or physical camera/device testing. Earlier cross-browser/device acceptance gaps remain open.

## Malformed revision repair — 2026-11-26

At df96ccc, production Settings restore concatenated a string revision (`7` became `71`), falsely classified unchanged NaN as a competing writer, and advanced MAX_SAFE_INTEGER to an unsafe counter. The observed metadata presence/revision token is now independent of the validated numeric counter. Transactional comparison uses Object.is, so unchanged NaN is stable; successfully read malformed scalar revisions can be repaired to numeric 1 through explicit confirmed replacement. Unknown/unreadable storage and writer ownership guards are unchanged. A changed token aborts without altering either record. Non-scalar tokens or an unsafe next counter fail before writes; a valid MAX_SAFE_INTEGER counter is not incremented or silently reset.

Run `node scripts/unreadable-storage.mjs` for all 8 production recovery cases, or `REVISION_ONLY=1 node scripts/unreadable-storage.mjs` for the four revision cases (localhost 4180; Chromium path via CHROME_BIN). Tests create synthetic progress and a real compressed photo, write malformed revision fixtures through IndexedDB, and use actual Settings import/confirmation. String and NaN repairs produce a safe numeric revision, preserve exact backup state/photo bytes on reload, accept a later durable diet edit, and export/reload correctly. A genuine metadata token change after hydration and the maximum counter case preserve both records exactly. All 8 recovery cases passed on Chromium 154.0.8037.57 / Debian 13.

Release remains rc.2. [Release/rollback instructions](RELEASE.md) prohibit in-place downgrade to pre-IndexedDB builds; backup format v2 remains unchanged. PR overview was not edited because the existing metadata-write restriction remains in force. Physical-device and other-browser acceptance gaps remain open.

## Incoming backup photo readability — 2026-11-27

At b735e24, structurally valid v2 backups containing an empty PNG or junk JPEG reached Settings replacement confirmation and overwrote a good synthetic destination run/goal/photo. Empty PNG legacy import also replaced the destination photo. Incoming files now undergo browser image decoding before confirmation or writes. Decoding is sequential (one image at a time), with a 10-second per-image timeout and source cleanup; unreadable/timed-out photos produce retry/repair guidance and leave destination data intact. Imported image bytes are never resized or re-encoded. Existing JPEG/PNG/WebP/GIF and legacy portability semantics remain.

This check is import-only. Structural parsing and existing on-disk hydration/recovery are unchanged; original unreadable image bytes remain exportable both in otherwise valid stored data and in raw corrupt-data recovery. It does not claim that every malformed binary is detected if the browser can decode it, or that all browsers support every file identically.

Run `node scripts/import-photos.mjs` (production localhost 4180; synthetic disposable Chromium profiles): 8 PASS for empty/junk v2, empty legacy, valid supported formats with maximum observed decode concurrency 1, valid legacy, canceled replacement, existing on-disk invalid-byte export and explicit raw-corruption export. Invalid cases assert zero confirmations and exact destination state/photo/goal equality after reload and Settings export. Valid cases preserve original encoded bytes.

The quota regression now uses a genuinely decodable 640×640 seeded-noise PNG, replacing the former arbitrary JPEG noise fixture. Actual Chromium quota enforcement still rejects the oversized atomic write and preserves the prior snapshot/export; later saves/retry remain covered. Full capacity validation passed all 5 checkpoints with 150 photos / 5,857,561 encoded map bytes, including replacement restore/reload, delete/erase and legacy upgrade. Its helper now waits for a fresh import result rather than a stale success toast before navigating away.

Follow-up explicitly deferred: repeat legacy imports can inflate task/day counters. The existing legacy counter calculation was not modified in this change. Other-browser/device and slow/resource-constrained decoding remain unverified; a valid image that cannot decode within the bound is conservatively rejected before replacement.
