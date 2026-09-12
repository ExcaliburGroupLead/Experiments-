# Rubric: Cedar Ridge Regional Airport, Gate Assignment

Scoring is against the M1 expectations in ef-expectations.md. Each dimension has a weight, four levels described in terms of this packet, and observable indicators the panelist writes down. Score each dimension 0 to 3 (Below-A2 = 0, A2 = 1, M1 = 2, M2 = 3) and multiply by the weight. Weights sum to 50, so a candidate at M1 on every dimension scores 100 and the maximum is 150.

Reasoning is scored over correctness, but not past it: a design that reproduces one of the packet's own incidents cannot pass regardless of how well it is argued (see hard fails).

## Dimensions

### 1. Requirements extraction (weight 7)

- Below-A2: lists gates and flights; misses that a turn is the unit of work (arrival and departure share a gate); treats noise (square footage, concessions, parking) as inputs; does not notice the delay message as a trigger.
- A2: extracts size and customs constraints, buffer, turnaround times, the taxiway-hold target. Reads the incidents as examples rather than as requirements. Does not connect the 16:32 message to the 17:05 hold.
- M1: produces a numbered list mapped to packet sentences; identifies the turn as the unit; reads each incident as a requirement (9 September: re-plan on delay and check the reservation window; 14 August: single source of truth with overlap check; 2 September: re-validate on swap; 27 August: tie-break and the long-stay gate). Names the noise and sets it aside.
- M2: everything at M1, plus notices what the packet does not say (whether international departures need customs; what the airport is measured on) and states the objective hierarchy as a question before designing.

Indicators: (a) did the candidate say "turn" or "rotation" or otherwise treat inbound and outbound as one gate occupancy; (b) was the 16:32 timestamp named as the decision moment; (c) were the four noise facts explicitly excluded.

### 2. Quality of clarifying questions (weight 7)

- Below-A2: asks for numbers the packet already gives, or asks nothing of consequence.
- A2: asks about buffer length, taxiway hold limit, and the tow threshold. Asks "how many gates" style questions. Accepts answers without following up.
- M1: asks the five first-two-minute questions from hidden-info.md or their equivalent: size-dependent buffer (H1), gate change cutoff (H2), tow rule (H3), customs on departure and domestic use of 8/9 (H5, H6), and at least one of ETA noise (H7) or gate release event (H9). Asks a causality question about 9 September ("was the delay known earlier?").
- M2: asks what the airport is measured on (H13) and uses the answer to set the priority order; asks about the failure the packet does not show (delay message never sent, gate failing mid-bank, H15); tests at least one of the panelist's answers ("if boarding lock is 40 minutes, then 417 at 16:32 is movable, correct?").

Indicators: (a) count of DESIGN-CHANGING facts surfaced (M1 needs at least 6 of 11); (b) at least one question that reframes the objective; (c) at least one question whose answer visibly changed the design.

### 3. State and data modeling (weight 7)

- Below-A2: gates have a boolean "occupied"; flights have a gate number; nothing represents time.
- A2: gates have a status enum and a "next flight" field; turns have states; the buffer is a constant subtracted somewhere. Reservation and occupancy are conflated, which is the 17:19 model.
- M1: gate timeline of intervals with start, end, and release; gate state derived from the timeline; turn lifecycle as a table with the events that cause each transition, including HOLDING, LOCKED, TOWED_OFF, and OUT_OF_SERVICE as an event not an attribute; the timeline is named as the single source of truth and the whiteboard as a view.
- M2: the split interval for tows; the from_time on out-of-service; the observation that the display board must show the next reservation, not just current state; states what physical events confirm (docked) versus what events decide (pushback plus buffer).

Indicators: (a) is there an interval or timeline per gate, or only a current-occupant flag; (b) does the state table include a locked or announced state; (c) is out-of-service handled as an event with a time.

### 4. Algorithm correctness (weight 8)

- Below-A2: first-fit at landing; no re-plan; puts 412 on gate 5.
- A2: checks feasibility over the whole interval for a new arrival, so gate 5 is rejected for 412; but re-plans only at landing, so 412 holds 5 minutes and the change is announced late; no handling of manual reassignments or swaps; tie-break by arrival.
- M1: event-driven; DEP_DELAY at 16:32 triggers re-placement of 412 to gate 1; feasible() carries every hard constraint (size, customs on arrival, in service, no overlap including size-dependent buffer, lock); cost() carries preferences (wait, change, oversize, customs misuse, stand); priority_order resolves 27 August in favour of 118; try_displace or an equivalent recovers gate 2 by tow; manual reassignments go through the same check (14 August); EQUIP_SWAP re-validates (2 September). The walkthrough on 9 September reaches gate 1 and shows 901 gating normally.
- M2: adds the synthesized delay from the docked sensor; scarcity-aware oversize cost; planned tows where the schedule already shows the need (two international wide-bodies); a stated shadow-mode plan to validate.

