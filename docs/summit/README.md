# Summit · 2027 product roadmap

**Simple by default, customizable by choice.** Offer a clear standard route with understandable defaults. Make customization easy to find and progressively reveal the rules people want to change. Manual setup and explicit confirmation remain available. [Challenge library and builder review](review/library/README.md)

**Sound backlog.** The owner rejected the four synthesized samples. Optional sound preferences, celebration cues and timer audio are deferred and do not gate launch. The silent daily and challenge celebrations remain the approved visual references. [Audio decision and provenance](review/sound/SOUND-DESIGN.md)

**Launch requires sign-in and cloud-backed progress across devices.** The current device-only native build predates this requirement. The December 14 schedule below preserves earlier estimates for context. See [reviews 5–8 and the launch acceptance plan](cloud-and-review-05-08.md) and [onboarding review 1](onboarding-review-01.md).

**Today dashboard direction:** [Product review 2 — Today remains home](today-review-02.md) records the owner’s selector and remaining-task-card direction, with proposed details and unresolved scheduled-start semantics kept separate.

**Task and tracking review:** [Product review 3/4](tasks-tracking-review-03-04.md) records workout, diet and reading directions, tracking explanations, proposed labels and unresolved choices.

December 14, 2026 · **For review** · [Research and interview guide](2026-12-14-research.md) · [Product specification](../superpowers/specs/2026-12-14-summit.md)

## What to build next

**Make one useful action count everywhere the user intended.** After a 47-minute walk, Summit should ask one good question about the workout. Then it should show the outdoor slot completed, the walking challenge at 2 of 3 days, and a yearly goal at 18 of 100 sessions. The second 75 Hard workout stays open. Tapping the result should explain or reverse those credits. These figures illustrate the design.

Today already has the checklist, timers, photos, personal goals and a journal. Keep the five tabs. Put new complexity in the builder and in an expandable explanation on completed tasks. Keep the first experience private, manual and usable offline on mobile. A small invite-only pilot is the working assumption. Public discovery can wait for evidence.

## Build order and decision points

Estimates assume one full-time engineer with part-time design and QA. They describe focused engineering effort, exclude app review and account provisioning, and are not delivery commitments. Re-estimate after the migration rehearsal. The sequence is more important than the dates.

| Window | Result a tester can see | Decision before moving on |
| --- | --- | --- |
| Dec 14–31, 2026 · 3–5 engineering days | Fix restart history and schedule parity. Practice on iPhone and Android. Export, restore and undo a private test backup. | No migration of an active attempt for the January 1 start. Confirm an independent backup and test the rollover and restart. |
| January · 3–5 engineering weeks | Ship a custom builder behind a pilot flag. Launch Walk 28, Read 30 and Focus 14 alongside existing presets. Show where each action counts. | 6 of 8 testers build unaided in two minutes. 7 of 8 explain the credits. Historical results are identical except the approved history fix. |
| February · 2–3 engineering weeks | Read-only Apple Health in an iOS development build. Count linked personal steps on device. Suggest workouts for confirmation. | Test on a real iPhone with and without a Watch. Zero silent resets, wrong automatic credits or duplicate sessions. Manual mode still works. |
| Launch dependency · re-estimate | The former optional sync pilot is superseded. A user can sign in and continue on another device. | Prove owner mapping, durable retries, conflict handling, account isolation and recovery on two devices before launch. |
| After the pilot · 1–2 engineering weeks | Share a clean challenge template with a friend. Review remaining weekly pace after Day 75. | Confirm all 8 usability testers understand what leaves their device. Ask diary participants what they still use in week two before investing in live groups. |

**First five workdays.** Reproduce the restart case on both clients, preserve the historical denominator, align the reschedule guards, rehearse restore on disposable devices, then have someone else repeat the Day 1 checklist. In parallel, confirm whether the existing hosting environment can map a supported phone login to the same owner. If hardware access is missing, keep the current signed-in web tracker as the dependable January option.

## Why this order

- **History can change after a restart.** A synthetic Jan 1 complete, Jan 2 untouched and Jan 3 restart changes Jan 2 from 0/6 to 0/0. That two-day rate can move from 50% to 100%. The original run still says Day 2 failed. Add a regression case before adding new schedules.
- **The web and native implementations can diverge.** The mobile reschedule guard catches a date change that would strand a log or collapse two 75 Soft rest days into one week. The web editor lacks the equivalent. Existing model and backup copies also restrict attempts to two program IDs.
- **A single growing record has a ceiling.** One synthetic 2027 journal with 365 permitted 3,000-character entries using two-byte characters serialized to 2,202,680 bytes. The current route accepts 1,800,000. This is a boundary test, not a typical user's observed size. Avoid bolting sensor histories onto this document.
- **Others already do more than count streaks.** Better advertises custom durations and Apple Health. Duo offers a partner, parallel plans and widgets. Pure 75 retains rules by attempt. Public posts support testing faster capture, forgiving logging mistakes and visible rest states. They do not prove market demand. See [sources and limitations](2026-12-14-research.md).

## Impact and effort

| Priority | Investment | Why now or later |
| --- | --- | --- |
| High impact · small | Self-service correction, meaningful rest symbols, preflight backups, outstanding-only reminder | Protects the first real attempt and can be tested in practice. |
| High impact · larger | Versioned templates, shared activity credit, read-only HealthKit and owner-safe sync | Core hypothesis. Each needs a separate correctness gate. |
| Test inexpensively | Weekly pace, conditional widgets, template sharing, small private groups | Prototype with eight participants and a 14-day diary. Start with a copy of the rules. |
| Defer | Public feed, competitions, payments, AI coaching, full Live Hard calendar, sleep or weight data | Adds privacy, brand, support or scheduling burden before daily utility is proven. |

## Dependencies

```mermaid
flowchart TD
    A["History and recovery"] --> B["Stable attempt rules"]
    B --> C["Builder and activity credits"]
    C --> D["iPhone Health pilot"]
    C --> E["Share a rules-only copy"]
    B --> F["Cross-device sync launch gate"]
    G["Prove an owner can sign in on both clients"] --> F
    F --> H["Decide on live group status"]
    E --> H
```

**No cloud dependency for an on-device Health pilot.** No Health dependency for a manual Android challenge. No user progress travels with a template. Build the independent proof points early and enable writes gradually.

## Implementation packets

1. [Challenges, migration and daily experience](../superpowers/plans/2026-12-14-summit-01-challenges.md)
2. [Apple Health and workout review](../superpowers/plans/2026-12-14-summit-02-health.md)
3. [Account sync, recovery and private sharing](../superpowers/plans/2026-12-14-summit-03-sync.md)

Branch baseline is [mobile PR #15](https://github.com/ExcaliburGroupLead/Experiments-/pull/15) at `c523ca2`, stacked on [web PR #14](https://github.com/ExcaliburGroupLead/Experiments-/pull/14) at `1cfd705`. Local checks on December 14 passed 31 mobile tests and 25 web tests, including overlapping rule coverage. The new checks in these plans are proposed tests. Device behavior and the new features have not been validated. Work here is documentation only.
