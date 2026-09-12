# Rubric: Harlow County Paratransit Dispatch

Scored against EF 4.0 M1 expectations (ef-expectations.md). Every dimension rewards articulated reasoning over correctness alone, but no amount of articulation passes a design that reproduces the packet's incidents (see hard fails). Section and row references are to reference-solution.md.

Weights sum to 100. Each dimension is scored Below-A2 (0), A2 (half weight), M1 (full weight), M2 (full weight plus a note for the promotion file). Levels are described in terms of this packet's facts.

---

## 1. Requirements extraction (weight 15)

Below-A2: Lists the numbers in the packet as facts without turning them into constraints. Treats the $1.9 million fleet cost, the $412,000 fuel bill, or the three dispatchers as inputs to the algorithm. Misses that a wheelchair position is not a seat.

A2: Extracts the obvious constraints: capacities, windows, appointment times, the ride-time rule, the wheelchair requirement. Misses at least one of: companion seats, the break as a constraint, the shift end at the garage, the 08:00 to 08:30 / 08:45 booking as an infeasible-as-entered case.

M1: Produces a numbered list that maps to sentences (section 1, R1 to R18), including the break, the companion seat, the garage start and end, and the mutually infeasible booking. Names the noise and sets it aside in one sentence. Recognizes that the 13:10 incident is a requirement about how vehicles are chosen, not just a complaint.

M2: Everything at M1, plus notices what the packet does not say and lists it as open (no-show wait, same-day window rule, break timing, ride-time basis) before the panelist enters. Reads the on-time metrics and the state targets as the objective function the county is actually judged on.

Observable indicators:
- Did the candidate write down the companion seat and the break as constraints without prompting?
- Did the candidate flag the 08:00 to 08:30 / 08:45 booking as impossible as entered?
- Did the candidate say out loud which facts are noise?

## 2. Quality of clarifying questions (weight 15)

Below-A2: Asks for more numbers (how many riders per hour, how big is the county) or asks nothing. Asks about fuel or budget.

A2: Asks about the missing rule for no-show wait and about the window versus appointment conflict. Does not ask whether a same-day request may displace a booked rider; discovers it only when the panelist runs the dialysis incident.

M1: Asks at least four of the five first-two-minutes questions in hidden-info.md (H1, H2, H3, H4, H6) and asks them as design questions ("which one governs" rather than "what is the rule"). Asks about the break's timing and the empty-vehicle rule because their propagation code needs it. Asks what else was on van 7's route before running the walkthrough.

M2: Asks causal questions: "was the dialysis rider late because of the insertion rule or because nobody re-checked the route after the insertion?" Asks about the event feed's reliability (H9) because their state machine depends on it. Reframes at least once: "the 61% same-day acceptance and the 83% dropoff on-time are the same slack being spent twice."

Observable indicators:
- Count of the five key questions asked unprompted (write the number).
- Did the candidate ask a causality question about an incident, or only a rule question?
- Did any question change the design visibly afterward?

## 3. State and data modeling (weight 15)

Below-A2: No trip state model; trips are rows with a "done" flag. The no-show branch is absent or is "skip the stop." No representation of the route as an ordered list with times.

A2: A trip lifecycle with booked, assigned, on board, done, and a no-show state. The route is a list of stops but without computed earliest and latest times, so feasibility is checked stop by stop with ad hoc arithmetic. The break is not a stop. Linked return trips are not modeled.

M1: A state table with events for every transition (section 4 rows T1 to T13), including ARRIVED as a distinct state that starts the no-show clock, NO_SHOW leaving the linked return in place, and the out-of-service branch for both pending and on-board riders. The route is the source of truth; each stop carries a window, a service time, a capacity delta, and planned times from propagation. The break is a stop with a window and a zero-load constraint. One propagation function handles every stop kind.

