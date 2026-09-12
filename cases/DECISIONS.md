# Build decisions

Decisions made during the build without asking. Listed in the order they came up.

## Reference material

1. **EF 4.0 source.** Found the Expectations Framework 4.0 material in the feedback-coach skill (`references/ef4/`). No question to the candidate was needed. Extracted the A2, M1, and M2 expectations for the Innovator EPs plus Effective Writing into `reference/ef-expectations.md`.
2. **"Architect" is not an EP name in EF 4.0.** The brief asked for Architect, Systems Thinking, and Analytical. Mapped "Architect" to Elegant and Sustainable Solutions, Models and Frameworks, and Patterns and Principles, since those are the Innovator EPs that describe design quality. Systems Thinking and Analytical Thinking are used as named.
3. **Elevator notes.** The candidate gave a general description of last year's elevator case (plain-English facts, many variables, cars, floors, capacity, service modes, peak times) but no specifics. `reference/elevator-notes.md` records that description and the reconstruction instructions. Case-00 is therefore a plausible reconstruction, not a copy.
4. **Reference packet annotation.** Added a designer-only annotation to the bottom of `reference/ed-bed-assignment.md` that names the noise, conflicts, state-transition, tie-break, and naive-breaker in the reference packet. This gave every designer a concrete checklist instead of an adjective.

## Domain choices for cases 01 to 05

Six distinct mechanics, no two sharing a domain or a core algorithm class. Hospital beds (reference) and elevators (case-00) excluded.

| Case | Domain | Core mechanic class | Why chosen |
|---|---|---|---|
| 00 | Elevator group dispatch | Group dispatch + per-car direction state machine + mode precedence | Likely repeat of last year. Hardest. |
| 01 | Airport gate assignment | Interval scheduling with reassignment under delay | Allocation over time; look-ahead breaks first-fit |
| 02 | Paratransit dispatch | Vehicle routing with time windows, dynamic insertion | Routing; greedy-nearest breaks downstream windows |
| 03 | Intersection signal controller | Finite state machine with preemption precedence | Pure state-machine case; safety interlocks force conscious sequencing |
| 04 | Depot EV charging | Capacity-constrained scheduling with deadlines under a shared cap | Allocation of a divisible resource; deadline-first vs cost |
| 05 | Ghost-kitchen sequencing | Job-shop with synchronization constraints | Backward scheduling; FIFO breaks item sync |

Rejected: contact-center routing (too close to the ED priority-queue mechanic), restaurant seating (too close to beds), cloud batch scheduler (too close to the candidate's day job, tests knowledge not judgment), ambulance dispatch (medical again).

## Process

5. **Designers**: six agents in parallel, one per case, shared brief (`scratchpad/designer-brief.md`) plus a per-case mechanic assignment that names the required incidents, hidden facts, naive approach, and reference solution shape. Naming these up front is a deliberate constraint so that the six cases are comparable in structure.
6. **Reviewers**: three per case per round; round 1 used M2 panelist, freshly-passed M1, and cold-reading A2, after which the candidate directed that reviewers be at or above the level being judged. Rounds 2 and 3 use Manager (M2/M3), Principal, and VP personas, each with a shared universal checklist plus a persona lens. Reviewers output edit lists only. Two rounds; round two reviewers are the same agents so they can verify their round-one edits landed.
7. **Revisions**: the original designer agent revises its own case (context intact) from the three edit lists, and must state which edits it rejected and why.
8. **Calibration**: one agent reads all six cases after round two for voice, difficulty, duplication, and hidden-info relevance, and writes `cases/README.md`.

## Persona correction (during the build)

9. **Reviewer levels.** The candidate clarified that "different perspectives" means Manager, Principal, and VP, not an A2 lens, since A2 is the level being promoted from and the panel is composed of people above it. Round 1 had already run with M2, M1, and A2 reviewers on all six cases and four designers were mid-revision on those lists; the mechanical findings from those lists (arithmetic, missing panelist-script numbers, jargon, hooks for hidden facts) were kept because they are level-independent, but every judgment about calibration and what the case should reward is re-reviewed. Rounds 2 and 3 run with M, P, and VP personas (`scratchpad/persona-m.md`, `persona-p.md`, `persona-vp.md`), so the set receives two full review-and-revise rounds at the correct levels before calibration.
