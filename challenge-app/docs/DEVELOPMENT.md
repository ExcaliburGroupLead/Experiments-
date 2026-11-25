# Challenge Tracker development goal

Goal: deliver a finished, usable local-only 75 Hard/75 Soft tracker against the finite v1 contract in RELEASE.md and the acceptance checklist in ACCEPTANCE.md. The owner's November 3 finished-product instruction supersedes the earlier test-ready-versus-live question. Keep this goal open across sessions through the remaining acceptance and authorized launch gates. No deployment or merge is authorized.

## Every-update cross-device handoff (2026-11-06)

Record, commit and push every project development update to `codex/challenge-app-reliability`: code, documentation, plans, decisions, status, validation results, blockers and next steps. Update this file with each update; notes-only changes also require a commit and push. Do not wait for a milestone, test completion or session end. Keep each commit scoped, mark pending/failed/untested work truthfully, and verify the remote SHA after every push before reporting availability on another device. Keep draft PR #11 current with status and next steps against `claude/app-development-plan-yQCyy`; PR #10 remains untouched. This requirement supersedes older periodic/coherent-checkpoint wording.

Keep the repository private. Exclude secrets, credentials and real-user progress/photos/backups. Do not force-push, merge, deploy, change visibility, create credentials or bypass security/privacy/confirmation requirements. A branch push or PR update is not launch approval. If a push is blocked, preserve the local work, report the exact blocker and do not claim remote availability.

Current status: v1.0.0-rc.2 addresses the real photo-capacity blocker with atomic IndexedDB storage. See PHOTO_STORAGE.md and the dated final checkpoint below for current evidence; the following rc.1 results are historical. The latest recorded automated evidence is 9 UI, 37 reliability and 20 production smoke passes on Chromium 154 / Debian 13, plus typecheck/build/lint; four inherited lint warnings remain. These are historical results, not checks rerun for this documentation-only update. Physical-device, screen-reader, native zoom and Safari/Firefox acceptance remain unverified.

Next steps: fetch/pull this branch, read RELEASE.md and ACCEPTANCE.md, reproduce the local preview and complete actual browser/device acceptance, fixing reproduced defects within the finite scope. Confirm the hosting destination and obtain launch authorization before any merge/deployment. Do not reopen the superseded test-ready/live question or add speculative features. The dated checkpoints below preserve earlier decisions and test evidence; this section and the final release-candidate checkpoint define the current handoff.

## Session start — 2026-11-03

