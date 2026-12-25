# Onboarding review 1 — approved direction and acceptance checklist

**Status: specification checkpoint only; behaviors below are not implementation claims.** Recorded from Parth’s completed first onboarding product review. Baseline: draft #18 at `054a0db8cee9c7f7c07344e8f3d1d59d14333b94`. This session records decisions, acceptance gates and unresolved choices, then pushes documentation only. No runtime, provider, account, flag, preset or storage changes are authorized by this checkpoint. Work uses the isolated Summit worktree; prior tests, fixtures and the original Tracker checkout are preserved.

## Release boundary

The present native release draft is local-only with no account requirement. The **intended new product requires an account before app usage**. This decision supersedes optional-account onboarding as a future-product direction in the earlier roadmap; it does not retrofit the current native draft or prove account/sync implementation exists. Existing web authentication does not settle the new native identity architecture.

Do not carry current local-only privacy statements into the new product as promises. Account storage, sync, AI processing and consent remain undecided. No new launch, offline, cross-device recovery or data-retention guarantees follow from this review.

## Approved behavior and acceptance gates

All boxes are pending implementation/verification, not completed QA.

| Decision | Acceptance check |
| --- | --- |
| Account required before app usage | [ ] An unauthenticated user must complete authentication before using the app. Post-auth setup skips never bypass authentication. Provider and session/recovery details remain open. |
| Capture preferred name | [ ] Setup captures the user’s preferred name and uses that preference in personalization. Field requirements, validation and later editing are specified before implementation rather than inferred here. |
| Personalized recommendation route | [ ] The user can choose personalized setup and review a best-fit recommendation with an understandable explanation and alternatives. |
| Two post-auth setup skips | [ ] An authenticated user can skip setup on the first two eligible opportunities. On the third meaningful opening session, minimal setup is required. Background resumes do not consume opportunities. Exact session identity and minimum required fields remain open. |
| Optional typed or OS voice-dictated setup | [ ] Users can provide setup input by typing or operating-system dictation; either is optional. Dictated text is reviewable. This does not specify an in-app recording service, AI provider or remote audio handling. |
| Agent proposes; user confirms | [ ] The agent produces an editable proposal. Users can review, change or discard it. Neither generation nor editing saves/applies setup; an active user confirmation is required before any setup saves. Confirmation applies the reviewed proposal. Failure/interruption handling must preserve this boundary. |
| Manual full customization and browse-all | [ ] Users can browse all available templates and fully configure a plan manually without using the agent-input route. The manual route also presents the resulting setup for explicit confirmation. |
| One primary best-fit challenge | [ ] The recommendation proposes one primary challenge, explains why, offers alternatives and supports custom goals/habits attached to the personalized plan. It does not automatically start three separate challenges. |
| **Start standard** | [ ] Choosing this path retains the selected standard’s completion rules unchanged. The user can inspect those rules before confirming. |
| **Customize Ruleset** | [ ] Choosing this path creates a separately identified user version. Duration, tasks, targets, frequency, rest, miss handling and success rules are editable and reviewable; invalid combinations receive clear feedback. Exact supported rule choices and validation are still to be designed. |
| Additional goals stay separate from standard success | [ ] Missing an attached personal goal/habit does not fail the original standard challenge. Deliberately making an addition required places it in a customized version with that consequence visible before confirmation. |
| Preserve presets and attempts | [ ] Customization never overwrites an existing preset or saved attempt. Existing IDs, fixed rule payloads, history and goal credits survive reload/export/restore. Active-attempt rule edits await a separate decision. |
| Twelve polished templates | [ ] Catalogue review targets twelve polished templates with coherent rule explanations and standard/custom paths. No unapproved thresholds are enabled by treating this direction as approval of their specific rules. |
| No paywall before traction | [ ] This work introduces no paywall or paid access gate. Traction criteria and later monetization decisions are separate; this does not authorize payment or analytics implementation. |

## Small implementation sequence

1. **Resolve foundations:** specify account identity, storage/sync/privacy, AI processing/consent, meaningful-session identity and minimal setup requirements. Keep the current native release draft separate while those decisions are pending.
2. **Model the flow:** define post-auth setup states, two skip opportunities, the third-session gate and explicit confirmation boundary. Review manual and personalized routes together, including interruption/retry behavior.
3. **Prepare challenge compatibility:** approve the twelve templates’ actual rules and supported customization semantics; design separate identities and frozen attempt payloads. Use the [format QA and compatibility findings](2026-12-24-format-qa.md) as regression evidence, not approval to implement candidate thresholds.
4. **Implement after decisions:** account entry, preferred-name capture and manual/browse-all flow; then the optional agent proposal using the same editable review/confirmation path. Add standard/custom paths without changing old attempts.
5. **Verify before release:** exercise each acceptance gate, session counting, no-save-before-confirmation, rule separation and old-data round-trips. Review privacy and launch copy against the architecture actually implemented. Native-device and account/sync checks require their own evidence.

## Open decisions — deliberately not resolved here

- Specific thresholds and rules for the twelve templates; valid combinations and success semantics for customized formats.
- How to handle a requested rule change during an active attempt, including effective dates, identity/history and credits. No silent in-place edits.
- Exact meaningful-opening-session identity/counting, including initial sign-in, reload/reopen, interruptions and multiple devices; minimum setup on the third such session.
- Account provider, authentication lifecycle, data storage, sync, privacy, retention/deletion and transition from current local-only records.
- AI provider, local versus remote processing, data sent, consent and proposal failure/retry behavior. OS dictation availability/privacy must not be presented as an approved app-operated voice pipeline.
- Preferred-name field requirements and editing details; traction criteria before any later paywall proposal.

## Checkpoint evidence

Documentation-only review against the delegated product decisions; no automated runtime tests are warranted for this change. Before push: verify only this specification and its roadmap link changed, run `git diff --check`, and verify the remote branch SHA afterward. Prior test results are retained as historical evidence and are not represented as testing these unimplemented behaviors.