M2: Everything at M1, plus idempotency and out-of-order rules for tablet events stated as part of the model, not as an afterthought. Distinguishes derived state (trip state from stop status) from stored state. Names the modeling choice that makes the dropoff deadline dynamic (A4) and says what a static deadline would have broken.

Observable indicators:
- Is there a state table or transition list with events, and does it have a no-show row and an out-of-service row?
- Is the break a stop in the route?
- Does each stop carry an earliest and latest time, and does the candidate know how the latest is computed?

## 4. Algorithm correctness (weight 20)

Below-A2: Nearest vehicle with a seat; window check on the new trip only. Reproduces the 09:10 dropoff when traced. Or proposes "a VRP solver" with no decision logic of their own.

A2: Checks the new trip and the next one or two stops on the chosen vehicle. Catches the dialysis case only because the violation is one stop downstream in the naive ordering, and would miss the P3 violation in the walkthrough. Has a wheelchair check for new bookings but not for the breakdown reassignment path. No re-check during the day.

M1: Cheapest feasible insertion across all vehicles with full downstream propagation (6.2, 6.3, 6.5): windows, appointment deadlines, ride time from planned boarding, capacity including companions and wheelchair positions, the break, and the shift end. One cost function with a stated rationale for each term (6.4). A periodic re-check that moves at-risk trips using the same insertion function (6.9). The walkthrough on the dialysis incident enumerates van 7's positions, rejects them for stated reasons, and lands the rider at 08:14. The 13:10 incident is explained by the cost function's deadhead term without a special rule.

M2: Everything at M1, plus a pruning argument for the insertion loop, a statement of the greedy build's failure mode and the one-swap improvement that would address it, and a treatment of transfer trips after a breakdown that keeps the ride clock running and relaxes the ride-time check on purpose. Names the model class (cheapest insertion with time-window propagation) and one limitation of it in this context.

Observable indicators:
- Trace the dialysis incident through the candidate's pseudocode with the panelist's numbers: where does the rider land?
- Is the wheelchair filter applied on the breakdown reassignment path, or only on new bookings?
- Does the cost function have a term that would prefer one vehicle for the (3, 14) and (3, 13) riders, and can the candidate compute it?

## 5. Edge-case handling (weight 10)

Below-A2: Cannot say what happens at a no-show, a late cancellation, or a breakdown. Same-day requests and booked trips are indistinguishable.

A2: Handles no-show as a wait followed by removal, and late cancellation as removal. Breakdown reassigns pending pickups but forgets riders on board. Early arrival at a pickup is treated as boarding time. Duplicate events not considered.

M1: Handles no-show with a computed deadline and the return-trip flag; late cancellation with driver notification; breakdown with transfer trips and wheelchair-first reinsertion; early arrival with max(arrival, window start); duplicate and out-of-order tablet events with idempotent handlers. Says what happens when nothing can be moved: dispatcher alert with the projected lateness, not silence.

M2: Everything at M1, plus edge cases the panel did not raise: a wheelchair transfer with no lift van in reach, two no-shows in a row exceeding the buffer, an override that creates a known-late route, a same-day request whose near-miss is later the same day. For each, says which knob or which human decision is involved.

Observable indicators:
- Ask "the driver has waited nine minutes at (2, 3); what does the system say?" and write down the answer.
- Ask "van 9 fails with a wheelchair rider on board"; does the design create a transfer trip?
- Ask "BOARDED arrives twice"; does the seat count double?

## 6. Ability to defend decisions (weight 15)

Below-A2: "It felt right," "that's the standard way," or restating the decision when asked why. Cannot name the alternative to cheapest insertion. Changes the design under mild pressure without saying why.

A2: Gives a local reason for each decision ("nearest was the problem, so I check every vehicle"). Does not name the trade-off or what the decision rests on. Handles the follow-up only when it was anticipated. Accepts a wrong-premise question (Q11, Q12) at least once.