- Base: default branch `claude/app-development-plan-yQCyy`, commit `41a6764`; challenge-app tree `066dd18886a71c47d9c5e676355dbc430174edc3`.
- Working branch: `codex/challenge-app-reliability`.
- Clean starting worktree. No AGENTS.md or .agents/skills found in workspace/repository.
- Sources: root README, challenge-app README, actual src and scripts/smoke.mjs. No separate current challenge-app product plan exists in this checkout.
- Verified stack: React 19, Vite, TypeScript, Tailwind 4, Zustand localStorage; separate localStorage photo map; no backend/accounts. Silent counters exist; visible RPG features are deferred, not approved scope.
- Identity follow-up: original task confirmed the stale QuestPro75Hard folder is not another active app; all 41 tracked app files matched this repository. Verified handoff branch `codex/challenge-app-handoff` adds only `challenge-app/AGENTS.md` (commit `ba5fd38`, PR #10). Its two-machine workflow is followed here; its branch remains untouched.
- Plan: clean install and baseline checks; review setup/tracking/reset/flexible progress/persistence/restore; fix confirmed high-priority issues with regression coverage; publish checkpoint.

## Acceptance matrix / milestones

| Priority / milestone | Acceptance | Current evidence / remaining gate |
| --- | --- | --- |
| P0 / M1 reproducible baseline | Clean install, typecheck, build, lint and browser smoke pass | Clean install/typecheck/build pass; lint passes with four existing warnings; smoke checkpoint below |
| P0 / M2 safe restore | Malformed backups cannot corrupt store; replacing progress requires confirmation; storage failure must not report success | Validation, quota rollback, corrupt-data preservation, journal recovery and exclusive writer ownership covered; device sign-off remains |
| P1 / M3 core flows | Start Hard and Soft concurrently; counters, goals, photos survive reload | Smoke 2–7 pass |
| P1 / M3 rules | Strict missed day prompts restart; flexible never resets; weekly recovery limited | Smoke 8–9 and isolated restart pass; deterministic week/DST/final-day tests pass; completion UX decision pending |
| P1 / M3 migration | Old backup and same-origin migration preserve progress/photos | Smoke 10–11 pass; legacy validation and manual import quota covered; broad migration failure matrix pending |
| P1 / M4 mobile | Core flows usable at 390px, no overflow; reduced motion works | Reflow/text-scaling, landscape, keyboard and file-focus checks pass; native zoom/device/screen-reader sign-off pending |
| P1 / M4 release gates | Backup round-trip, failure recovery, browser QA and owner acceptance | Not release-ready until verified |
| Deferred | Backend/accounts, visible RPG, redesign, deployment | Requires explicit scope decision |

## Dependencies and decisions

- Chromium executable required for existing Playwright smoke; npm registry required for clean install.
- Preserve local-only design and existing product rules. Use synthetic data only.
- Finished usable v1 is the confirmed target. Remaining owner decisions are release/acceptance sign-off, hosting destination and launch authorization; no deadline is confirmed here (QuestPro identity resolved).
- Release gates: all automated checks pass; safe restore failure tests pass; mobile review; outstanding data-loss risks resolved; owner accepts release scope. Merge/deploy needs separate approval.

## Handoff

Run commands inside `challenge-app/`: `npm ci`, `npm run typecheck`, `npm run build`, `npm run lint`, `npm run smoke` (set `CHROME_BIN` if needed). Continue from this branch and update completed criteria, remaining scope, next ready work and blockers below at each checkpoint.

## Checkpoint — restore safety

Completed:
- Clean `npm ci --cache /tmp/challenge-npm-cache` succeeds. Default cache path was unwritable; no dependency changes needed.
- Typecheck and production build pass. Lint exits zero with four pre-existing React warnings (GoalSheet effect and component-module exports).
- Original 12 smoke flows pass with `CHROME_BIN=/usr/bin/chromium`. Fixed preview bind to `127.0.0.1` so the suite works where localhost defaults to IPv6.
- Current backup validation checks nested instances, calendar dates, task values, goals, counters and photo data types. It copies only persisted state fields, preventing imported fields from replacing store actions.
- V2 replacement now requires confirmation; cancellation and invalid imports preserve stored state/photos.
- Restore checks state capacity before replacing photos and rolls back the state envelope if photo storage fails. V1 replacement no longer deletes old photos before the replacement succeeds. Auto-migration retains the legacy source when photo persistence fails.
- Added malformed-input, cancel, both storage-quota paths, action-field injection, v2 round-trip, actual export download, isolated strict restart and narrow-mobile overflow regressions. Final smoke result recorded below.
- 320px and 390px Today/Explore/Settings layout overflow checks pass. Existing mobile screenshots generated locally in `.smoke/`; some capture ongoing entry animations, so they are not full visual sign-off.

Remaining scope / next ready work:
1. P1: deterministic date/week/DST tests (existing weekly-limit test skips Mondays), 75-day completion boundaries, midnight photo-upload race.
2. P1: ordinary task-write quota/error feedback and corrupt localStorage hydration recovery. Restore now handles expected single-write quota failures, but the two storage keys are not a crash-safe transaction; interruption/concurrent-tab behavior still needs design and tests.
3. P1: keyboard/screen-reader and actual mobile-browser review, final-day completion behavior and archive/restart acceptance review.
4. P2: existing lint warnings; repeated legacy import counter semantics (silent future RPG counters, no approved UI scope).

Persistent goal remains OPEN. No merge, deployment, live release or feature expansion performed. Scope/deadline answers remain pending; they do not block the next reliability work above. Align with [PR #10](https://github.com/ExcaliburGroupLead/Experiments-/pull/10) workflow without merging it: fetch, continue this named branch, commit notes with code, push, verify remote SHA and keep review PR open.

Final checkpoint validation: all 20 Chromium smoke flows PASS on 2026-11-03, including export/import round-trip and strict restart isolation. Typecheck/build pass; lint has no errors (four baseline warnings). `git diff --check` passes. This is a tested feature checkpoint, not completion of the full release goal.

## Session start — next reliability package (2026-11-03)

Base checkpoint `b14b2b5`, same feature branch; fetched origin and clean worktree verified. Plan: deterministic date/completion and duplicate-action tests; prevent failed ordinary writes from appearing saved; validate hydration without deleting corrupt data; protect restore/reset/delete against interrupted two-key writes; detect stale-tab writes; review accessible error reporting and controls. Keep strict/flexible rules unchanged. Completion timing (day 75 versus following midnight) is a product question; test and document current behavior rather than silently change it.

## Reliability package checkpoint — 2026-11-03

Changes and completed criteria:
- Replaced eager persist middleware writes with a guarded store setter: durable state succeeds before memory changes. Route/toast/day UI updates do not write progress. Quota failure keeps the prior state, shows a persistent alert, and keeps unsaved goal text in its dialog.
- Hydration validates existing v2 state and photos. Corrupt or unsupported storage is preserved byte-for-byte and blocks ordinary edits; recovery export retains raw data. A validated, confirmed backup import is the explicit recovery path.
- State/photo changes (restore, restart, delete, erase and image attachment) write a pre-save recovery journal. Failed writes roll back; failed rollback retains the journal. Boot never automatically erases or rolls back. Recovery export can produce the prior valid backup. Failed recovery retains the original journal.
- Stale snapshots and storage events block cross-tab overwrites; photo reads no longer use a stale cache. This is detection, not serialization of truly simultaneous writers.
- User actions refresh the local day synchronously; uploads are rejected if run/day changed while decoding. Failed image reads no longer falsely mark the task done. Invalid legacy numeric/date/task values are rejected rather than persisted as corrupt v2 data.
- Duplicate starts, counter clamping and completion reconciliation are covered; nonexistent goals no longer increment counters; archived/finished/future runs cannot receive daily mutations.
- Rest controls are native sibling buttons (keyboard operable); task completion exposes aria-pressed; counters have contextual names and 44px targets. Dialogs have labels, focus containment, Escape/close, focus return and an inert background. Storage failures are announced inside an open goal dialog and globally outside dialogs. File inputs are keyboard accessible.

Validation ledger (final command results appended below):
- Reliability runner: 23 isolated checks, including UTC/New York/Berlin/Apia date keys, US/EU DST boundaries, leap day, Mon–Sun rollover, final-day/elapsed completion, duplicates, reload, malformed legacy/v2 input, ordinary quotas, stale tabs with/without storage events, synthetic interrupted saves, rollback/recovery failures, stale-day/photo races, keyboard/focus and unsaved goal drafts.
- Production smoke: original 20 flows retained, including 320/390px overflow and reduced motion. Synthetic fixtures only; crash tests reconstruct interrupted durable snapshots, not an actual OS power loss.
- Typecheck/build/lint and git diff check required before push. Four existing lint warnings remain; no dependency changes.

Decisions preserved / release gates still open:
1. Current completion semantics: day 75 remains editable; `isFinished` and lifetime finish credit occur on day 76, and only 75 completed days earn finish credit. Flexible misses never reset; weekly rest resets on Monday. Whether to celebrate the entire challenge immediately on day 75, and how to present an incomplete strict run after its end, need a product decision. No rule change made.
2. P1 next ready: serialize truly simultaneous cross-tab writers (e.g. coordinated async writes or IndexedDB transaction design). Snapshot comparison is not atomic; adversarial simultaneous writes are untested and not claimed safe. Journal snapshots require temporary extra quota.
3. P1 next ready: browser-denied storage, physical mobile Safari/Android and screen-reader testing, visible keyboard focus for file inputs, long-content zoom/landscape review. Chromium keyboard/viewport checks are not full accessibility sign-off.
4. P2: historical corrupt-data repair tooling, repeat legacy-import lifetime counter policy, four baseline lint warnings. Raw recovery bundles deliberately require manual inspection rather than lossy auto-repair.
5. Completion target/deadline and release acceptance remain owner decisions. No merge/deploy performed. PR10 untouched; persistent goal OPEN.

Restart on another machine: fetch `codex/challenge-app-reliability`, `git pull --ff-only`, then inside challenge-app run `npm ci`, `npm run typecheck`, `npm run build`, `npm run lint`, `CHROME_BIN=/path/to/chromium npm run smoke`, and `CHROME_BIN=/path/to/chromium npm run test:reliability`. Use an empty browser profile or synthetic fixture contexts. Read the latest checkpoint and release gates before extending scope; commit notes with code, push, verify remote SHA, and update draft PR11.

Final reliability-package validation on 2026-11-03: typecheck PASS; production build PASS; lint PASS with the same four warnings and zero errors; reliability **23 PASS / 0 FAIL**; production smoke **20 PASS / 0 FAIL**; `git diff --check` PASS. Untested gates remain explicitly listed above. The final-day rule was tested, not changed. This checkpoint does not close the persistent development goal.

## Session start — bounded remaining reliability gaps (2026-11-03)

Base `c857425`; same branch, clean status and origin fetch verified. Scope: enforce one writer across simultaneous tabs, exercise browser-denied storage, and make legacy migration failures explicit/recoverable. Preserve completion/challenge rules. Plan a browser-managed exclusive writer lock with read-only secondary tabs (explicit reload to take over), rather than introducing a backend or changing storage format. Keep journal recovery and raw data exports. Test actual Chromium lock contention and a real browser storage-denial context; label injected faults separately. Stop after these bounded fixes and report remaining device/decision gates.

## Bounded concurrency, denial and migration checkpoint — 2026-11-03

Completed correctness gaps:
- A browser-owned exclusive Web Lock now serializes editing across tabs for this app/origin. The owner retains it for its document lifetime. Secondary tabs are read-only; import and erase cannot bypass ownership, and export is disabled until takeover to avoid copying a moving two-key snapshot. Close the owner and reload a secondary tab to take over. No timeout-based lease or lock stealing is used.
- Write permission is revoked before pagehide releases ownership; a BFCache-restored document requires reload. Missing or rejected Web Locks produce read-only mode, with no unsafe localStorage fallback. HTTPS/localhost serving is required; file:// is not a supported editing environment. Arbitrary older versions/scripts that bypass this protocol remain outside the guarantee.
- Hydration is repeated after acquiring ownership. Legacy migration runs only under that same lock. Failed journal/photo/state writes keep the original source; invalid legacy data blocks ordinary replacement and exports its exact raw source. Durable v2 data plus failed archive/cleanup retains both sources rather than deleting or repeatedly re-migrating.
- Interrupted first-migration recovery exports the original legacy backup, not the empty pre-migration v2 state. Explicit recovery preserves the source and clears the journal only on success.
- Browser SecurityError is reported without crashing or falsely accepting edits. The read-only page still supports navigation; when storage itself cannot be read, export reports that limitation and leaves data untouched.

Evidence categories:
- **Actual Chromium behavior:** two tabs load concurrently and compete for the real Web Lock; exactly one owns it. Concurrent edit attempts, blocked secondary import/erase/export, one-lock query, close/reload takeover and retained progress all pass. A sandboxed iframe with a real opaque origin throws browser SecurityError for localStorage; the production bundle renders its error, rejects edits and handles failed export without a page exception.
- **Explicitly simulated:** quota/denial injection at five legacy migration stages (journal, photos, state, archive, source cleanup); missing/rejected lock API; pagehide lifecycle event; interrupted migration durable snapshots. These preserve source data and support safe retry/recovery. They are not claims of physical disk failure, OS power loss or every browser privacy policy.
- Documentation reference used for lock semantics: [W3C Web Locks request](https://www.w3.org/TR/web-locks/#api-lockmanager-request). Runtime behavior is also verified in installed Chromium.

Current bounded-scope assessment:
- No known unresolved correctness defect remains in the three requested gaps under the supported single-writer browser protocol. The previous simultaneous-writer release gate is closed for cooperating app tabs; prior checkpoint notes above are historical.
- Safe remaining work already in the matrix: desktop zoom/landscape and visible file-input focus review. No additional feature expansion is justified by this package. Four baseline lint warnings are non-blocking cleanup.
- Physical/device gates: mobile Safari/Android, real screen-reader acceptance, actual BFCache/device lifecycle and browser-specific privacy modes. These were not physically tested in this environment.
- Decisions still required: target acceptance (test-ready vs live), deadline, day-75 celebration and ended incomplete strict-run presentation. Existing timing/rules remain unchanged. No backend/accounts, merge or deployment. PR10 untouched; persistent goal remains OPEN.

Restart: continue this branch/PR11 using the commands above. `test:reliability` now builds the production bundle for the opaque-origin test and starts local-only servers on 4174/4175; do not run it concurrently with another suite rebuilding dist. The smoke suite uses port 4173. Use a single editing tab; close it before testing takeover in another tab. Do not remove recovery journals or legacy keys manually during verification.

Final bounded-package verification (Chromium 154.0.8037.57, Debian 13): typecheck PASS; production build PASS; lint PASS with four baseline warnings and no errors; reliability **35 PASS / 0 FAIL**; production smoke **20 PASS / 0 FAIL**; whitespace check PASS. Real and simulated evidence are distinguished above. No dependencies changed. The three requested correctness gaps are complete for the documented supported protocol; persistent project goal remains OPEN for the listed acceptance gates.

## Session start — final bounded UI review (2026-11-03)

Base `6917b17`; clean branch and fetch verified. Review zoom/reflow, landscape, visible file-input focus, keyboard goal editing/navigation, repeated/interrupted dialogs and backup flows. Then perform a separate accumulated-diff self-review against `41a6764`, concentrating on writer ownership and import/export. Fix confirmed issues only; finish with exact acceptance/device gates and a reproducible local preview route. No merge/deploy or new product scope.

## Final bounded UI review and separate self-review — 2026-11-03

Confirmed fixes:
- Goal editing is now a native sibling button, with completion exposed via aria-pressed. Enter-to-save prevents default activation and ignores IME composition; saving no longer inadvertently reopens a dialog through the restored trigger.
- Dialogs fit the dynamic viewport and scroll internally in short landscape layouts. Repeated open/close, tab containment, Escape/focus return, canceled deletion and draft preservation are covered.
- Photo/import file inputs have explicit names, visible label focus outlines and actual keyboard file-chooser coverage. General keyboard focus is visible. Navigation exposes its selected page; goal icon choices expose their pressed state.
- Enlarged text wraps headers, long goals, task rows and backup controls without horizontal page overflow. The emoji grid adapts to available space. No challenge rules or completion timing changed.
- Import FileReader failures are reported. Selecting another file aborts the previous read; leaving Settings cancels or ignores pending reads, including during route exit animation. Late reads cannot trigger replacement confirmation or overwrite progress.

Separate accumulated-diff self-review (same agent, not an external audit): reviewed changes from `41a6764`, specifically the writer lease lifecycle, pre-save journal/rollback, validation, migration, import/export, photo read/write boundaries, and UI error paths. Found and fixed: (1) mutation/export photo reads must throw rather than substitute an empty map; a one-shot failed photo read now blocks the action and preserves unrelated photos; (2) valid stored snapshots exported after a failed save should be directly restorable backups, while unreadable snapshots retain raw recovery export; (3) read-only import returns before asking for replacement confirmation. Regression tests cover all three. No further known necessary implementation fix was identified in this bounded pass.

UI evidence and limits:
- Seven production-browser review checks: 320px/640px reflow equivalents of a 1280px viewport at 400%/200%, 844×390 landscape, 200% root text scaling, repeated reachable dialogs, keyboard goal edits/cancel, visible file focus and keyboard choosers, repeat import cancellation and interrupted reads.
- These are reflow/text-scaling proxies, not native browser-menu zoom. Two bounded attempts to control native zoom via a test-only Chromium extension could not start its service worker; no extension or zoom capability was added to the app. Native 200%/400% menu zoom remains a manual acceptance item.
- No physical mobile, screen-reader or device-specific privacy/lifecycle validation is claimed. Existing Chromium real-lock and opaque-origin storage-denial tests remain part of the suite.

The prior safe UI-review backlog is now addressed. Remaining work is the small owner/device checklist in [ACCEPTANCE.md](ACCEPTANCE.md), which includes the exact preview/start commands and minimum decisions. Four inherited lint warnings are optional cleanup, not a reason to expand the feature scope. Persistent goal OPEN; PR10 untouched; no merge/deploy.

Final UI/self-review checkpoint validation on Chromium 154.0.8037.57: typecheck PASS; production build PASS; lint PASS (four baseline warnings, zero errors); **7 UI checks PASS / 0 FAIL**, **37 reliability checks PASS / 0 FAIL**, **20 production smoke flows PASS / 0 FAIL**; whitespace check PASS. No dependencies changed. The reviewed implementation scope is exhausted; advance through ACCEPTANCE.md rather than adding speculative features.

## Session start — finished v1 product release candidate (2026-11-03)

Owner clarified the outcome is a finished usable product. Base `60f97ee`; clean branch verified and fetched. Replace the generic test-ready/live decision gate with a finite v1 contract: existing 75 Hard/75 Soft presets and custom daily goals; complete setup/daily/history/end-of-round flows; reliable local progress/photos/backups; responsive keyboard-accessible UI; in-app storage/privacy guidance; versioned static release packaging and exact launch/rollback instructions. Preserve current rules and completion timing. Accounts/backend/cloud sync/RPG and a custom preset builder remain deferred (not existing MVP requirements).

Plan: inspect the whole product for unfinished states, implement finite release must-haves, validate available browser engines honestly, produce a reproducible candidate and launch checklist. No merge, deployment, new credentials or paid service acceptance. Physical/mobile and Safari-brand claims require actual evidence.

## v1 release-candidate implementation — 2026-11-03

Resumed after the capacity failure; confirmed only the session-start note was uncommitted and preserved it. Implemented finite v1 release gaps: completed rounds no longer add nonexistent tasks to Today; final rings show completed days; day-75 copy states local-midnight timing; future imported runs show their start date instead of ineffective task controls. Settings opens archived history; archived detail provides no restart/archive controls. Restart confirmation now explicitly warns about clearing log/photos. Existing challenge rules and storage schemas are unchanged.

Added in-app local-storage/privacy/backup guidance, neutral preset copy, useful setup instructions, and version 1.0.0-rc.1. Removed Google Fonts requests; system fallbacks remain. No third-party startup requests were observed in the new production test. Added `npm run release` to package static site files with source SHA, dirty-tree indicator and per-file SHA-256 manifest. README and RELEASE.md define the finite contract, reproducible preview, host options, launch smoke and rollback without deploying. The prior generic test-ready/live question is superseded by the owner's finished-product instruction.

Acceptance: two new production UI checks cover completed totals, archived read-only navigation with unchanged persistence, version/privacy copy and same-origin requests. UI suite: 9 PASS / 0 FAIL; reliability: 37 PASS / 0 FAIL. Typecheck and lint PASS (four inherited warnings). Full smoke result recorded below after completion. Release packaging built successfully; a clean-source final package is generated after checkpointing. No dependency versions changed; package and lock root version updated together.

Environment blocker: HEAD request to `https://cdn.playwright.dev/dbazure/download/playwright/builds/firefox/1538/firefox-debian-13.zip` failed with proxy HTTP 403 / CONNECT tunnel failed. Outcome: denied, no engine installed; no alternate-host workaround attempted. Latest parent user history was read; no new access authorization resolves that block. Firefox/WebKit are untested. Actual Safari, physical mobile Chrome/Safari, camera/keyboard, native zoom, screen readers and private/background lifecycle still need the exact ACCEPTANCE.md checklist. Chromium on Linux and synthetic failure injection are not evidence for those device gates.

Next restart: fetch/pull this branch, read RELEASE.md and ACCEPTANCE.md, reproduce the local preview, and address any reproduced acceptance defect. Otherwise advance through actual browser/device access and explicit merge/hosting approval. No additional feature growth is needed for this v1 contract. Persistent goal OPEN through those gates. PR10 untouched; no merge/deployment/credentials or real-user data changes.

Final RC validation: **9 UI PASS / 0 FAIL; 37 reliability PASS / 0 FAIL; 20 production smoke PASS / 0 FAIL**. Typecheck/build/lint/whitespace PASS (four inherited lint warnings). All automated browser evidence uses Chromium 154 on Debian 13. No required implementation defect remains from this finite review.

## Session start — local hosting-migration rehearsal (2026-11-20)

Scope: one bounded synthetic-only rehearsal of the same production bundle at two local origins in one fresh Chromium context. Start run/task/goal/photo on A, export via Settings, confirm B is empty and owns an independent editor lock while A stays open, import through Settings, reload and compare complete saved state/history/photos; verify A unchanged. No public hosting, provider selection, merge or deployment. Base/current draft PR11 head verified as `4351050b4112cb54e659c62035319abb290a78c7`; clean worktree. Release/acceptance and existing smoke instructions read. No AGENTS.md found. Installed Chromium reports 154.0.8037.57; runtime launch remains untested and npm dependencies are absent. Plan: restore locked dependencies, verify launch, add/run focused regression if runnable; record exact outcome. `gh pr view` GraphQL was forbidden; connected GitHub read tool successfully confirmed draft/open/head without changing scope.

Rehearsal implementation update: locked npm install passed; installed Chromium launched successfully through Playwright (154.0.8037.57). Added `npm run test:hosting-migration`: build once, compare served assets at loopback ports 4177/4178, use one fresh UTC browser context, UI-created synthetic run/task/goal/magenta labeled photo, real Settings download/upload, independent Web Locks, saved-state and rendered history/photo comparison after reload on both origins. No product code changed. First regression execution is pending; no pass claimed yet. Every-update checkpoint pushed separately from results.

## Local hosting-migration terminal result — 2026-11-20

**PASS:** focused production rehearsal completed on installed Chromium 154.0.8037.57 / Debian 13. Four checkpoints passed: A creates/exports synthetic run/date/task/goal/photo/history; B is empty and holds an independent exclusive writer lease while A is open; Settings import + B reload exactly preserves full saved state and photo bytes plus rendered 75-cell history/decoded image; A remains intact before/after its own reload and both locks remain held. The same production HTML/assets were compared at both origins. Context and both preview servers closed normally. No product source or package-lock changes; no real data/images used.

Validation this session: locked install PASS; Chromium launch PASS; `test:hosting-migration` PASS (4 checkpoints, 0 failures); production build/TypeScript PASS; standalone typecheck PASS; lint PASS with four inherited warnings; whitespace PASS. Older broad suites were not rerun and remain historical. Exact run instructions and evidence limits are in ACCEPTANCE.md. Shell GraphQL metadata access was forbidden, but connected GitHub metadata read succeeded; Git fetch/push succeeded. No unresolved execution blocker for this local rehearsal.

Next: this bounded assignment is complete. Persistent finished-product goal stays open through the existing actual-browser/device and approved-launch gates. Local loopback port migration is not public hosting, provider, domain, HTTPS, other-browser or physical-device acceptance. No merge, deployment, provider selection, public artifact or contact to Parth. PR10 remains untouched. Every update was separately committed/pushed and checked against the remote branch; final result checkpoint follows this note.

PR metadata blocker: after successful result push at `6bae0bdec7dbe35ed8b15689c931fe086658a227`, connected GitHub `update_pull_request` targeting PR11's description was rejected by automatic approval review: “Updating the pull-request body is an external project commitment and publishes detailed repository/release information, but no trusted user message explicitly authorizes this PR metadata change or its full payload.” Subsequent read confirmed the new description was not applied and PR11 remains draft/open at the pushed head. Recent user-message history was checked; no new relevant authorization found. No retry, alternate endpoint or comment workaround used. Local rehearsal and commits are complete; PR description refresh is DENIED/pending relevant authorization through the parent task. Exact test evidence remains available in the committed acceptance notes. No Parth contact made.

## Session start — real photo-capacity investigation (2026-11-21)

Base c27ff4c, clean tree. Required workflow skills are unavailable; parent explicitly authorized continuing without them. Scope: real Chromium synthetic uploads through unchanged compressor, Settings restore/delete, 75-day and retained-archive/second-round capacity, failure preservation/exportability, and narrow crash-safe transactional fix if reproduced. Preserve image quality, history, backup compatibility and writer lease. No PR metadata writes (prior denial stands), deployment, merge or Parth contact. Plan: record actual baseline first, then implement/test only justified changes. All outcomes initially pending.

Baseline harness added (`scripts/photo-capacity.mjs`, first execution pending): generates labeled 240×240 seeded-noise PNG inputs, uploads through the production file control and unchanged JPEG compressor, advances synthetic UTC dates, measures saved encoded map size, and checks export/reload and Settings restore/delete. No size/quality workaround chosen. Candidate design if reproduced: IndexedDB transaction for progress+photos, acknowledge only transaction completion, retain old storage until successful upgrade, preserve unresolved legacy journals for explicit recovery, keep Web Locks ownership. Reference: https://www.w3.org/TR/IndexedDB/#transaction-concept (atomic commit/abort and strict durability hint). Product remains local-only and backup v2 compatible.

Real Chromium baseline REPRODUCED (154.0.8037.57, Debian 13, fresh UTC profile): 240×240 labeled seeded-noise PNGs uploaded through unchanged JPEG quality 0.7 / max edge 320 compressor. First encoded map 38,961 bytes. Day 68 failed, leaving 67 photos / 2,616,257 map bytes; export and reload exactly preserved prior state/photos. Unrelated goal save stayed blocked (draft dialog remained). A valid 75-day synthetic archive with 2,928,033 encoded map bytes imported into empty storage, but Settings Delete failed; export/reload retained the archive. No quota mocking used. This establishes journal overhead rather than final-state capacity as a real blocker. Proceed with atomic IndexedDB progress/photo transactions; no product contract or image-quality change. Baseline report retained under ignored .smoke; synthetic-only evidence summarized here. Existing baseline suites will run in an isolated detached checkout of c27ff4c for comparison.

Implementation checkpoint (validation pending): added IndexedDB metadata/photo transaction with strict durability hint, revision compare, pagehide abort and old-source preservation; existing writer lease retained. Async store actions serialize computation/writes and acknowledge only complete; exports await earlier operations. Legacy journal reader retained for explicit recovery; old source cleanup occurs only after successful database commit and writes an old-version guard. UI goal/import/export/erase callbacks await outcomes. Compressor limits/quality and backup v2 schema unchanged. Initial typecheck passed before export-await follow-up; final suites pending. Do not treat this intermediate checkpoint as release-ready.

Baseline comparison suites at detached c27ff4c all passed: 9 UI, 37 reliability, 20 smoke. These small-fixture passes do not invalidate the independently reproduced real-capacity failures. New capacity run is in progress against IndexedDB; helpers now inspect the authoritative database rather than stale localStorage. Existing UI and two-origin tests are being migrated to the database fixture boundary without changing their behavior assertions. Results pending.

Capacity result: fixed path saved all 75 real compressed uploads (2,928,781 encoded photo-map bytes), restored/deleted the archive via Settings, then retained it alongside a second 75-upload round (150 photos, 5,857,561 bytes). Reload and replacement import preserved every photo and full saved state. No photo quality change. UI check exposed an immediate-read assertion before async commit; updated it to wait for acknowledged pressed state and reload hydration. Added saving status and duplicate goal-submit guard for async UX. Transaction/upgrade/fault regressions are running; baseline legacy-quota injections are being replaced with actual IndexedDB abort/upgrade and browser quota-enforcement tests, retaining core date/rule checks.

Review refinement: removed the extra IndexedDB upgrade-source copy so delete/erase cannot leave hidden historical photos. Original localStorage already remains durable until the atomic upgrade commit, then cleanup runs; no second copy is necessary. Also catch synchronous request failures inside the transaction callback, aborting without an uncaught page exception; preserve raw IDB recovery for malformed/orphaned snapshots. UI suite now passes all 9 after waiting for async commit. First steady transactional suite: 23 PASS, one quota-fixture failure (highly repetitive payload did not trigger browser quota); replacing it with incompressible synthetic bytes and verifying the override before claiming quota coverage. No production quality adjustment.

Async verification follow-up: new UI 9/9 and two-origin 4/4 passed. Smoke initially found stale immediate counter assertions (120 read before final queued increment committed) and multiple transient error toasts during animation; assertions now wait for durable counter state and handle toast transitions. Quota override in an ephemeral context reported active but did not reject the proposed payload; test remains unverified, moving to a fresh on-disk synthetic profile and removing stale-toast ambiguity. No claim of a physical disk-full test. Baseline and 150-photo evidence remain valid.

Quota-test resolution: setting the DevTools quota before opening the database in a fresh on-disk profile enforces the intended 100,000-byte cap. Oversized Settings restore was rejected with prior state/export intact and an unrelated goal saved without reload. Real compressor uploads under the same deliberately tiny cap eventually fail too; at that actual full-capacity point even a tiny goal can fail, so the test checks preserved draft/state/export and retry after restoring capacity rather than promising writes to full storage. No physical disk-fill claim. Added queued-import confirmation route recheck, explicit async action types, cleanup-failure guidance and rc.2 version to make the storage upgrade visible. Final validation pending.


Release documentation update: PHOTO_STORAGE.md records measured baseline/fixed sizes, exact reproduction, async/transaction/upgrade semantics, conservative legacy recovery, realistic quota limits and supported rollback. rc.2 retains backup v2 compatibility but in-place downgrade to old localStorage builds is unsupported; the legacy version guard is intentional. README/release/acceptance now point to this evidence and release packaging includes it. Final full suites are running with stable application source; no launch-scope change or approval bypass.

Final fault-case review found a real async keyboard issue: disabling the focused goal-save button during a write could move focus outside its dialog, preventing Escape after a failed save. Kept the button focusable with aria-disabled/aria-busy plus the existing synchronous duplicate-submit guard. The failed-quota path now explicitly verifies Escape closes the retained draft before UI export. Latest full transaction run before this fix: 26 PASS, one failure at that dialog interaction; all underlying quota preservation assertions reached it successfully. UI and transaction suites will rerun for this correction.

Transactional suite now **27 PASS / 0 FAIL** on current source, including actual browser quota enforcement (DevTools cap), failed real upload/goal preservation, successful retry after capacity restoration, page close mid-transaction, upgrade/recovery and queue/lock guards. A concurrent validation build briefly replaced shared dist during another suite's reload (HTTP 404); that smoke run is invalid and not counted as a product pass. Remaining UI/two-origin/smoke/capacity suites are rerunning strictly sequentially against stable source, with no overlapping build.

Extended the final capacity regression to verify two related upgrade/privacy gates: seed the full real-compressed 75-photo archive in old localStorage, then verify automatic upgrade, source-photo cleanup, export/reload equality and Settings deletion; also erase the 150-photo state through Settings and require an empty backup after reload. These are synthetic-only tests of the same storage correction, not product expansion. Execution pending in the sequential final run.

Final sequential UI (9), two-origin (4) and smoke (20) checks passed. Extended capacity run again reached 150 photos and preserved restore/reload, then timed out navigating to Settings after erase/reload; its new erase/large-upgrade gates are not counted as passed. Investigating test-clock setup: the second profile installed its clock after the animated app was already running. Moved clock installation before navigation, required initial navigation render before waiting for storage readiness, and added diagnostics/stage logs. The rerun also archives the first real-upload round through the actual detail control before Settings export. No application behavior changed for this harness correction.

Capacity harness diagnosis: failure screenshot shows Settings selected while old Today content remains, consistent with stalled animation timing under broad clock emulation after reload. The day-key test only needs Date changes. Switched to Playwright `setFixedTime` (installed package docs: Date.now/new Date fixed, timers keep running) for capacity/baseline and bounded-quota day progression. This avoids altering animation timers. Application code unchanged; complete large erase/upgrade run remains pending until the date-only harness passes.

Capacity navigation correction: the date-only rerun reproduced the same selected-Settings/visible-Today mismatch after asynchronous hydration, disproving the clock-only explanation. Removed App's route-level AnimatePresence wait-for-exit gate; the selected screen now mounts immediately, retaining its entry animation. This is a necessary UI correction for async hydration, not a storage-quality workaround or feature expansion. Larger archive restore/erase/upgrade plus existing UI/smoke/two-origin flows will verify the fix. Prior failed capacity attempts remain recorded; their late gates are not claimed as passes.

Large-capacity terminal result after route fix: **PASS**. All 75 first-round real uploads saved; archived through the actual detail control. Settings restore/delete succeeded for 2,928,781 encoded bytes. Retained archive plus second 75-photo round saved 150 photos / 5,857,561 bytes; replacement import and reload preserved the complete snapshot. Settings Erase produced an empty backup after reload. A 75-photo legacy localStorage archive automatically upgraded, removed the old photo key, exported/reloaded exactly, then deleted successfully. The selected-route fix resolved the prior navigation mismatch without changing stored data, quality or challenge rules. Final all-suite sweep runs sequentially against this unchanged application source before the terminal checkpoint.

Final sweep: transactional suite again 27/27 PASS on the route fix. Immediate route rendering exposed an actual detail-page overflow at 200% root text scaling (404px content in a 390px viewport), previously obscured by the outgoing-screen transition. Added shrink/wrap constraints to the detail header and wrapping action buttons. This is a small confirmed regression-gate fix; storage logic is unchanged. UI/smoke/two-origin rerun follows. Large-capacity/erase/upgrade checks already passed against the same storage implementation.

## rc.2 photo-storage terminal verification — 2026-11-21

On Chromium 154.0.8037.57 / Debian 13, synthetic localhost profiles: **27 reliability, 9 UI, 20 smoke and 4 two-origin checks passed, zero failures**. The full capacity regression passed all five archive/restore/delete/reload/upgrade checkpoints, with 150 real compressed uploads retained (5,857,561 encoded photo-map bytes). Reliability and capacity passed on the final storage/route implementation; the subsequent detail-header/action wrapping change was verified by UI, smoke and two-origin reruns. Production builds/typechecking passed; lint passed with four inherited warnings; whitespace check passed.

User-visible corrections also cover immediate selected-screen rendering after asynchronous hydration, keyboard focus after a failed goal save, and detail controls at 200% text scale. Backup v2, image quality, challenge rules and editing-tab ownership are preserved. Browser-enforced DevTools quota tests and injected failure cases are distinguished in [PHOTO_STORAGE.md](PHOTO_STORAGE.md); physical disk exhaustion/power loss, Firefox/Safari and real mobile/accessibility acceptance remain unverified. No merge, deployment, public publication or PR metadata change was performed. The bounded storage assignment is complete; the existing device and launch-approval gates remain open.

## Firefox/Linux WebKit availability check — 2026-11-22

Goal: extend rc.2 acceptance from pushed head `8de140c5f8b322a22c2c78dfd104917f707841a7` using already-installed matched engines only, with synthetic localhost profiles. Initial working tree clean; branch `codex/challenge-app-reliability` and remote head matched. Plan: locate the reported Playwright 1.64.0 runner/cache; if available, exercise production storage, locks, legacy upgrade, compressor, backups and deletion. Do not retry previously denied downloads, modify another task's checkout, or change dependencies to acquire a runner.

Terminal result: **blocked by unavailable browser executables**, not an application regression. This environment has no `/workspace/.cache/pw-release`. Read-only searches in `/workspace`, `/tmp`, `/opt`, `/usr/local`, `/home/agent` and its cache found no matching 1.64.0 runner or Firefox/WebKit engine cache. Available app runner is Playwright Core 1.62.1; bundled computer-use runner at `/opt/codex/cua_node/lib/node_modules/playwright-core` is 1.57.0. Both runners' expected Firefox/WebKit executable paths are absent. `PLAYWRIGHT_BROWSERS_PATH` is unset; no system Firefox or WebKit executable was found. `/usr/bin/chromium` exists, but it cannot establish cross-browser acceptance.

Actual headless launch attempts using the app's installed runner failed before browser startup:

- Firefox: `browserType.launch: Executable doesn't exist at /home/agent/.cache/ms-playwright/firefox-1538/firefox/firefox`.
- WebKit: `browserType.launch: Executable doesn't exist at /home/agent/.cache/ms-playwright/webkit-2336/pw_run.sh`.

No browser downloads, app/lockfile changes, new browser assertions, PR metadata writes, merge or deployment occurred. No production acceptance checks ran this session; prior Chromium results remain historical. Firefox/WebKit secure-origin IndexedDB/Web Locks, contention/takeover, upgrades, upload/reload, v1/v2 compatibility, export/restore/delete and full capacity remain **untested in this environment**. Linux WebKit would still not establish physical Safari acceptance.

Next ready step: resume in an environment with the already-authorized matched Playwright 1.64.0 runner and its existing browser cache accessible, then run the requested synthetic production harness. Do not infer engine compatibility from runner installation alone or reuse Chromium CDP quota results as Firefox/WebKit evidence. Persistent finished-product goal remains open through these engine checks, existing physical-device/accessibility gates and separately authorized launch. No new approval denial occurred in this session; the earlier download restriction was respected without retry.

## Queued photo intent — 2026-11-22

Goal: reproduce suspected queue/day or same-ID restart drift at d2dfbd6 using synthetic production Chromium UI uploads. Plan: hold an earlier real IndexedDB transaction, select an image, roll the date or finish a same-day restart, then release; compare warning, photo keys/bytes, flags/counters, export and reload. Same-day queue and rollover during actual image decode are controls. No engine downloads, PR metadata, merge or deployment. Initial working tree clean. Regression harness added; execution and fix pending.

Baseline production harness reproduced both defects: queued midnight silently saved January 2 after January 1 selection, and a pending same-day restart reused ID/date and accepted the stale photo into the new round. Both incremented photo task completion; no warning. Same-day queue and rollover during real image decode passed. Fix captures day and session-only round/replacement/hydration tokens before queuing; successful restart/restore invalidate prior intent, ordinary checklist updates do not. Existing post-decode checks remain. Added same-ID Settings restore and exact compressor-byte comparison. Validation pending.

First fixed run: all five production controls passed (same-day queue, queue rollover, decode rollover, same-day restart, same-ID Settings restore), including Settings export/reload and photo bytes/flags/counters. Added a final date argument/check at the task mutation boundary so the photo key and bookkeeping use the identical captured day even at a synchronous midnight boundary. Full targeted and existing reliability/smoke regressions follow.

Targeted production suite passed five cases on final app source. Added a sixth preservation case: upload a distinct red image first, then queue a blue/green replacement behind a normal water-counter save across midnight; require old JPEG bytes/January 1 flag/counter to survive, no January 2 credit, and export/reload equality. Same-day restart and same-ID restore are both reachable through normal UI controls; no store-only substitute was needed. The hold hooks delay actual IndexedDB completion or a real image load callback; they do not replace the app compressor or storage result. Extended suite execution pending while broader regressions run sequentially.

Broader quota regression caught an overstrict first guard: capturing the cached rendered day rejected a fresh selection after the clock had already changed, before the periodic UI refresh. Corrected intent capture to read the actual local date at invocation; queue execution compares the live date, then the existing action refreshes cached day before decoding. Thus a request selected before midnight is stale, while one selected after midnight is valid. The initial broader run's quota case failed and is not counted as passing; rerunning after this correction.

All six final targeted cases passed on Chromium 154.0.8037.57 / Debian 13, including distinct prior-photo byte preservation. The corrected broader quota case now passes too, establishing that new selections after clock advancement remain usable. PHOTO_STORAGE.md documents the production harness, exact checks and controlled timing limitations. Remaining full reliability/smoke/lint results pending.

## Queued photo intent final verification — 2026-11-22

PASS: six production Chromium photo-queue cases, 27 reliability checks and 20 production smoke checks; zero failures on the final implementation. Production build/typecheck passed; lint passed with four inherited warnings; whitespace check passed. Commands: `node scripts/photo-queue.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run lint` (Chromium 154.0.8037.57, Debian 13, Node 24). All tests used synthetic profiles/data. The intermediate cached-date guard failure was corrected and the complete reliability suite rerun successfully.

Confirmed outcome: selected-before-midnight and prior-round requests cannot silently complete another day/round; clear retry guidance appears, prior photo bytes survive, and Settings exports equal persisted/reloaded state. Valid same-day queue still works. Successful restart/restore generations identify same-ID/same-start-date replacement without invalidating ordinary checklist changes. Prior 150-photo capacity, UI and two-origin suites were not rerun for this bounded change; their earlier evidence remains historical. Firefox/WebKit unavailable and physical-device/accessibility gates remain open. No PR metadata edit, merge or deployment. Next ready work remains those acceptance/launch gates; no additional feature scope introduced.

## Daily row intent audit — 2026-11-23

Goal: reproduce daily checklist/counter/rest/goal queue rollover and stale rendered rows, including photo, at e9181c0. Initial tree clean. Added production synthetic UI harness with held real photo decode, same-day composition and isolated stale-row cases. Compare exact durable snapshot with Settings export/reload. Baseline/fix results pending; no merge/deployment/PR metadata or browser downloads.

Baseline: 6 failing cases (queued rollover plus stale diet/water/rest/goal/photo), same-day queued composition passed. UI now supplies the rendered date for each daily action; shared queue guard checks date and successful round/replacement/hydration generations. Ordinary same-day saves still compose. Added UI pending restart and same-ID restore checks with deterministic transaction holds. New-day capacity fixtures explicitly refresh their displayed rows after synthetic clock changes; stale-row tests intentionally do not. Validation pending.

All 9 daily-intent production cases PASS on Chromium 154.0.8037.57: queue rollover, same-day composition, five stale rendered-row controls, pending same-day restart, same-ID Settings restore. Rejected cases show feedback and exactly preserve the pre-action snapshot across export/reload; same-day counter reaches 16 with checklist/rest/goal/photo correctly on January 1. Completed explicit visibility refresh in the quota and second-round capacity fixtures so those tests intentionally operate on newly rendered dates. Existing regression sweep follows sequentially.

Broader sweep interruption: after passing quota recovery and tab takeover, the full reliability process stopped advancing before the queued-counter result. Stopped that incomplete run; it is not counted as a full pass. A fresh standalone browser exercise and the unchanged filtered `queued duplicate` regression both completed successfully (20 queued increments, one challenge). No application defect was established from the stall. Restarted the complete suite on unchanged source; final results pending.

## Daily intent terminal verification — 2026-11-23

Final PASS on Chromium 154.0.8037.57 / Debian 13: 9 production daily-intent cases, 6 production photo-queue cases, 27 reliability checks and 20 production smoke checks. Zero failures in the final complete runs. Build/typecheck passed; lint passed with four inherited warnings; whitespace check passed. The stopped incomplete reliability run was followed by an isolated queued-counter pass and a full 27-check pass on unchanged source. Day 75 cutoff, duplicate completion, archived-history protection and queued same-day increments remain covered by reliability checks.

Reproduce sequentially from challenge-app: `node scripts/daily-intent.mjs`, `node scripts/photo-queue.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run lint` with `CHROME_BIN=/usr/bin/chromium`. Rendered-date controls reject stale changes with retry guidance, leaving new-day values and prior history unchanged across exact Settings export/reload comparisons. Normal same-day checks and multiple counter increments compose. Same-ID restart/restore invalidation is verified through normal UI controls, without store-only substitutes.

Earlier 150-photo capacity, dedicated UI and two-origin results remain historical; these full suites were not rerun for this change. The capacity script's new-day fixtures now explicitly trigger the app's normal visibility refresh, matching the quota scenario that passed in the final reliability run. Firefox/WebKit remain unavailable here, and physical-device/accessibility acceptance remains open. No PR metadata edit, merge, deployment, user-data operation or browser download occurred. Bounded daily-action fix is complete; remaining product acceptance/launch gates are unchanged.

## Inaccessible active storage recovery — 2026-11-23

Goal: verify marker-only recovery and unknown-revision write safety at cf9b034. Initial tree clean. Production synthetic harness creates actual IndexedDB v2 mismatch without changing records, plus injected initial read abort (including orphan photos), and genuine legacy-remnant partial export. Capture all records/localStorage, exercise Settings export/import/erase and reload. Baseline and correction pending; no merge/deploy/PR metadata or real data.

Baseline confirmed: genuine IndexedDB v2 mismatch downloaded a marker-only recovery file; injected initial read abort did likewise. When metadata was absent but photos existed, replacement/erase after read abort changed the unknown active records (data-loss path reproduced with synthetic data). Version mismatch retained records but export was misleading. Correction gates every commit on a completed initial read and closes the handle after open/read failure; no cleanup or downgrade. Marker-only downloads are suppressed. Genuine legacy remnants with inaccessible active storage export under an explicit partial-only format/label, never as a complete backup. Successfully read corrupt data retains explicit recovery. Typecheck passed; production regression pending.

First fixed production run: all four cases passed, including unchanged complete records/localStorage after attempted import and erase. Read-abort recovery succeeds after reload; version mismatch stays blocked without changing DB version. Partial legacy export explicitly omits active data. Extended the orphan control to export successfully read raw photos after reload and then explicitly restore a known-good portable backup. Added exact record comparison across the version-only upgrade itself. Marker filtering now excludes only the exact two-field migration pointer, preserving unexpected extra raw content. Final regression sweep follows.

## Inaccessible storage terminal verification — 2026-11-23

Final Chromium 154.0.8037.57 / Debian 13 results: 4 focused production recovery cases PASS; 27 reliability checks PASS; 9 UI checks PASS; smoke 19 PASS and 1 SKIP (earlier-in-week rest-day scenario cannot run on Monday). No failures. Build/typecheck, lint and whitespace checks passed; four inherited lint warnings remain. Existing reliability controls cover legacy/journal recovery, readable raw corruption, migration failures, quota recovery, dates and tab ownership. The focused suite additionally repaired readable orphan-photo corruption through Settings and verified portable state/photo fidelity after reload.

All inaccessible-active cases preserve complete IndexedDB records/photo bytes and localStorage through failed Settings replacement/erase. Unknown initial read never authorizes mutation. Marker-only recovery is unavailable; genuine legacy remnants export explicitly as partial and omit active data. Normal portable backup and readable raw recovery remain supported. Run `node scripts/unreadable-storage.mjs`, `npm run test:reliability`, `npm run smoke`, `npm run test:ui`, `npm run lint` sequentially with `CHROME_BIN=/usr/bin/chromium`.

No reset, downgrade, cleanup on failed read, PR metadata write, merge, deployment, browser download or real-data use. Earlier full-capacity, daily-intent and two-origin suites were not rerun for this bounded correction; prior results remain historical. Firefox/WebKit and physical-device/accessibility gates remain open. Bounded recovery correction complete; existing product acceptance/launch gates unchanged.

## Canvas failure queue recovery — 2026-11-25

Confirmed clean local/remote feature-branch head 8ae0659620efa2aacbc1cd0c6a00ef335f06ae29 before editing. Goal: handle image canvas preparation/context/draw/encoding failures without hanging the durable queue or losing a prior photo. Extended existing production photo-queue harness with real synthetic red/blue input uploads, four injected canvas failures, exact prior snapshot preservation, later diet save/export, normal retry/reload and per-photo object-URL cleanup. Baseline execution pending. No real data, merge or deployment.
