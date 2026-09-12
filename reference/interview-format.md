# The analytical case interview — format and packet rules

## Format (as described by the candidate)

1. Candidate receives a written case packet and works alone for 30 minutes.
2. At 30 minutes a panelist enters and answers clarifying questions. Some information needed for a good design is deliberately absent from the packet and must be asked for.
3. Candidate designs the algorithm / low-level system and presents it as pseudocode plus a walkthrough. Total session is two hours.
4. A panel of senior consultants (M2 / Principal) grills every design decision: "Why did you choose that? Was it conscious or did it just feel right? What breaks if the assumption is wrong? What did you trade off?" They can and do do this regardless of whether the design is on the right track.
5. The candidate is an A2 attempting M1 promotion. The case is scored against the M1 expectations (see `ef-expectations.md`).

## Packet style rules (mandatory for every practice packet)

- Neutral, factual description of a system: third person, present tense, declarative statements, numbers, observed incidents. "Operations fact sheet," not a memo, not a person talking.
- NO client voice, NO opinions, NO "I think," NO emotional framing, NO stakeholder politics.
- Requirements are embedded in prose, never labeled as requirements. The candidate must extract them.
- Must include:
  - 2 to 4 facts that are irrelevant to the algorithm (noise).
  - 2 to 3 facts that conflict or are underspecified and must be surfaced by questions.
  - At least one state-transition problem.
  - At least one prioritization / tie-break problem.
  - At least one "thing that breaks the naive approach."
- 500 to 900 words.
- Ends with a "Task." paragraph in the same form as the reference: what to design, present as pseudocode with a walkthrough, be prepared to explain reasoning and address edge cases.
- Match `ed-bed-assignment.md` in tone, sentence length, and density of numbers.

## Solvability rule

The packet must be solvable in 90 minutes by a strong A2 with no domain expertise. Every domain fact the algorithm needs is in the packet or obtainable by a clarifying question. No fact should require prior knowledge of the industry.
