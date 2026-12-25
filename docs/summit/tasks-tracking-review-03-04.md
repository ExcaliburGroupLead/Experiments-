# Product review 3/4 — meaningful tasks and tracking choices

**Docs-only checkpoint; no runtime implementation or new data collection.** Baseline: draft #18 at `c66fd17f0fb72be7b22b9bd7427f5c4e4a386014`. Goal: preserve the owner’s task feedback and clarify tracking terminology while separating directions, proposals and unresolved choices. This session updates only this note and the roadmap index. Preserve [onboarding review 1](onboarding-review-01.md), [Today review 2](today-review-02.md), prior fixtures and the original Tracker checkout.

## Item 3: explicit owner directions

**Workouts.** Do not impose 45 minutes on every workout template. Duration must be configurable in an explicitly customized ruleset; a standard template retains its own requirements. The 45-minute requirement remains intact for standard 75 Hard. A generic Workout task does not mean Indoor Workout and should not require choosing indoors versus outdoors. Both separate workouts may be outdoors. Keep the explicit **Outdoor Workout** task and its requirement. This is not permission to count one workout as both required sessions, change 75 Hard rules or move the existing attempt’s start date.

**Diet.** A bare “Follow your diet” checkbox is insufficient. During setup, define the user’s chosen diet and actual commitment/rules, including a customized diet. Offer a choice between simple checkbox tracking and more detailed daily food capture. Even simple mode must expose meaningful diet commitment details, not just an unexplained checkmark. Personal diet details must respect the selected standard challenge’s requirements; changing challenge requirements belongs to a separately identified customized version.

Detailed conversational AI food logging, food photos and macros are explicitly **later**. Manual meal/details capture is the current proposal for making detailed mode useful without those features; its exact fields have not been decided. This document does not authorize any collection, upload, AI integration or nutrition claims.

**Reading.** Retain ten pages when that is the applicable requirement; do not force it onto every customized task. When book details exist, show **Read [book title]**, while continuing to display the actual target. Personalization of the label must not conceal or change the required amount.

## Item 4: current meanings and proposed explanation

The parent reports verifying native SummitApp at `62c3fd4456fdda75c05e1a9896fe36737d4a168e`, `src/GoalEditor.tsx` lines 28–29, 311–317 and 365–404. That is separate source evidence supplied by the parent, not a claim that this draft or its UI was independently tested at that revision here:

| Existing tracking type | Meaning |
| --- | --- |
| Check-in | Done once on each scheduled day. |
| Daily count | Amount accumulates within each scheduled day, using a target, unit and amount per tap. It is not a lifetime total. |
| Total goal | Progress accumulates toward a target over time. |

The proposed user-facing flow is **“How do you want to track this?”**, with **Done/not done**, **Daily amount**, and **Progress toward target**. Example explanations could be “Did I stretch today?”, “How many glasses of water today?” and “How many pages toward my book target?”. Labels, examples and the unified flow are **recommendations, not yet approved**; examples do not establish challenge thresholds.

A goal describes an outcome; a habit describes a recurring action. Forming a habit can itself be a goal. The proposed experience lets a recorded action contribute to the larger intended outcome without double-counting, and does not require users to understand internal categories. Exact habit-formation success criteria and linking behavior remain open; do not silently create links or infer a streak-based success rule.

## Acceptance checklist for later implementation

All checks are pending implementation/verification.

- [ ] Standard 75 Hard still shows and enforces its existing workout requirements; an explicitly customized version can use its chosen duration without modifying the standard or an existing attempt.
- [ ] Generic Workout is not labelled indoor-only. Two distinct outdoor sessions can satisfy the generic and explicit outdoor requirements when the existing rules are met. A single action does not silently complete both sessions.
- [ ] Diet setup records a meaningful chosen commitment and makes it available at the daily task. Simple mode retains those details; detailed mode is a deliberate user choice. Test the eventual manual fields only after they are specified.
- [ ] Diet UI does not imply AI food analysis, photo capture or macro tracking exists. No provider or remote processing is introduced by this packet.
- [ ] Reading displays the book title when available, a useful fallback when absent, and the actual target in both cases. Editing book details does not silently alter required pages or historical completion.
- [ ] **If the proposed tracking flow is adopted:** users can distinguish a once-per-day check, a daily accumulating amount and a cumulative target through concrete examples. Daily amounts remain separate by scheduled date; totals retain the intended time span. Internal category names need not be understood to choose correctly.
- [ ] **If linking is adopted:** the user can understand where an action counts. Saving/reloading or retrying the same action does not duplicate credit; corrections and unlinking preserve an accurate history. A habit-formation goal does not automatically impose unapproved success criteria.
- [ ] Attached personal goals do not fail the original standard challenge. Required additions use a separate customized version, as specified in review 1.
- [ ] Existing preset IDs, fixed attempt rules, activation/start dates, historical records and explicit goal/activity links remain unchanged after setup edits, reload and export/restore. Retain the [format compatibility controls](2026-12-24-format-qa.md).
- [ ] Verify future changes through actual setup and Today task controls, including narrow layouts, keyboard use, completion, correction and reload. No static documentation review substitutes for this entry-point testing.

## Open decisions and bounded next steps

- Which duration controls and validation apply to customizable workouts; handling a rule-change request during an active attempt remains unresolved.
- Diet commitment structure, editing/history policy, simple-versus-detailed switching, and exact manual meal/detail fields. Storage, privacy and consent must be settled before collection; the account/AI architecture questions from review 1 remain open.
- Reading metadata/fallback details, book changes during an attempt and how to preserve historical labels without rewriting completion records.
- Whether to adopt the unified tracking question and labels; how habit-formation outcomes are measured, which links are user-confirmed, and correction/unlinking semantics without duplicate credit.

First resolve these choices in the page-by-page review. Then design setup/task presentations against immutable standard/custom rules and existing credit protections, and implement/test only the approved behavior. No active-rule migration, runtime flag, AI/provider, release, payment or analytics work is included here.

## Checkpoint verification

Review the docs against the delegated owner feedback; verify relative links and a documentation-only diff, run `git diff --check`, push to the existing draft branch and verify its remote SHA. No runtime/browser/device tests were run: these are unimplemented acceptance requirements. Native source details above are parent-reported evidence, not a newly reproduced UI result. Prior onboarding/Today documents and test evidence remain unchanged.