Indicators: (a) trace the 9 September timeline with the candidate's pseudocode: where does 412 go at 16:32, and at 17:05; (b) does any code path allow two intervals to overlap on one gate; (c) does 27 August come out with 118 first.

### 5. Edge-case handling (weight 6)

- Below-A2: none considered, or one special-case branch per incident with no general rule.
- A2: handles the wide-body swap and the manual double-booking as separate checks; does not handle a gate failing mid-bank, a cancellation, a locked flight in conflict, or the hold timer expiring.
- M1: the hold timer and the 15-minute stand decision; GATE_OOS mid-bank evicting future intervals only; CANCEL removing both legs; a locked turn in conflict producing an alert, not a move; ETA jitter absorbed by threshold and overlap; a customs gate used by a domestic aircraft with a cost so it is released for an international arrival; the second international wide-body via deplane-and-tow.
- M2: the delay never sent; an aircraft at a stand for departure; the bypassed manual reassignment reconciled from the docked event; a chronically late turn handled in the nightly plan rather than day-of.

Indicators: (a) ask "gate 4 fails at 17:10" and note whether the answer is a code path or an improvisation; (b) ask "two international wide-bodies 70 minutes apart" and note whether the candidate knows international departures do not need customs; (c) does the design have a bounded hold or an unbounded one.

### 6. Ability to defend decisions (weight 10)

- Below-A2: "it felt right"; restates the decision when asked why; cannot name what the alternative was; accepts a wrong premise from the panel (Q13, Q19).
- A2: gives a local reason ("holds are bad so I move flights"); names an alternative only when prompted; does not say what assumption the decision rests on; changes the design under pressure without saying why.
- M1: for the decision points in grill-questions.md, names the trade-off, names the rejected alternative, and states the assumption (e.g. "physical state beats promised state, because a tow costs more than an announcement; if tows were cheap I would reconsider"); pushes back on Q13 and Q19; uses systems language once where it fits (the hold is a stock, the delay message is a signal with 38 minutes of lead, first-come first-served creates an incentive loop).
- M2: reframes at least one question (Q13: the real question is the exchange rate between hold minutes and announcements; Q16: not binary, plan some tows and demand the rest); names the knob and the symptom of mis-tuning for at least two decisions; says what evidence would change their mind and how they would collect it (shadow mode, alert counts, announcement lead time).

Indicators: (a) count of "was that conscious" questions answered with a reason plus an alternative (M1 needs all three); (b) count of "what breaks if" questions answered with a concrete failure and a detection method; (c) did the candidate push back on both wrong-premise questions.

### 7. Communication (weight 5)

- Below-A2: reads pseudocode top to bottom; walkthrough on an invented example; no structure.
- A2: presents the pseudocode then explains it; walkthrough exists but not on 9 September; open questions not stated.
- M1: leads with the decision model (one feasibility function, one cost function, one priority order, one displacement path, event plumbing around it); then the state table; then the pseudocode; then the 9 September walkthrough showing 412 to gate 1 and 901 gated; then limitations and open questions. Timeboxes to the session.
- M2: adapts to the panel, e.g. summarizes the 27 August and 14 August outcomes in one sentence each when time is short; states the recommendation as a position ("I would ship event-driven with a change penalty of about 100 and run it in shadow mode for a month") rather than a menu.

Indicators: (a) was the 9 September timeline used as the walkthrough; (b) did the candidate state a position on tow policy and on event-driven versus fixed plan; (c) were limitations volunteered before being asked.

## Pass line for M1

Weights sum to 50. Score each dimension 0 to 3 and multiply by weight; maximum 150. Pass at M1 requires:

- Total of at least 100 (average level 2 across dimensions), and
- Dimension 6 (defend decisions) at level 2 or above, and
- Dimension 4 (algorithm correctness) at level 2 or above, and
- No hard fail.

A candidate at 100 or more who scores level 1 on dimension 6 has produced a good design they cannot defend; that is the A2 profile the interview exists to detect, and it does not pass.

## Hard fails

Any one of these fails the case regardless of the total:

1. The design, traced on the 9 September timeline, places 412 on gate 5 (or any gate with an overlapping reservation). This reproduces the packet's own incident.
2. The design allows two intervals to overlap on one gate through any path (manual reassignment, swap, delay extension). This reproduces 14 August.
3. Size compatibility or customs-on-arrival is a soft cost or an unchecked assumption rather than a hard constraint. This reproduces 2 September.
4. The design has no path that reacts to a departure delay message before the next arrival lands. A static nightly plan with no re-plan trigger is the current system.
5. The design moves a flight after boarding has begun with no lock, no alert, and no acknowledgment that the candidate never asked when changes stop being allowed.
6. The tie-break for contention is arrival order or passenger count with no argument, after the panelist has offered the 27 August facts and the airport's objective. A candidate who chooses arrival order and argues it from a stated airline agreement is not a hard fail; a candidate who does not notice the incident is.
7. The candidate cannot walk the 9 September timeline with their own pseudocode when asked. A design that cannot be traced by its author cannot be defended.
