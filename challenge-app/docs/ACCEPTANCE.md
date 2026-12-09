# Challenge Tracker acceptance handoff

Status: v1 release candidate for a finished usable product; persistent goal OPEN through browser/device acceptance and authorized launch. Review [draft PR11](https://github.com/ExcaliburGroupLead/Experiments-/pull/11). No merge or deployment is authorized by this handoff.

## Reproduce the preview

On a machine with access to the private repository (Node 24 was used here):

```bash
git clone --branch codex/challenge-app-reliability --single-branch https://github.com/ExcaliburGroupLead/Experiments-.git
cd Experiments-/challenge-app
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open **http://127.0.0.1:4173/** on that machine. In this managed workspace, the existing checkout is `/workspace/Experiments-/challenge-app`; if the default npm cache is unwritable, use `npm ci --cache /tmp/challenge-npm-cache`. This is a local preview, not a published site. Serve over HTTPS or localhost; file:// editing is unsupported.

For an existing clone, fetch and switch to `codex/challenge-app-reliability`, then `git pull --ff-only` before the npm commands. Keep one editing tab open. Other tabs are read-only until the editing tab closes and they reload.

## Automated acceptance

Historical pre-rc.2 baseline: 9 UI checks, 37 reliability checks and 20 production smoke flows passed; zero failures. rc.2 storage checks are described in [PHOTO_STORAGE.md](PHOTO_STORAGE.md); see the latest development checkpoint for final results. Typecheck/build pass. These results are from Chromium 154.0.8037.57 on Debian 13.

Run these sequentially inside `challenge-app/` (the browser suites rebuild dist):

```bash
npm run typecheck
npm run build
npm run lint
CHROME_BIN=/usr/bin/chromium npm run test:ui
CHROME_BIN=/usr/bin/chromium npm run test:reliability
CHROME_BIN=/usr/bin/chromium npm run smoke
CHROME_BIN=/usr/bin/chromium npm run test:hosting-migration
CHROME_BIN=/usr/bin/chromium npm run test:photo-capacity
```

Set `CHROME_BIN` to the installed Chromium path. UI/reliability/smoke use local ports 4176, 4174–4175, and 4173 respectively; stop a preview using a needed port first. See [development evidence](DEVELOPMENT.md) for final results and the distinction between real-browser and injected-failure checks. Lint has four inherited non-blocking warnings.

## Small owner/device checklist

Use synthetic challenges, goals and a test photo; preserve any existing browser data with an export before review.

- [ ] In the actual desktop browser, set its menu zoom to 200% and 400%. Navigate Today/Explore/Settings/detail, open and close dialogs, and reach inputs/save/close without clipped content or lost focus. Automated narrow-viewport and text-scaling proxies passed; native menu zoom was not automated.
- [ ] On each intended mobile/browser target, check portrait/landscape, the on-screen keyboard in goal dialogs, camera/file selection, photo persistence after reload, and backup export/import/cancel. Actual devices were not tested here.
- [ ] With the intended screen reader (for example VoiceOver or TalkBack), verify task/goal pressed states, edit controls, selected navigation, dialog label/focus return and storage-error announcements. No screen-reader sign-off is claimed.
- [ ] On those browsers, verify close/reload editing-tab takeover and navigation back/forward/background return. A read-only returned tab must reload before editing. Actual Chromium contention/close takeover and genuine BFCache Back restoration passed (see 2026-11-27 evidence below); other-browser, physical lifecycle and privacy modes remain unverified.
- [ ] Owner accepts the current documented behavior: local-only data, one editing tab, strict/flexible rules, and challenge completion after day 75 ends. Requests to change those behaviors are separate product decisions.


### iPhone Safari / Files backup check

**Pending: requires a physical iPhone and two approved, disposable HTTPS origins reachable by and trusted on that phone.** Use only synthetic data. Do not import over existing progress, change personal download settings, or use a production data profile.

**Preflight:** Serve the same pinned production build on A and B. A and B may share a hostname if they use different HTTPS ports; different paths alone share storage and the writer lock. Do not substitute a plain HTTP Wi-Fi address for desktop loopback: [Web Locks requires a secure context](https://www.w3.org/TR/web-locks/#navigator-mixins). Before opening the Files flow, verify each origin starts as an editor, can save a different synthetic task through reload, and does not see the other's task. If an origin is read-only, check `isSecureContext`, `navigator.locks?.request`, and IndexedDB availability before treating it as a Tracker defect. Record the origin and build revision. If a suitable private test origin is unavailable, leave this gate open.

1. Obtain the verified **synthetic 150-photo fixture** described below (`tracker-synthetic-150-096f04dd656a.json`), with its receipt; verify the seed file's complete length and SHA-256 before transfer. In **Settings on disposable origin A**, import that file and confirm replacement. Reload and verify the archived first round and retained second round, their dated histories, and all 150 photos. Record the tested build revision, fixture source revision, iPhone model, iOS/Safari version and configured Downloads destination without altering it. The fixture contains only generated images; it does not exercise native Camera capture.
2. In Settings, choose **Export backup**. In Safari Downloads and then Files, find the actual dated JSON file; a click or an in-app success notice is not a pass. Record filename, size and location. Apple documents [Safari Downloads settings](https://support.apple.com/guide/iphone/customize-your-safari-settings-iphb3100d149/ios) and [finding downloads in Files](https://support.apple.com/en-us/102440). The backup includes unencrypted progress photos; an iCloud Drive destination may sync the file.
3. In a separate test origin B, create different synthetic progress and a photo. Pick the exported file from Files in Settings and cancel the first import at confirmation. Verify B's existing task, goal, history, and photo are unchanged after reload.
4. Select the same file again and confirm. Reopen the restored history and photo, reload, and verify both again. When practical, export B and compare exact decoded photo bytes and backup state against A; A should remain unchanged. Browser-local storage does not sync between origins.
5. For this full-capacity transfer, record the actual Safari-downloaded file's byte length/hash, time, image count and exact state/photo-map match after reload on B. The seed fixture's complete SHA-256 identifies the input file; a later Safari export may have a different `exportedAt`, so compare state and all photo bytes separately rather than requiring the entire JSON hash to stay identical. A must remain intact. If the file is missing, truncated, or cannot be selected/restored, capture the exact failing step on the pinned build. Keep native Camera/Add-photo capture as a **separate pending device check**; successful JSON/Files transfer does not validate Camera.

6. **Archived Progress photos keyboard/touch check (pending on Safari):** Generate the synthetic six- and two-photo JSON fixtures with `node scripts/photo-strip.mjs` (ignored `.smoke/photo-strip-six.json` and `.smoke/photo-strip-two.json`). On a disposable approved test origin, import the six-photo fixture through Settings, then open its archived run with **View history**. At a narrow portrait width, confirm the photo strip itself overflows horizontally while the page does not. With an attached keyboard and the device's normal keyboard-navigation settings recorded, use real Tab from Back to reach the strip without a mouse or script focus. Check visible focus; use Right Arrow until the sixth dated image and **Day 6** caption are fully visible, then Tab away without trapping focus. Record whether Safari provides this focus stop and its announced name; do not assume Chromium's automatic focus behavior. Also swipe horizontally to the last photo. Verify the six ordered dates/colors/captions and export/reload bytes. Repeat with the two-photo fitting fixture: it should need no extra strip focus stop and must retain ordinary browsing/touch behavior. Record exact iOS/Safari, keyboard/settings and any failing step; leave keyboard acceptance open if no keyboard is available.

### Single-tab Back recovery (optional during the phone pass)

On an approved disposable origin, close any other tabs for that origin. Save a
synthetic check-in, navigate to a harmless page in the same tab, then tap
**Back**. Record whether this is a fresh load or a back/forward cache restore
(`pageshow.persisted` if inspecting the page). A fresh load should be editable.
A cached restore should remain read-only until reload. Record the message
verbatim, especially if it asks you to close an editing tab when none exists.
Reload, confirm the first check-in is intact, save a second edit, then reload
once more to verify both persist. If Safari does not restore from cache, leave
that branch unverified. If the message is misleading, flag it as a copy issue;
do not weaken the writer lease. This is separate from the two-tab writer check
and does not add a release gate.

### Compare the four Safari test files on-device

Use [the test-only comparison page](../scripts/iphone-backup-compare.html) from an approved disposable HTTPS origin, not from the release build. Choose the verified seed, A's original Safari download, B's export after the confirmed restore and reload, and A's repeat export after B is restored. A regenerated seed requires its own verified receipt and SHA-256. Record the comparison result along with the actual Safari Downloads location and stopwatch time. The page compares the full state and each of the 150 photo payload strings with the verified seed, ignoring exportedAt and JSON object key order. It shows each file's size and SHA-256. It does not upload files, access tracker storage, verify the cancellation step, or replace visual inspection of the restored history.

A remote real-iPhone session is an alternative only if device access, session time, and both disposable HTTPS origins are approved and verified. The same session must retain Files across A and B; do not reset or switch devices. If the seed is not already in Files, serve the synthetic seed separately as a normal attachment on the approved test origin, verify its receipt, then use the native picker. Do not send the private checkout or real backups to a vendor. Record Camera and physical-keyboard coverage separately. A Linux Firefox 157 smoke test of the comparison page at 320 pixels passed seven checks with 150 synthetic payloads: missing selections, matching content despite key order/timestamp differences, changed photo, changed state, missing photo, malformed JSON, and wrong receipt hash. No requests followed page load. This tests the helper only; no iPhone run or deployment occurred.

### Optional private Codespaces preflight

If the owner already has an approved Codespace for this private repository,
build once from the pinned revision. Serve only a disposable copy of the
production output, not the checkout. Two static servers bound to loopback
at ports 4177 and 4178 can use the same directory. Keep **both** forwarded
ports private. GitHub gives each port a [distinct HTTPS address](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace?tool=webui)
and limits [private port access to its creator](https://docs.github.com/en/codespaces/reference/security-in-github-codespaces#port-forwarding).
Before opening any test file, confirm both the entry pages and direct asset
URLs deny signed-out access. Open both addresses as top-level Safari pages
on the same iPhone as the signed-in creator. On each, confirm secure context,
editor mode, and a different synthetic check-in that survives reload without
appearing on the other origin. Only then run the Files comparison above.

Keep the synthetic seed and helper out of the production output. If needed,
serve them from separate disposable private staging. Check Codespaces quota
and idle timing beforehand; forwarded browser traffic alone is not a reason
to assume the session will stay active. If either port cannot authenticate,
save, or retain isolation, stop before importing. Remove the private forwards
and disposable staging after the rehearsal. No Codespace, iPhone session, or
forwarded endpoint has been verified for this project.

### Verified synthetic capacity seed (desktop evidence only)

Run `CAPACITY_FIXTURE=1 npm run test:photo-capacity` to opt in. The ordinary command saves no fixture. Only after all capacity assertions and a Settings import of the exact saved download into a clean separate local origin pass does the harness publish a uniquely named folder under ignored `.smoke/capacity-fixtures/verified-*`. It retains `receipt.json`; generated backups are never committed. Failed verification removes staging; interrupted processes may leave only hidden `.pending-*` staging, which is not a verified fixture. Repeated runs never overwrite another fixture.

Verified seed from Chromium 154.0.8037.57:

- File: `tracker-synthetic-150-096f04dd656a.json` — **5,874,784 complete file bytes**.
- SHA-256: `096f04dd656a33dc34e89e15fc2b202dc4e48a39d94905d7c78d82d72406e2e5`.
- 150 photos; serialized photo-map size **5,857,561 bytes**, distinct from the complete download.
- Clean source/build commit: `ffdd5bea1054d8eaf655abeab960c9d1c32117d3`.
- Built `dist` manifest-content SHA-256: `c47114df1b54fbc97ce7e6a7148ed4b4cfb942e9105fd0328d42a520c2cdb040` (sorted relative paths, NUL, bytes, NUL).
- Local verified file: `.smoke/capacity-fixtures/verified-DegQWS/tracker-synthetic-150-096f04dd656a.json`; receipt beside it. Original Settings filename: `challenge-backup-2026-08-14.json`.

This is the Settings download captured with `download.saveAs`, not reconstructed JSON. Six desktop checks passed, including clean `127.0.0.1:4192` import/reload/re-export with exact state/photo-map equality. The separate normal run passed five capacity checks and created no additional fixture. A Library copy was attempted but the uploader returned no success receipt or Library ID; do not assume it is available there. The verified local file remains usable for approved transfer.

No iPhone backup or photo-strip keyboard defect has been established and no physical-device run is claimed.

## Remaining gates to launch

1. Complete remaining desktop and mobile browser checks. Linux desktop Firefox 157 now passes the targeted backup, photo recovery and two-tab editing checks below. Broader Firefox UI/lifecycle, Safari/WebKit, physical devices, native zoom and screen readers remain open.
2. Approve merge/publication and identify the static HTTPS hosting destination. See [release steps and rollback](RELEASE.md). No deployment has occurred.

The user has chosen a finished product. Do not reopen the test-ready-versus-live scope question. Resume implementation for any reproduced acceptance defect; no new feature expansion is required for v1.

## Local hosting-migration rehearsal — 2026-11-20

Run from `challenge-app/` after `npm ci`:

```bash
CHROME_BIN=/usr/bin/chromium npm run test:hosting-migration
```

Reserve loopback ports 4177 and 4178. The script builds production once and serves that same `dist/` at both origins (also compares HTML/asset bytes). It creates one fresh UTC Chromium context with no existing data, starts a synthetic run, completes a task and named goal, uploads a generated magenta image labeled SYNTHETIC TEST, and exports through Settings. While A remains open, B must start empty and hold its own exclusive editor lock. B imports the downloaded file through Settings with confirmation, reloads, and compares full saved state (including dates/counters/task/goal history), all photo bytes, the 75-cell history and a decoded photo against A. A is verified unchanged before and after its own reload; both origins still hold editor locks. Browser context/downloads and local servers are closed afterward.

Result: all four rehearsal checkpoints PASS, zero failures, Chromium 154.0.8037.57 / Debian 13. Build, typecheck and lint pass (four inherited warnings); whitespace check passes. No app source or lockfile changes. Existing 9 UI / 37 reliability / 20 smoke results above are historical and were not rerun for this focused test-only change.

Limits: same-machine loopback origins distinguished by port, same production bundle, UTC, one current-day synthetic run/photo. This does not test public hosting, HTTPS provider configuration, domain changes, other devices/browsers, Safari/Firefox, private mode, full 75-day/photo-volume migration or old/new bundle compatibility. Remaining launch gates are unchanged; nothing was merged/deployed or published publicly.

## rc.2 photo-storage terminal verification — 2026-11-21

On Chromium 154.0.8037.57 / Debian 13, synthetic localhost profiles: **27 reliability, 9 UI, 20 smoke and 4 two-origin checks passed, zero failures**. The full capacity regression passed all five archive/restore/delete/reload/upgrade checkpoints, with 150 real compressed uploads retained (5,857,561 encoded photo-map bytes). Reliability and capacity passed on the final storage/route implementation; the subsequent detail-header/action wrapping change was verified by UI, smoke and two-origin reruns. Production builds/typechecking passed; lint passed with four inherited warnings; whitespace check passed.

User-visible corrections also cover immediate selected-screen rendering after asynchronous hydration, keyboard focus after a failed goal save, and detail controls at 200% text scale. Backup v2, image quality, challenge rules and editing-tab ownership are preserved. Browser-enforced DevTools quota tests and injected failure cases are distinguished in [PHOTO_STORAGE.md](PHOTO_STORAGE.md); physical disk exhaustion/power loss, Firefox/Safari and real mobile/accessibility acceptance remain unverified. No merge, deployment, public publication or PR metadata change was performed. The bounded storage assignment is complete; the existing device and launch-approval gates remain open.

## Queued photo intent final verification — 2026-11-22

PASS: six production Chromium photo-queue cases, 27 reliability checks and 20 production smoke checks; zero failures on the final implementation. Production build/typecheck passed; lint passed with four inherited warnings; whitespace check passed. Commands: `node scripts/photo-queue.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run lint` (Chromium 154.0.8037.57, Debian 13, Node 24). All tests used synthetic profiles/data. The intermediate cached-date guard failure was corrected and the complete reliability suite rerun successfully.

Confirmed outcome: selected-before-midnight and prior-round requests cannot silently complete another day/round; clear retry guidance appears, prior photo bytes survive, and Settings exports equal persisted/reloaded state. Valid same-day queue still works. Successful restart/restore generations identify same-ID/same-start-date replacement without invalidating ordinary checklist changes. Prior 150-photo capacity, UI and two-origin suites were not rerun for this bounded change; their earlier evidence remains historical. Firefox/WebKit unavailable and physical-device/accessibility gates remain open. No PR metadata edit, merge or deployment. Next ready work remains those acceptance/launch gates; no additional feature scope introduced.

## Daily intent terminal verification — 2026-11-23

Final PASS on Chromium 154.0.8037.57 / Debian 13: 9 production daily-intent cases, 6 production photo-queue cases, 27 reliability checks and 20 production smoke checks. Zero failures in the final complete runs. Build/typecheck passed; lint passed with four inherited warnings; whitespace check passed. The stopped incomplete reliability run was followed by an isolated queued-counter pass and a full 27-check pass on unchanged source. Day 75 cutoff, duplicate completion, archived-history protection and queued same-day increments remain covered by reliability checks.

Reproduce sequentially from challenge-app: `node scripts/daily-intent.mjs`, `node scripts/photo-queue.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run lint` with `CHROME_BIN=/usr/bin/chromium`. Rendered-date controls reject stale changes with retry guidance, leaving new-day values and prior history unchanged across exact Settings export/reload comparisons. Normal same-day checks and multiple counter increments compose. Same-ID restart/restore invalidation is verified through normal UI controls, without store-only substitutes.

Earlier 150-photo capacity, dedicated UI and two-origin results remain historical; these full suites were not rerun for this change. The capacity script's new-day fixtures now explicitly trigger the app's normal visibility refresh, matching the quota scenario that passed in the final reliability run. Firefox/WebKit remain unavailable here, and physical-device/accessibility acceptance remains open. No PR metadata edit, merge, deployment, user-data operation or browser download occurred. Bounded daily-action fix is complete; remaining product acceptance/launch gates are unchanged.

## Inaccessible storage terminal verification — 2026-11-23

Final Chromium 154.0.8037.57 / Debian 13 results: 4 focused production recovery cases PASS; 27 reliability checks PASS; 9 UI checks PASS; smoke 19 PASS and 1 SKIP (earlier-in-week rest-day scenario cannot run on Monday). No failures. Build/typecheck, lint and whitespace checks passed; four inherited lint warnings remain. Existing reliability controls cover legacy/journal recovery, readable raw corruption, migration failures, quota recovery, dates and tab ownership. The focused suite additionally repaired readable orphan-photo corruption through Settings and verified portable state/photo fidelity after reload.

All inaccessible-active cases preserve complete IndexedDB records/photo bytes and localStorage through failed Settings replacement/erase. Unknown initial read never authorizes mutation. Marker-only recovery is unavailable; genuine legacy remnants export explicitly as partial and omit active data. Normal portable backup and readable raw recovery remain supported. Run `node scripts/unreadable-storage.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run test:ui`, `npm run lint` sequentially with `CHROME_BIN=/usr/bin/chromium`.

No reset, downgrade, cleanup on failed read, PR metadata write, merge, deployment, browser download or real-data use. Earlier full-capacity, daily-intent and two-origin suites were not rerun for this bounded correction; prior results remain historical. Firefox/WebKit and physical-device/accessibility gates remain open. Bounded recovery correction complete; existing product acceptance/launch gates unchanged.

## Canvas failure terminal verification — 2026-11-25

Final results on Chromium 154.0.8037.57 / Debian 13: 10 production photo-queue cases PASS (6 prior day/round cases plus missing context, draw failure, canvas preparation and encoding failure); 27 reliability checks PASS; 20 production smoke checks PASS. Build/typecheck and whitespace checks passed; lint passed with four inherited warnings. No failures in the final complete runs. The initial simulated transaction-abort preservation failure did not recur in the isolated test or full rerun; cause remains unestablished and is recorded above. The final suite additionally asserts the abort injection fired exactly once.

Verified through normal photo input: exact prior photo/state preservation on failed replacement, existing retry feedback, a later durable diet save, portable Settings export, successful distinct-image retry/reload, and exactly one temporary URL revoke per failed/successful replacement. Compressor edge/quality and all day/round/transaction guarantees unchanged. No real progress/photos used.

Reproduce sequentially: `node scripts/photo-queue.mjs` (or `CANVAS_ONLY=1 node scripts/photo-queue.mjs` for four canvas cases), `npm run test:reliability`, `npm run smoke`, `npm run lint`, using `CHROME_BIN=/usr/bin/chromium`. Failures are injected canvas API faults; actual GPU exhaustion, physical cameras/devices and Firefox/WebKit were not verified. Dedicated UI, full-capacity, daily-intent, unreadable-storage and two-origin suites were not rerun for this narrow helper correction; their prior evidence remains historical. No merge/deployment or PR metadata change. Scoped correction complete; existing broader acceptance/launch gates remain open.

### Daily photo decode with no callback (browser check pending)

A controlled helper/queue reproduction held both image callbacks; a queued
check-in and export could not proceed until the test delivered an error.
This is not an observed device failure. The daily photo helper has no decode
deadline; backup import uses a separate bounded decoder.

Extend `scripts/photo-queue.mjs` with a synthetic replacement for a saved
photo. Hold both callbacks and queue a same-day check-in, then request Settings
export without reloading. If controls prevent either request while saving,
record that distinction. In a bounded-failure candidate, verify the existing
retry message, untouched original photo bytes and checkmark, persisted task,
and export of the committed snapshot. Deliver the obsolete callback afterward
and confirm there is no extra canvas work, write, or URL cleanup. Retain success
and midnight/restart/import controls. If confirmed, bound only the daily
decoder; keep writer ownership, date guards, queue ordering and backup format
unchanged. This does not add a physical-device gate.

## Revision repair terminal verification — 2026-11-26

PASS: 8 production recovery cases (including string/NaN confirmed repair, real changed-token conflict and overflow), 27 reliability checks, 10 production photo-queue cases, 9 production daily-intent cases and 20 smoke checks. Zero failures in final runs. Build/typecheck and whitespace checks passed; lint passed with four inherited warnings. Production app source remained unchanged during the final sweep. Existing read-abort/version-mismatch/legacy recovery, writer ownership/takeover, queue composition and day/round guards all remain covered.

Reproduce sequentially: `node scripts/unreadable-storage.mjs`, `npm run test:reliability`, `node scripts/photo-queue.mjs`, `node scripts/daily-intent.mjs`, `npm run smoke`, `npm run lint` with `CHROME_BIN=/usr/bin/chromium`. No real data, merge or deployment. PR metadata action was not retried under the standing restriction; rc.2 overview, evidence and pre-IndexedDB downgrade constraints remain in PHOTO_STORAGE.md and RELEASE.md. No new denial occurred. Dedicated full-capacity, UI and two-origin suites were not rerun for this bounded correction; earlier results remain historical. Firefox/WebKit and physical-device/accessibility checks remain open. Scoped revision fix complete; broader acceptance/launch gates unchanged.

## Stable run identity and destructive-action acceptance — 2026-11-27

Settings now identifies every run with preset, start date including year, lifecycle status (Active/Finished/Archived), and the complete immutable run ID. The same label appears in the visible row, History/Delete accessible names, history header and permanent-delete confirmation. The full ID prevents truncated collisions and never renumbers when another run is removed. Visible action text remains a prefix of its accessible label. Rows/header wrap at narrow widths. Storage schema, routing, saved data and deletion scope are unchanged.

All Restart entry points (missed day, detail and completed card) share the existing accurate confirmation: “Restart from Day 1 and clear this run’s log and photos? Archive instead to keep its history.” Native confirmation remains in place.

Final PASS on Chromium 154.0.8037.57 / Debian 13: 11 production UI checks, 27 reliability checks, 20 smoke checks, 9 daily-intent cases, and all 5 capacity checkpoints (150 compressed photos / 5,857,561 encoded map bytes). Build/typecheck, lint and whitespace checks passed; four inherited lint warnings remain. The first UI run's assertion compared a canceled visible row to a differently ordered stored ID; corrected to compare the actually clicked row, with no product sorting/routing change. Final suites have zero failures.

The new UI case starts and archives two same-date 75 Hard runs through normal controls with distinct checklist data and real synthetic red/blue photo bytes. It verifies distinct visible/accessibility labels, each chosen history/photo, canceled deletion preserving full exported/reloaded data, confirmed deletion removing only the chosen run/photos, unchanged survivor identity after reload/export, and 320px reflow. A separate case dismisses and checks exact Restart wording at all three entry points; missed/completed states use isolated date fixtures. Existing reflow/text-scaling tests remain proxies, not native browser zoom or physical-device checks. Browser role/name assertions do not establish physical screen-reader acceptance.

Reproduce sequentially from challenge-app: `npm run test:ui`, `npm run test:reliability`, `npm run smoke`, `node scripts/daily-intent.mjs`, `npm run test:photo-capacity`, `npm run lint` with `CHROME_BIN=/usr/bin/chromium`. Focused UI commands: `UI_FILTER='same-date' npm run test:ui` and `UI_FILTER='restart prompts' npm run test:ui`. The historical old-storage baseline harness intentionally retains its old Delete selector; current capacity selectors use the distinct accessible names.

No real browser data, schema migration, permission change, public hosting, deployment, merge or PR metadata edit. Dedicated photo-queue, unreadable-storage and two-origin suites were not rerun for this presentation/confirmation change; their previous results remain historical. Firefox/WebKit and actual mobile/screen-reader acceptance remain open. Scoped usability fix complete; broader acceptance/launch gates unchanged.

## Genuine browser Back / BFCache acceptance — 2026-11-27

**PASS: actual BFCache restoration, not a cold reload.** Both independent production runs on Chromium 154.0.8037.57 / Debian 13 returned the same document identity with `pageshow.persisted` events `[false, true]`, `pagehide.persisted` `[true]`, and CDP `Page.frameNavigated.type = BackForwardCacheRestore`. No BFCache-not-used reasons were reported. The final harness passed all three checkpoints:

1. A starts a synthetic run and checks diet through normal UI. Navigating away releases its lease; B at the same origin sees that data, acquires editing ownership and records water = 8.
2. Browser Back in A genuinely restores the cached document. A displays read-only status; an attempted diet edit cannot change either A's original task or B's water value. The full durable snapshot equals the combined data.
3. After B closes, explicit reload of A shows the correct diet/water UI and exact combined snapshot, permits a workout edit, and preserves all data across Settings export and another reload.

Reproduce from `challenge-app/`: `CHROME_BIN=/usr/bin/chromium node scripts/bfcache.mjs`. It runs the production build and serves its unchanged dist files at `http://127.0.0.1:4181`; the away document is a separate synthetic page at `http://localhost:4181/away`. Reserve localhost port 4181. Chromium is launched directly with `--headless=new`, a fresh regular on-disk profile, `--no-sandbox`, `--disable-dev-shm-usage`, `--no-first-run`, `--no-default-browser-check`, and loopback remote debugging on an ephemeral port. The endpoint is read only from that newly created profile. It then connects with installed Playwright 1.62.1 over CDP, avoiding Playwright's default `--disable-back-forward-cache` launch flag. History traversal uses `Page.navigateToHistoryEntry`, not Playwright goBack/load-lifecycle assumptions. Acceptance explicitly requires persisted pageshow plus unchanged document identity. A miss exits separately (code 2) and records CDP/performance reasons instead of claiming a restoration pass.

Synthetic report goes to ignored `.smoke/bfcache.json`; browser/profile/local server are disposed after the run. No real progress, photo or personal browser data was used. Runtime source is unchanged from 520881c; no product defect was demonstrated and no runtime fix was made. Production build/typecheck and lint pass (four inherited warnings); whitespace check passes. Earlier unrelated regression suites were not rerun for this test/documentation-only change.

Limits: Linux headless Chromium, regular profile, one local origin plus a cross-hostname localhost away page, one task and one counter edit. This does not establish physical mobile/background-resume, Forward-button, private-mode lifecycle, Safari/Firefox, screen-reader, public HTTPS hosting-header or deployment behavior. Those acceptance gates stay open. No host setup, deployment, merge, new PR or PR metadata edit.

## Incoming photo validation terminal verification — 2026-11-27

Final PASS on Chromium 154.0.8037.57 / Debian 13: 8 focused production Settings import/recovery cases, 27 reliability checks, 20 smoke checks and 5 full-capacity checkpoints (150 photos / 5,857,561 encoded bytes). Build/typecheck, lint and whitespace checks passed; four inherited lint warnings remain. Final runs have zero failures. The earlier capacity failure was a stale-toast harness race; corrected to wait for the new validation result and require the complete restored snapshot before starting round two. No product navigation/confirmation safeguard was weakened.

Reproduce sequentially: `node scripts/import-photos.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run test:photo-capacity`, `npm run lint`, with `CHROME_BIN=/usr/bin/chromium`. Import decoding is sequential and capped at 10 seconds per image; supported incoming bytes remain unchanged. Empty/junk images are rejected before replacement confirmation, preserving the exact good destination through reload/export. Genuine decodable-image quota writes retain atomic rollback coverage. On-disk original/raw recovery remains exportable.

Separate follow-up remains open: repeat legacy-import task/day counter inflation. Its calculation is unchanged and outside this commit's scope. Dedicated UI, daily/photo queue, unreadable-storage, BFCache and two-origin suites were not rerun here; relevant older results remain historical. Firefox/WebKit, physical devices, and slow/resource-constrained decoding were not verified. No real data, merge, deployment, hosting setup, PR metadata edit or external communication. Scoped incoming-photo fix complete; broader acceptance and the explicit counter follow-up remain open.

## Completed legacy backup re-import — browser check pending (2026-12-09 UTC)

A synthetic source-level run at `8c05efc` found that repeating a legacy import can also double the completed-round counter. Start with an empty profile at fixed local date 2026-11-01. Use a v1 backup starting 2026-08-01 with all six tasks completed on each of 75 days (through 2026-10-14). Keep one generated photo payload in the fixture. The first import and reconciliation produced **450 tasks / 75 days / 1 completed round**. The identical import with replacement accepted, then reconciliation, left one attempt but produced **900 / 150 / 2**. Conversion gives each new record a new ID and clears `finishCounted`, so the next reconciliation can award the same round again. These observations used synthetic data and stubbed storage, not the production Settings UI or a physical device.

In the production Settings import harness, import, reload, and export after each accepted replacement. Require one retained attempt with the expected dated history and matching generated photo bytes, and unchanged counters on the second export. Compare the full snapshot around **Cancel**; also verify repeat v2 replacement preserves that backup's counters and that a genuinely new attempt can still start. Keep this separate from iPhone Files acceptance and from deciding how lifetime counters should behave on deletion or replacement with a different legacy file. No runtime change in this documentation update.

## Earlier workspace checkpoint: Firefox availability and portable harness — 2026-11-27

This earlier workspace could not download its Playwright 1.62.1-matched Firefox 153 (revision 1538), so no Firefox checks ran there. The later verification with a preinstalled matched Firefox 157 pair is documented below.

Both existing scripts now accept `TRACKER_BROWSER=firefox` and use the installed controller's matching browser. When that matching browser cache is available, run sequentially:

```bash
PLAYWRIGHT_BROWSERS_PATH=/path/to/matching-cache TRACKER_BROWSER=firefox npm run test:hosting-migration
PLAYWRIGHT_BROWSERS_PATH=/path/to/matching-cache TRACKER_BROWSER=firefox node scripts/import-photos.mjs
```

Verified on Debian 13 / Chromium 154.0.8037.57, Playwright 1.62.1: **5 hosting-migration/takeover checkpoints and 8 import-photo cases passed, zero failures**. Both suites build/typecheck the production app and use disposable synthetic browser contexts on localhost. Migration checks exact date, tasks, goals, full history and photo bytes through Settings download/import and reload; separate origins remain independent. The added same-origin check rejects edits by the secondary tab, permits takeover after the owner navigates away and the secondary reloads, rejects edits by the returning former writer, and preserves the combined data through explicit reload and Settings export. The other origin stays unchanged. This is ordinary navigation/reload, not BFCache evidence.

Import cases cover invalid v2/legacy images, valid JPEG/PNG/WebP/GIF, valid legacy, cancellation, and original/raw on-disk recovery. `npm run lint` passed with the same four inherited warnings. Reproduce Chromium with `npm run test:hosting-migration`, then `node scripts/import-photos.mjs`; default executable is `/usr/bin/chromium` (override with `CHROME_BIN`). No runtime source, dependency lockfile or stored-data format changed.

Chromium-only quota and genuine Back/BFCache tests were neither rerun nor counted as Firefox evidence. The Firefox availability and product evidence reported here apply only to this earlier workspace checkpoint. WebKit, physical mobile and actual screen-reader gaps remain open. Separate repeat legacy-import counter follow-up is unchanged. No deployment, merge, hosting setup, PR metadata edit or real-data use.

## Firefox 157 backup and editing acceptance — 2026-11-27

**Passed: 5 migration/takeover checkpoints and 8 photo-import cases, zero failures.** Verified the exact application and tracked harnesses from `9be6cd2a281f341fcdf024aa8c18c65facd8cbb7` on Debian 13 headless desktop Firefox 157.0. All 63 tracked app files matched their Git blob IDs; the lockfile and production build were unchanged for both suites. The browser-only test import used a preinstalled Playwright 1.64.0 controller with its matching Firefox revision 1555 in a separate workspace. The project still declares Playwright 1.62.1; these results are not a Firefox 153 run.

- **Backup and two tabs:** production Settings export/import across two isolated loopback origins preserved the date, tasks, goals, rendered 75-day history and exact synthetic photo bytes after reload. Two tabs at the same origin could not edit concurrently. After the owner left, the second tab could take over; the former owner returned read-only. A rejected edit did not change stored data, and the other origin remained untouched.
- **Incoming photos:** malformed current and legacy backups were rejected without replacing good destination data. Valid PNG/JPEG/WebP/GIF and legacy inputs, cancellation, and original/raw recovery downloads passed.
- **Scope:** this is targeted Linux desktop evidence on a secure loopback context with synthetic data. It does not establish Firefox BFCache, storage-quota injection, broader UI, Safari/WebKit, physical-device, accessibility or hosted HTTPS acceptance. Nothing was merged, deployed or run against real user data.


## Archived day-grid acceptance — 2026-11-28

Reproduced on clean baseline daafd4c in production Chromium 154.0.8037.57 / Debian 13: using only normal controls, complete Jan 1, check diet on Jan 2, upload one generated photo through the real compressor, then Settings → View history → Archive and reopen. On a Jan 5 visit, archived Jan 2 changed Today→Missed, Jan 3 Future→Missed and Today moved to Jan 5, despite unchanged durable records. Settings itself has no Archive action; the test follows its history entry to the existing detail action.

Fixed only DayGrid rendering: archived dates describe saved records as Complete, Recorded incomplete, or No check-in. They no longer acquire new Missed/Today markers or legends as the clock advances. Existing records, including older archives without an archive timestamp, require no migration or inferred archive date. Each cell provides day number, full date/year and status in an accessible list item, without interactive roles or 75 added tab stops. Active-run date classification is unchanged.

Final verification: **2 focused production checkpoints, 11 UI checks and 20 smoke checks passed; zero failures**. Build, explicit typecheck, lint and whitespace checks pass; lint retains four pre-existing warnings. Focused checks compare all 75 archived cells across Jan 2, Jan 5 and Jan 9 reloads, exact Settings-export state/photo payloads, decoded original photo bytes, accessible list/text, absence of grid tab stops, keyboard history/back entry, touch history entry and no horizontal overflow at 320×700. Separate active Hard and Soft controls still mark yesterday Missed and the current date Today after rollover; archived record and photos remain exact. Only synthetic browser data was used.

Reproduce sequentially from `challenge-app/`: `node scripts/archived-history.mjs`, `npm run typecheck`, `npm run lint`, `npm run test:ui`, `npm run smoke`. Focused script builds production and uses localhost port 4183; reserve that port. `ARCHIVE_BASELINE=1` is a diagnostic mode for the old DayGrid implementation, expected to fail on the fix. No stored/exported schema, state, photo, active rules or restart logic changes. Broader storage/quota/queue suites were not rerun for this presentation-only correction. Actual screen-reader output, physical touch devices, Firefox and WebKit were not tested; browser accessibility-tree text and touch emulation do not establish those claims. No deployment, merge or real data. Existing broader release gates remain open.

## Archived summary follow-up — 2026-11-28

Archived detail now shows recorded completed days and percentage across the entire preset date range, without live Day/Streak. Production UI reproduction confirmed both elapsed-time drift and completed-total truncation on clock reversal. The extended `node scripts/archived-history.mjs` checks two UI-completed days plus a partial third, exact grid/backup/photos through earlier and later reloads, and unchanged active Hard/Soft rollover metrics. Two focused checkpoints, 11 UI checks and 20 smoke checks pass, plus build/typecheck/lint (four existing warnings). See DEVELOPMENT.md for exact dates, commands and limits. The old grid-only ARCHIVE_BASELINE mode is replaced by SUMMARY_BASELINE for pre-fix diagnosis. No archive date/schema or saved-data change; physical-device, screen-reader and other-browser gates remain open.

## Timezone-return timer — 2026-11-29

Production Chromium reproduction confirmed that visible return refreshed Today but left the old timezone's midnight timer armed. The timer now clears/re-arms on visible return, while retaining callback re-arming and effect cleanup. `node scripts/timezone-rollover.mjs` verifies actual Los Angeles→New York offsets with a simulated visibility cycle/clock, automatic local date rollover before any click, one scheduled successor despite repeated returns, and a real diet check saved/exported/reloaded only under the new date. Two focused cases, nine daily-intent cases, two archived-history/active-rollover checkpoints and 20 smoke checks pass, with build/typecheck/lint (four existing warnings). This is not physical sleep/travel or background-throttling validation. See DEVELOPMENT.md for exact baseline, commands and omissions; other browser/device release gates remain open.

### Final-day correction after westward travel (browser check pending)

Reuse the synthetic Settings backup pattern in `scripts/strict-attempt.mjs`
and clock/timezone/visibility controls in `scripts/timezone-rollover.mjs`.
Create a 75 Hard attempt starting 2027-01-01 with all 75 days complete and no
win counted yet. At 2027-03-17 05:30 UTC, use America/Chicago (March 17, 00:30)
to count the win. At the same instant switch to America/Denver (March 16,
23:30), return to the app, and clear Diet on reopened Day 75. Return to
Chicago. Compare the result card, `finishCounted`, and the Settings backup's
`challengesFinished` before and after reload. Verify the correction persists.
Use independent controls for a no-edit timezone bounce and restoring the
Diet check before Day 75 closes again; each should preserve one count and
never award a duplicate.

Source tracing suggests the corrected card can show 74/75 while the saved
count remains one. The browser and durable write path are unverified.
If reproduced, clarify whether the counter records lifetime awards or
currently valid completed rounds before changing it. Do not silently change
the local-date rule, rewrite existing backups, or affect archived rounds.

## Goal creation-date eligibility — 2026-11-29

Goals now appear/count on Today only on or after their stored creation date; the durable toggle independently rejects earlier-date mutation. No existing marks/counters/schema are rewritten. Production NY→LA reproduction confirmed pre-creation counting/marking; fixed UI checks verify exact preservation, automatic midnight eligibility and ordinary check/reload. Direct guard coverage includes existing old marks and calls with/without displayedDate. Passed: one westward goal scenario, 28 reliability checks, nine daily-intent cases, two archive/active checkpoints and two timezone controls, plus build/typecheck/lint (four inherited warnings). See DEVELOPMENT.md for commands and simulated-environment limits; other release gates remain open.

## Deleted goal keyboard focus — 2026-11-30

Successful Edit goal deletion now returns focus to the stable My goals Add button, rather than the departing opener. Cancel/save still restore Edit; failed durable deletion keeps its dialog/focus and data. Four production keyboard scenarios cover last/remaining goals and default/reduced motion before and after exit animations, including exact surviving state across reload. Passed: four focused cases, 11 UI checks, 19 smoke checks, build/typecheck/lint (four inherited warnings). One weekly-rest smoke case skipped because the run was on Monday. Run `node scripts/goal-delete-focus.mjs`; see DEVELOPMENT.md for full evidence and simulated-failure limits. Physical-device/screen-reader/other-browser gates remain open.

## Pending photo chooser across midnight — 2026-11-30

Confirmed a production wrong-day write when Add was activated on day 1 but its pending filechooser was fulfilled after Today and the badge rendered day 2. TaskRow now retains the activation date and passes it to the existing photo intent guard, rejecting stale selections with retry guidance. One focused chooser scenario, 10 photo-queue/canvas cases, nine daily-intent cases and 11 UI checks pass, plus build/typecheck/lint (five existing warnings). Verified label/keyboard activation, same-day selection, empty-selection/reopen proxy, exact prior/new photo bytes and reload/export. Run `node scripts/photo-chooser.mjs`; see DEVELOPMENT.md for event order and limits. Chromium interception is not physical iPhone Camera/Files evidence; that acceptance gate remains open.

## Backup selection identity — 2026-11-30

Settings now invalidates prior imports on a newer file selection or leaving the route, including quick leave/return. The identity guard extends beyond FileReader through queued validation and before confirmation/restore, covering legacy imports that need no prompt. Six production race/cancel/atomic-boundary cases pass with exact prompt/write/toast counts and export/reload bytes. Also passed: eight incoming-photo/recovery cases, 28 reliability checks, nine daily-intent cases, 11 UI checks, build/typecheck/lint (five existing warnings).

An already-invoked durable restore finishes atomically; invalidation after that boundary suppresses obsolete completion navigation/toasts rather than rolling back accepted data. See DEVELOPMENT.md and `node scripts/import-selection.mjs` for precise reproduction and limits. Physical-device and other-browser gates remain open; no deployment or merge.

## Archived photo-strip keyboard baseline — 2026-12-01

Unchanged production Chromium 154.0.8037.57 passes two narrow controls: six dated photos overflow only inside the strip (530px content / 254px viewport, page 320px), Tab from Back reaches the strip with visible outline, arrows reveal the last photo/caption and Tab leaves; two fitting photos add no strip stop. Synthetic touch swiping, ordering/captions, exact image/export bytes and reload also pass. `node scripts/photo-strip.mjs` reproduces this and generates ignored synthetic device fixtures; build/typecheck pass. WebKit binaries and Safari were unavailable, and an attempted automatic-focus-disable switch did not disable that behavior. No runtime modification was justified. The physical Safari keyboard/touch step above remains pending; do not treat this Chromium result as Safari or screen-reader acceptance.