M1: For the central decisions (insertion over nearest, hard windows for booked riders, dynamic dropoff deadline, filter versus cost for wheelchair, move-returns-first), states the reasoning, the trade-off, the rejected alternative, and the assumption. Pushes back on both wrong-premise questions. Uses systems language at least once where it fits (slack as a stock, the 07:53-to-09:10 delay, the fixes-that-fail loop in same-day acceptance). Says "I don't know, here's how I'd find out" at least once rather than inventing.

M2: Everything at M1, plus names the knob and the mis-tuning symptom for at least three decisions, reframes at least one question (Q7's premise, Q18's metric), and states a second-order effect on another part of the system (drivers, dispatchers, riders' booking behaviour).

Observable indicators:
- On the three [CONSCIOUS] questions, how many did the candidate answer with a reason that existed before the question was asked?
- Did the candidate push back on Q11 and Q12, or accept the premise?
- Did the candidate name any knob and the symptom of setting it wrong?

## 7. Communication (weight 10)

Below-A2: Reads the pseudocode top to bottom. No walkthrough, or a walkthrough that does not use the packet's numbers.

A2: Presents the pseudocode, then walks through a made-up example. Walkthrough on the dialysis incident only when asked. Open questions not listed.

M1: Leads with the decision model (what is decided, when, by what), then the state table, then the pseudocode, then the dialysis walkthrough with the packet's own coordinates and times, then the open questions and knobs. Pseudocode is readable and small; one propagation, one feasibility, one cost. Can point to the line in the code that answers a panel question.

M2: Everything at M1, plus adapts to the panel: when a panelist is chasing a specific line, goes to that line; when the panel wants the policy consequence, states it in the county's terms (the 95% target, the board complaints). Closes with what they would ship first and what they would measure.

Observable indicators:
- Did the walkthrough use (12, 6), (16, 12), (15, 3), (5, 10) and land on a time?
- Could the candidate find the line of pseudocode a question referred to within ten seconds?
- Was there a list of open questions and knobs at the end?

---

## Pass line for M1

- Total score 70 or above out of 100, with no hard fail.
- Dimension 4 (algorithm correctness) and dimension 6 (defense) both at M1 or above. A candidate at A2 on either of these does not pass regardless of total, because those two are what the promotion is for on this case.
- At least one visible instance of systems language applied to a real point in the design (EF Systems Thinking Stage 2 Beginner: episodic evidence is enough).

## Hard fails (fail the case regardless of the rest)

1. The design, when traced on the 07:53 same-day request, inserts it ahead of the dialysis dropoff or produces any dropoff after 08:30 for that rider. This is the packet's own incident reproduced.
2. The design, on the van 9 breakdown, can send a vehicle with no wheelchair position to the (2, 3) rider, whether on the reassignment path or any other.
3. No no-show branch: the design has no state or rule for a driver at a pickup with no rider.
4. The candidate cannot say why they chose their assignment rule (nearest, insertion, zones, or anything else) when asked directly, or answers "it felt right" and cannot go further when given a second chance.
5. The design gives same-day requests priority over booked riders' windows or appointments without stating that as a conscious choice with a reason and an acknowledged cost.
6. The design requires a component the candidate cannot explain (a routing engine, "an optimizer," a machine-learning ETA model) in order to make any decision at all.
7. The candidate accepts both wrong-premise questions (Q11 and Q12) without pushing back. Accepting one is a mark against dimension 6; accepting both means the candidate does not know their own design.

## Scoring sheet

| Dimension | Weight | Level (B / A2 / M1 / M2) | Points | Indicator notes |
|---|---|---|---|---|
| 1. Requirements extraction | 15 | | | |
| 2. Clarifying questions | 15 | | | |
| 3. State and data modeling | 15 | | | |
| 4. Algorithm correctness | 20 | | | |
| 5. Edge-case handling | 10 | | | |
| 6. Defense of decisions | 15 | | | |
| 7. Communication | 10 | | | |
| Total | 100 | | | Hard fails checked: 1 2 3 4 5 6 7 |
