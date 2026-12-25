# Product review 2 — Today remains home

**Docs-only decision checkpoint; not implemented or browser-verified behavior.** Baseline: draft #18 at `1e27d237647e29649019e2a9344cf556e717c7b2`. Goal: record the owner’s Today dashboard direction, concrete acceptance gates and unresolved interactions. Preserve [onboarding review 1](onboarding-review-01.md), existing attempts and original Tracker checkout. No runtime, scoring, activation-date, flag or historical-data change belongs to this packet.

## Review context and explicit owner direction

The parent supplied the user’s screenshot description: SUMMIT with filter/settings and + controls, a large mountain card showing Practice / 75 HARD / Starts Jan 1 / countdown, a Today date/week strip, progress and streak, the full checklist with All / To do / Done filters, and bottom navigation. The screenshot itself was not independently inspected in this task.

The owner explicitly asked, “what is wrong with using the today page as the homepage?” **Retain Today as the homepage** and retain the existing dark/lime visual system. This is a refinement of that page, not approval for a separate home screen or wholesale redesign.

- Put the current challenge selector next to **SUMMIT**. It supports switching challenge context and an explicit start-new path. Switching must not overwrite, silently activate or delete an attempt.
- **Keep the existing mountain artwork as the card background.** The owner explicitly corrected: “keep the mountain image, just mkae it more opque and easier to read text on top of it.” Use a sufficiently dark/opaque overlay so overlaid text is legible while preserving the Summit look; do not remove or replace the artwork. Exact overlay opacity remains a visual tuning detail.
- Repurpose the oversized mountain/practice/countdown card for **today’s remaining priority required challenge tasks**. Its purpose is actionable work, rather than a large countdown occupying the primary space.
- Completing a task removes it immediately from this top view only. The full checklist retains the completed task, and progress updates. Existing checklist filtering can still hide completed rows in To do; the record remains available in All / Done.
- “Today always counts” expresses that today’s actions should matter in this presentation. It does **not** authorize changing 75 Hard rules, a future scheduled start, the existing January 1 personal attempt, or past records. How this card represents useful activity before an official start requires separate clarification; no automatic credit toward future official days is approved.

## Acceptance checklist for later implementation

All checks remain pending; these are product requirements, not test results.

- [ ] Opening the app’s home destination lands on Today. The existing dark/lime design remains recognizable.
- [ ] The top card retains the existing mountain artwork beneath a dark/opaque overlay. Verify readable text and controls across the image at narrow and desktop widths, including long task labels; measure contrast against the rendered background. Do not substitute a plain card or new artwork.
- [ ] The current challenge is identifiable beside SUMMIT. Users can discover switch and start-new actions there.
- [ ] Switching context alone leaves attempt IDs, activation dates, stored logs and history unchanged. Starting a new challenge uses an explicit reviewed action; it does not silently replace the current attempt. Apply the standard/custom distinction from onboarding review 1.
- [ ] For a selected active daily challenge, the top card shows remaining required challenge work for today. Completed tasks are absent there; completion rules and task identity agree with the full checklist.
- [ ] Completing a task through either surface updates the top card and progress consistently, without deleting its saved entry. All / Done still expose the completed task. Reload preserves the saved completion and derived remaining-task view.
- [ ] The top card does not mark a task complete before its actual requirement is met; counter/duration tasks follow the existing completion rule. Failed saves must not leave conflicting representations of completion.
- [ ] Pre-start activity does not move the scheduled start or award official future-day credit. Existing January 1 attempt and historical records survive unchanged. Final pre-start presentation awaits the decision below.
- [ ] Before shipping, test switch/start-new, completion, reload and corrections through actual Today controls with synthetic data, on narrow layouts and keyboard/accessibility paths. Do not claim device or screen-reader acceptance from static documentation.

## Proposed design details — not separately adopted

The response to the owner recommended preserving the calendar, progress and full checklist while repurposing the large top card, and showing a completion state once it has no remaining requirements. These are **proposed details**, not additional owner decisions. The full checklist’s retention of completed tasks and progress updating are explicit requirements above; exact calendar placement, progress layout, empty-card copy and completion-state presentation remain for review. No specific celebration, next-day prompt or automatic transition is approved.

## Open interactions and semantics

| Area | Decision still needed |
| --- | --- |
| No active challenge | What occupies the card and selector; how browse/start is offered without auto-activation. |
| Multiple challenges and context | Which challenge is initially selected, whether selection persists, what switching affects elsewhere, and whether any combined view is offered. Do not assume automatic aggregation. |
| Historical date versus today | Whether selecting a past date changes the top card or keeps it anchored to the present, and how the distinction is labelled to prevent wrong-day edits. |
| Scheduled future starts | How meaningful pre-start activity appears without changing the scheduled official attempt or its scoring. “Today always counts” alone does not settle this. |
| Weekly cadence and optional goals | Which requirements are actionable today, how weekly remaining quota is represented, whether optional goals appear, and how priority/order is chosen. Do not turn optional goals into standard-challenge failure conditions. |
| All requirements complete | Final card state and copy; whether any secondary actions appear. The completion-state recommendation is still a proposal. |
| Updating or unchecking | How corrections return tasks to the remaining view, handle progress and pending/failed saves, and preserve focus when the triggering row disappears. |
| Compact layout and accessibility | Selector labels, long names, touch targets, keyboard order, focus after completion, announcements, contrast and narrow-width behavior. Retain the visual system without assuming that alone proves accessibility. |

## Next implementation sequence and checkpoint evidence

Resolve the open semantics in the page-by-page review; then specify shared task/status derivation for both card and checklist, followed by the selector and card UI. Add synthetic end-to-end tests for the actual Today entry point and persistence before claiming acceptance. Reuse existing scoring and saved-attempt protections.

This checkpoint changes only documentation and the roadmap link. Verify the staged diff and local links, run `git diff --check`, push to the existing draft branch and verify remote SHA. No runtime entry-point test can validate this unimplemented design; no browser/device tests were run or represented as passing. No merge, deployment, PR metadata edit or attempt mutation.
