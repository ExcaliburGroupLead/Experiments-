# Challenge Tracker development goal

Goal: complete the existing local-only 75 Hard/75 Soft tracker against its documented acceptance criteria. Keep this goal open across sessions; update this file and push coherent tested checkpoints. Completion target (test-ready versus live) and deadline await owner decisions. No deployment or merge is authorized.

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
| P0 / M2 safe restore | Malformed backups cannot corrupt store; replacing progress requires confirmation; storage failure must not report success | Fixed nested validation, replacement confirmation and expected quota failures; crash/concurrency recovery remains |
| P1 / M3 core flows | Start Hard and Soft concurrently; counters, goals, photos survive reload | Smoke 2–7 pass |
| P1 / M3 rules | Strict missed day prompts restart; flexible never resets; weekly recovery limited | Smoke 8–9 pass; restart regression added; deterministic week boundary still pending |
| P1 / M3 migration | Old backup and same-origin migration preserve progress/photos | Smoke 10–11 pass; manual v1 import quota covered; auto-migration failure coverage pending |
| P1 / M4 mobile | Core flows usable at 390px, no overflow; reduced motion works | 320/390px overflow checks and reduced-motion smoke pass; visual/accessibility sign-off pending |
| P1 / M4 release gates | Backup round-trip, failure recovery, browser QA and owner acceptance | Not release-ready until verified |
| Deferred | Backend/accounts, visible RPG, redesign, deployment | Requires explicit scope decision |

## Dependencies and decisions

- Chromium executable required for existing Playwright smoke; npm registry required for clean install.
- Preserve local-only design and existing product rules. Use synthetic data only.
- User decisions pending: test-ready vs live completion, deadline, release/acceptance owner confirmation (QuestPro identity resolved).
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
