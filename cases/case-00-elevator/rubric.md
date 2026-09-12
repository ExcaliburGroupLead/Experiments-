# Rubric: Halvorsen Tower elevator dispatch

Scored against EF 4.0 M1 expectations. Weights sum to 100. Each dimension is described for this case's own facts and incidents. "Indicators" are what a panelist would write on the sheet.

## 1. Requirements extraction (weight 12)

Below A2: Lists the floors, cars and timing numbers but does not connect incidents to rules. Treats the $340,000 budget or the 1987 date as constraints. Misses that car 4 and car 5 have different coverage.

A2: Extracts most mechanics (coverage sets, weight capacity, hall versus car calls, timing, modes) and matches each incident to a rule with some help. Notices the 08:41 full-car stop and the 12:10 pile-up. Does not notice that the 10:20 incident is a statement about stops versus floors, or that the packet's up-peak rule is the cause of 08:35.

M1: Produces a numbered list mapping each requirement to its sentence, including the ones only visible through incidents: no reversal with passengers (17:05), release of calls on maintenance (08:20), nearest is not fastest (10:20), one car per call (12:10), full car must not stop or clear (08:41), fire overrides independent service (drill). Separates the noise (1987, 11 tenants, budget, contract). Notices the 190 entries in five minutes as a capacity fact, not just a peak marker.

M2: Everything at M1, plus names what the packet does not say and why it matters before the panelist arrives: the meaning of priority, the precedence of modes, what full means, what clears a lamp. Reframes the 71% mid-floor figure as the symptom of the stated up-peak rule and says so.

Indicators: (a) has a written list with sentence citations; (b) 10:20 is interpreted as a timing-model requirement, not just an incident; (c) noise facts are named as noise.

## 2. Quality of clarifying questions (weight 13)

Below A2: Asks for numbers that are already in the packet, or asks nothing and assumes.

A2: Asks about missing numbers (what is full, how long is the executive target) and one or two of the conflicts, usually mode precedence.

M1: In the first two minutes asks at least three of H1 (reversal), H2 (what clears a lamp when full), H3 (what priority means), H4 and H7 (maintenance and precedence), H6 (weight versus count). Questions test causality: "was the 08:35 wait caused by the lobby-return rule or by cars being full?" Uses the answers to change the design and says which change each answer caused.

M2: Asks the M1 set, plus H5 (destination information) and H10 (detect versus schedule), and reframes at least once: "the lobby cannot be served at 190 entries in five minutes by five cars; the question is who waits, and is that mine to decide or the property manager's?"

Indicators: (a) which of H1, H2, H3, H4, H6, H7 were asked unprompted; (b) at least one question about cause rather than about a number; (c) the candidate states what changed in the design after each answer.

## 3. State and data modeling (weight 15)

Below A2: A car has a position and a direction. Modes are booleans set in whatever order the code was written. No representation of a hall call's assignment. Cannot say what state car 5 is in during the drill.

A2: Per-car state includes calls, load and a mode enum. Hall calls carry an assigned car. Modes are handled by if-branches; precedence exists but is implicit in branch order and the candidate has to trace it to answer.

M1: One precedence function or ordered table for mode (out of service, fire recall, draining, independent, executive, normal) with the events causing each transition and the side effect on hall assignments. Separates mode from motion state (idle, moving, doors open) and from the group traffic pattern. DRAINING exists as a distinct state so 08:20 is handled without a special case. Direction commitment is a rule on the motion state, not a check scattered through the dispatcher.

M2: Everything at M1 and states the property: mode is a function of inputs plus one latched value, so there is no flag that can be left set. Traffic pattern has hysteresis and a fallback source. Says which state would be added first if the building changed (for example a second executive floor) and what it would cost.

Indicators: (a) a state table with events on the transitions, not just a list of states; (b) can answer "car 5, alarm fires, which state" in one sentence by pointing at the table; (c) hall call has an assigned-car field and a registered-time field.

## 4. Algorithm correctness (weight 15)

Below A2: Nearest car by distance; broadcast stops; no load check. Reproduces at least two packet incidents.

A2: Per-car collective control that works off-peak; assignment by distance or by a partial ETA; a load check that prevents the 08:41 stop but still clears the lamp; up-peak handled as "all cars to the lobby" and cannot explain 08:35.

M1: Assignment by ETA counting floors and stops along the car's actual LOOK path, with infinity for cars that do not serve the floor, are not in normal mode, or will arrive full. Bypass leaves the lamp lit and reassigns. Loaded cars do not reverse; empty cars may. Up-peak changes parking and lobby policy but not the assignment rule, with an aging rule that stops mid-floor starvation. Executive car chosen by time including unloading. The walkthrough produces a better outcome on both 08:35 and 08:41 with numbers.

M2: Everything at M1, with the trade-off in the lobby stated numerically (about 140 people carried per five minutes against 190 arriving), the knob that sets it named, and a note on which incidents the design does not fully fix (door hold variance, lobby saturation).

