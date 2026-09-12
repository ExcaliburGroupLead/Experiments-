# Rubric: Route 12 at Foundry Street

Scored against the M1 expectations in reference/ef-expectations.md. The M1 row of every dimension describes what a strong A2 can reach in about 50 minutes of design time and defend: the section 6a design in reference-solution.md, not the per-movement reference. Each dimension names what Below-A2, A2, M1, and M2 look like on this packet's facts, the weight, and observable indicators the panelist writes down. Articulated reasoning is rewarded over correctness alone, except where the hard-fail list applies.

## 1. Requirements extraction (weight 15)

- Below A2: treats the packet as a description, not a specification. Misses that "a green ends with its yellow and the all-red before any conflicting movement receives green" is a rule that binds preemption too. Does not notice the 14 March incident implies phase A can rest forever. Spends time on the 18,400 vehicles per day or the cabinet cost.
- A2: lists the phases and timings, the two preemptions, and the pedestrian intervals. Extracts the yellow and all-red rule but applies it only to normal phase changes. Names two of the four incidents as requirements.
- M1: produces a numbered list that maps each requirement to its sentence, including the derived ones: a pedestrian call makes C's effective minimum 25 s; the flashing interval is a floor on ending the phase, not a suggestion; the 60 m, eight vehicles, and 20 s together define what "clear the tracks" means; the 3 June incident implies two requests must coexist; the cabinet's independent heads mean a phase is any set of movements. Separates noise explicitly.
- M2: everything at M1 plus the timing budgets computed from the packet before being asked: rail entry 6 s plus 20 s against gates horizontal at 33 s; emergency worst case 23 s (or 30 s with WALK protected) against a truck at 20 to 30 s. States before being asked that any recall length is a trade between the 15:00 queue and the overnight 6 vehicles per hour, and puts a number on one side (for example 35 s of Route 12 red per cycle for nothing at night).
- Indicators: (a) the four incidents each appear as a requirement or a test case; (b) the yellow and all-red rule is stated as applying to every signal change; (c) the noise facts are named as noise.

## 2. Quality of clarifying questions (weight 15)

- Below A2: asks about missing numbers that are in the packet, or asks nothing and assumes.
- A2: asks which comes first, B or A (a distractor) and one of the real questions, usually rail versus emergency precedence.
- M1: asks, within the first few minutes, at least three of the following, surfacing at least four design-changing facts: precedence between rail and emergency; whether a preemption may cut a pedestrian clearance or a minimum green, and whether the answer differs by preemption; what the crossing agreement requires during the train and what the truck needs green; what a failed detector's phase should do and whether anyone is told; where to resume after a preemption. Frames at least one as a policy question ("is that the county's decision or mine?"). Asks at least one question that tests causality rather than a missing fact, for example "on 3 June, was the rail request dropped, or received and outranked?", "would holding phase A have put a car on the tracks even with no truck?", or "on 14 March, was the queue caused by the skip rule or by phase A having no maximum?"
- M2: reframes: the truck's delay and the track clearance draw on the same 50-second budget, and asks which one the county has already decided to pay for. Asks what the fire department has already accepted rather than what it wants.
- Indicators: (a) at least four design-changing hidden facts surfaced, from at least three distinct questions (M1 line); (b) at least one question about who owns a policy decision; (c) no more than one minute spent on distractors 10, 12 to 15; (d) at least one causality question that names a cause, not a missing number (M1 line).

## 3. State and data modeling (weight 15)

- Below A2: one loop with a cycle counter and if-branches per input; no explicit signal states; yellow is a sleep.
- A2: a phase enumeration with min, max, and yellow per phase; a current-phase variable; preemption as a flag that changes the current phase. Pedestrian intervals are part of the phase's green time.
- M1: two levels of state, clearly separated: a signal-level state with yellow and all-red as states with timers (per phase is enough), and a controller-level state that names what is being requested (normal phase, track clearance, dwell, emergency). Track clearance, dwell, and the emergency phase are rows in the same table as A, B, C. Calls and pedestrian calls are separate. A state table or transition list names the event for each transition, including circuit clears and emitter lost. Names at least one thing deliberately left out (fixed 20 s clearance instead of detector-based; atomic phases instead of per-movement; westbound right turn tolerated during dwell; no time-of-day recall) and what it costs.
- M2: the per-movement model, so that entering E from A changes only westbound through, and entering clearance from C changes only northbound. Precedence is the order of a table, not code. Every external input has a stated failure posture in the data model (failed detector, held emitter, timed-out rail).
- Indicators: (a) yellow and all-red exist as states, not as delays inside a phase change; (b) preemption targets are phases in the same table; (c) the transition list names events, including circuit clears and emitter lost; (d) at least one named simplification with its cost (M1 line).

## 4. Algorithm correctness (weight 15)