Indicators: (a) the 10:20 computation appears (14 s versus 30 to 42 s); (b) both walkthroughs are traced with the candidate's own constants and produce waits within the standard; (c) the full-car path does not stop and does not clear.

## 5. Edge-case handling (weight 10)

Below A2: No handling of maintenance mid-run, fire during independent service, or a call that no car can serve.

A2: Handles fire recall and maintenance as separate cases; handles a full car; misses at least one of: recall floor when the fire is in the lobby, calls stranded when a car leaves normal mode, executive call while every eligible car is busy, idempotent button presses.

M1: Handles maintenance mid-run (drain, release calls), fault versus key, fire during independent service, fire during draining, executive call requeued if the chosen car leaves normal mode, calls with no eligible car retried on the tick, repeated button presses, a car that is full arriving at a car-call floor with a lit hall lamp. States the assumption behind each.

M2: Adds the ones the packet only hints at: a ceiling on draining time, opportunistic pickup clearing another car's assignment, assignment freeze when the assigned car is within two floors, degradation when the eligible set for floors 3 to 11 drops to two cars, and says how each would be observed.

Indicators: (a) 08:20 traced to a specific state row and a specific release of the three calls; (b) drill traced with car 5 returning; (c) at least one edge case the panel did not ask about is raised by the candidate.

## 6. Ability to defend decisions (weight 25)

This is the dimension the candidate failed last year and the one the panel weighs most.

Below A2: "It felt right." Restates the decision when asked why. Cannot name an alternative. Changes the design under pressure without reason, or refuses to change it without reason.

A2: Gives a local reason ("a full car can't take anyone, so infinite cost"). Does not name the trade-off or the alternative. Handles a follow-up only when it was anticipated. When asked "conscious or felt right," is honest but cannot then supply the reasoning.

M1: For every decision the panel probes (ETA versus distance, infinite versus penalty for full, 75%, empty reversal, single assignment, aging, LOBBY_MAX, detection versus schedule, precedence order, drain before out of service, no dedicated executive car), gives explicit reasoning, names the trade-off, names the rejected alternative and why, and states the assumption the decision rests on and what breaks if it is wrong. Pushes back correctly on the two wrong-premise questions (Q10, Q14). Uses systems language at least once where it fits (lobby as a stock, bunching as a reinforcing loop, aging as the coupling between lobby throughput and mid-floor starvation).

M2: Everything at M1, and for at least three decisions names the knob, the observable symptom of mis-tuning on each side, and the second-order effect on another part of the system. Reframes at least once (the lobby cannot be served; the question is who waits). Says "I would change this if X, and here is how I would find out X" without being led.

Indicators: (a) count of decisions defended with alternative plus trade-off plus assumption (M1 needs eight or more of the eleven listed); (b) pushed back on Q10 and Q14 or, if H8 was not asked, conceded Q14 cleanly and fixed it; (c) at least one unprompted "here is the knob and here is the symptom."

## 7. Communication (weight 10)

Below A2: Reads the pseudocode top to bottom. Walkthrough is generic, not on the packet's incidents.

A2: Presents the pseudocode then a walkthrough on one incident. Structure is code-shaped rather than decision-shaped.

M1: Leads with the decision model (one cost function, one precedence list, one direction rule), then the state table, then the pseudocode, then walkthroughs on 08:35 and 08:41 with numbers, then open questions and knobs. Adapts when the panel interrupts.

M2: Everything at M1, and closes with what the property manager must decide and what will be reported weekly. Can give the one-sentence version (Q26) without preparation.

Indicators: (a) order of presentation; (b) both required incidents traced with numbers; (c) explicit list of open questions or knobs at the end.

## Pass line for M1

- Total of 65 or more out of 100.
- No dimension below A2.
- Dimension 6 (defend) at M1 or above; this dimension alone cannot be compensated by others.
- Dimension 4 (correctness) at M1 on the two required walkthroughs, or at A2 with the candidate identifying during the grill exactly what is missing and how they would fix it.
- Asked, unprompted, at least three of H1, H2, H3, H4/H7, H6.

## Hard fails (fail regardless of the rest)

1. The design reproduces 08:41: a car at or above the candidate's own full threshold stops for a hall call, or the lamp clears when a full car opens or passes.
2. The design reproduces 17:05: a car with passengers aboard reverses in normal service.
3. The design reproduces 08:20: hall calls remain assigned to a car that has left normal mode, or passengers aboard are stranded at a floor other than a car-call floor when the maintenance key turns.
4. The design reproduces 12:10: more than one car is dispatched to a single hall call with no mechanism to release the others.
5. After being told (H7) that fire recall overrides independent service, the design still leaves car 5 at floor 7 during the drill.
6. After being told (H6) that the sensor reports weight, the pseudocode still compares a passenger count from the sensor.
7. Three or more decisions probed by the panel are answered with "it felt right" or a restatement, and the candidate cannot produce reasoning on a second attempt.
8. The candidate cannot trace their own pseudocode on 08:35 or 08:41 when asked to.