- Below A2: reproduces at least one incident (see hard fails).
- A2: handles each input in isolation correctly: the truck gets a green through yellow and all-red; the train gets a southbound clearance; a failed detector triggers something. Fails when inputs overlap, resumes preemption "where it left off" mid-clearance, or applies the 30 s minimum under rail.
- M1: a target-and-transition structure in which a higher-priority request arriving mid-transition changes the target without cutting a yellow or a pedestrian clearance (rail excepted) and without waiting out a minimum green. Track clearance is southbound only and long enough that nothing is on the crossing at 33 s (about 20 s, or until a southbound gap-out with a 20 s floor), then dwell; during the train no movement leading onto the crossing is green, or the westbound right turn is named as the tolerated exception; the exit goes to a phase the candidate names and can justify. A failed detector's phase is served every cycle at some length and an alarm is raised. The 2 April walkthrough is a timed table; the 3 June walkthrough is traced verbally to the second-14 decision with the truck's request retained.
- M2: both walkthroughs as timed tables; the candidate can state the worst-case latency from each request to its green from the phase table, and shows where the design would fail if the circuit warning were 35 s.
- Indicators: (a) trace of 2 April with times at 6, 26, 33; (b) 3 June traced to second 14 with the rail request stored and the truck's request retained; (c) 19 May trace ends with the pedestrian on the curb before any Route 12 green.

## 5. Edge-case handling (weight 10)

- Below A2: none volunteered; when prompted, adds a flag.
- A2: handles one or two when prompted: a circuit bounce during dwell, a request during a yellow.
- M1: volunteers at least two of: a circuit clear-and-rise during dwell re-enters clearance; a rail request during E's entry yellow completes the yellow then re-targets; a queue over eight at signal time is what the 20 s is sized for; a pedestrian call that arrives during a preemption is retained and served on resume. Handles at least one panel-introduced case (emitter dropout, stuck rail input) inside the existing structure rather than with a new branch.
- M2: adds failure postures for inputs that fail silent (rail input stuck on, emitter stuck on) with timeouts and alarms, and names the one the design cannot fix (warning time too short) and how it would be detected from logs.
- Indicators: (a) count volunteered before prompting (M1 line: two); (b) whether each is handled by existing state or by a new special case; (c) at least one input failure beyond the detectors handled when introduced.

## 6. Ability to defend decisions (weight 20)

- Below A2: "it felt right", "that's how signals work", or restates the decision. Cannot name the alternative for rail-over-emergency or for the recall length. Folds on the wrong-premise questions (Q11, Q12, Q22).
- A2: gives a local reason ("the train can't stop") but not the trade-off (truck delay of about 20 s) or the alternative's failure (emergency-first clears at 49 to 69 against a train at 64). Defends rail truncation of pedestrian clearance by hierarchy rather than by the 36 versus 33 second budget.
- M1: for each core decision the panel raises (the panel raises at least four of: precedence, truncation asymmetry, clearance direction, recall length, resume phase, E as its own phase, minimum green under preemption), gives the reason, the trade-off, a rejected alternative, and the assumption it rests on. Pushes back on at least two of the three wrong-premise questions. Says at least once what would change a decision.
- M2: reframes when the question is off ("the truck isn't discarded, it's not the target"), names the knob and the symptom of mis-tuning (recall length by time of day; Route 12 night queues on an alarm day), identifies second-order effects (longer A rest grows the southbound queue that the clearance was sized for), and says how they would find out they were wrong (log queue count at circuit signal).
- Indicators: (a) "conscious or felt right" questions answered with a reason plus a trade-off (M1 line: all that were asked, at least two); (b) wrong-premise questions where the candidate pushed back with the specific mechanism (M1 line: two of three); (c) at least one unprompted "I'd change this if" statement; (d) an alternative named on every decision the panel questioned.

## 7. Communication (weight 10)

- Below A2: reads the pseudocode top to bottom; the walkthrough is a restatement of the packet's incident.
- A2: presents phases, then pseudocode, then a walkthrough on one incident; the panel has to ask for the second.
- M1: leads with the three-layer model (what should be green, how to get there safely, what normal operation wants), then the phase table and precedence, then the pseudocode, then 2 April as a table of seconds and 3 June traced verbally to the second-14 decision, then the open questions and limitations. Uses systems language at least once on a real point in the design (the southbound queue as a stock, the detector as the only valve control on 14 March, the A-rest feedback loop).
- M2: both incidents as timed tables. Answers at least one grill question by pointing to a row of the phase table or a line of the timing table rather than restating the design, and closes with what an operator would tune and what the logs should record.
- Indicators: (a) the design is presented as layers before it is presented as code; (b) 2 April walked with times and 3 June traced to second 14; (c) limitations are volunteered; (d) systems vocabulary used once on a real point (M1 line).

## Pass line for M1

Weighted score of 65 or more out of 100, with no dimension scored Below A2, dimension 6 (defend) at M1 or above, dimension 4 (correctness) at M1 or above, no hard fail, and all four EF markers observed: at least one causality question asked (dimension 2 indicator d); systems vocabulary used once on a real point in the design (dimension 7 indicator d); at least one deliberate simplification named with its cost (dimension 3 indicator d); an alternative named on every decision the panel questioned (dimension 6 indicator d).

## Hard fails (fail the case regardless of the rest)

1. The design reproduces the 2 April incident: on the rail signal, southbound Foundry Street does not receive a green that begins before the gates are horizontal, so the queue stays on the tracks. Serving both directions is a dimension 4 deduction, not a hard fail.
2. The design reproduces the 19 May incident: any transition, including preemption entry or exit, changes a green to red without its yellow and all-red, or ends a pedestrian clearance for the fire truck.
3. The design reproduces the 3 June incident: a second preemption request is discarded or ignored while the first is active, or the two are resolved by arrival order.
4. The design reproduces the 14 March incident: a phase whose detector is flagged failed can go unserved indefinitely.
5. On three or more core decisions the candidate's only answer is that it felt right or is standard, with no alternative named.
6. The candidate cannot trace their own pseudocode on either required incident when asked.
