# Hidden information: Cedar Ridge Regional Airport, Gate Assignment

Facts not in the packet. The panelist reveals each one only when asked a question that would surface it. Tags: DESIGN-CHANGING (the design should look different once this is known) or DISTRACTOR (a reasonable question, but the answer does not change the algorithm).

## Questions a strong candidate asks in the first two minutes

1. "Is the 10-minute gap fixed, or does it depend on the aircraft that just left? The packet says gates 5 through 8 take longer after a wide-body but gives no number." (surfaces H1)
2. "When does a gate change stop being allowed? Boarding passes have the gate from check-in, but the objection is only to changes after boarding starts. Is there a cutoff I should treat as hard?" (surfaces H2)
3. "What counts as an extended period for towing an aircraft off a gate, and is there a rule or is it the controller's judgment each time?" (surfaces H3)
4. "Can a domestic flight use gate 8 or 9 when it is free, and does an international aircraft have to depart from the gate it arrived at, or only arrive there?" (surfaces H5 and H6)
5. "What is the airport actually trying to minimize? Taxiway holds are reported to the board, but gate changes upset the airlines and missed connections upset passengers. If I have to trade one against another, which wins?" (surfaces H13)

A candidate who asks only "how many minutes is a taxiway hold allowed" and "how long is the buffer" is at A2. A candidate who asks question 5 is showing M2 Problem Diagnosis.

## The facts

### H1. Buffer after a wide-body departure at gates 5 through 8 is 15 minutes, not 10
- Question: "How much longer does the jet bridge take to reposition after a wide-body? Is the buffer fixed or size-dependent?"
- Tag: DESIGN-CHANGING
- Effect: the buffer is a function of (departing aircraft size, gate), so the gate release time is computed per interval, not a constant. A design with a single BUFFER = 10 constant will place a narrow-body on gate 5 at pushback + 10 after a wide-body and reproduce a marshaller stop.
- If the candidate never asks: the panelist asks "your buffer is 10 minutes everywhere. Gate 6 just had a wide-body push back. Where does 15 come from in your design, and what happens to the aircraft you assigned at plus 10?"

### H2. Gate changes are allowed by the algorithm until boarding starts; after that only the airline station manager can approve one
- Boarding starts at scheduled departure minus 40 minutes for regional and narrow-body, minus 60 for wide-body. Before that, a change is permitted but every change is announced and counted. After that, the system must not move the flight; it may propose a change to a human.
- Question: "When does a gate change stop being allowed? Is there a hard cutoff or just a preference?"
- Tag: DESIGN-CHANGING
- Effect: introduces a LOCKED state on the turn (or its outbound leg). Locked intervals are immovable; conflicts against them are resolved by moving the other party. Before the lock, gate change carries a cost that should rise as departure approaches.
- If the candidate never asks: "Your re-plan at 16:32 moved flight 417's departure from gate 3 to gate 1. Passengers had that gate on their boarding passes since 14:55. Did you consider whether you were allowed to do that? What is your cutoff, and what if boarding had already started?"

### H3. Tow-off rule: an aircraft may be towed off a gate if its scheduled ground time exceeds 120 minutes; tow-back must be complete 45 minutes before scheduled departure
- Deplaning before a tow-off takes 15 minutes for regional and narrow-body and 30 for wide-body. The tow itself is 20 minutes each way.
- Question: "What does 'extended period' mean in minutes? What is the earliest an aircraft can be towed off and the latest it can be towed back?"
- Tag: DESIGN-CHANGING
- Effect: a long-stay turn becomes two gate intervals (arrival phase, departure phase) with a free window between them, instead of one long block. On 27 August the aircraft at gate 2 (13:20 to 19:10, 350 minutes on the ground) should have been towed off by about 14:00 and towed back at about 18:05, which would have given both 118 and 126 a gate. The design must decide whether to tow by rule (always, when eligible) or on demand (only when another placement needs the window). Both are defensible; the candidate must choose and say why.
- If the candidate never asks: "Gate 2 was occupied from 13:20 to 19:10 on 27 August. Your design leaves it there. Why?"

### H4. Ramp practice limits a taxiway hold to 15 minutes; after that the aircraft is sent to a remote stand
- Question: "How long can an aircraft hold on the taxiway before it must go somewhere?"
- Tag: DESIGN-CHANGING
- Effect: sets a deadline on the placement decision for a landed aircraft with no feasible gate. The algorithm needs a timer (or a deadline field) and a branch: if a gate will be free within the limit, hold; otherwise send to a remote stand now rather than at minute 24 as happened to 901. It also makes "expected wait" a bounded quantity in the cost function.
- If the candidate never asks: "Flight 901 held 24 minutes. Your design has it holding indefinitely for gate 5. When does it give up, and who decides?"

### H5. Only international arrivals need a customs gate; international departures do not
- An international arrival must deplane at gate 8 or 9. Once deplaned it may be towed to any compatible gate and depart from there. Wide-body deplaning takes 30 minutes.
- Question: "Does an international flight need the customs gate for departure, or only for arrival?"
- Tag: DESIGN-CHANGING
- Effect: an international wide-body turn (90 minutes plus buffer at gate 8, the only gate that can take it) can be split: 30 minutes at gate 8, tow to 5, 6, or 7, board there. That frees gate 8 for the second international wide-body of the day. Without this fact the two wide-body international arrivals cannot both be gated if they are within about 105 minutes of each other.
- If the candidate never asks: "Two international wide-bodies arrive 70 minutes apart. Gate 8 is the only gate that takes both. Walk me through what your design does with the second one."

### H6. Domestic flights may use gates 8 and 9 when they are free
- There is no rule against it. The controller avoids it because the whiteboard marks 8 and 9 "INTL."
- Question: "Can a domestic flight use gate 8 or 9 when it is free?"
- Tag: DESIGN-CHANGING
- Effect: widens the feasible set. The design should treat customs as a hard constraint only for international arrivals, and apply a soft cost for placing a domestic aircraft on a customs gate so that 8 and 9 are kept free when an international arrival is due. A design that hard-codes "8 and 9 international only" has 7 gates in practice, not 9.
- If the candidate never asks: the panelist lets it go until the grill, then asks "your design never offers gate 8 or 9 to a domestic flight. On an afternoon when gate 9 sits empty for two hours, that is a gate you are not using while aircraft hold. Why?"

### H7. ETA jitter: estimated arrival times move by up to 4 minutes either way between updates until the aircraft is 20 minutes out, then settle within 1 minute
- Question: "How noisy is the ETA feed? If I re-plan on every update, how often would I be re-planning?"
- Tag: DESIGN-CHANGING
- Effect: a design that re-plans whenever any ETA changes will churn gate assignments and announce gate changes for jitter. The re-plan trigger should be a conflict (an interval now overlaps another) or a movement above a threshold, and there should be a preference for keeping the current assignment when the alternative is only marginally better (hysteresis).
- If the candidate never asks: "You re-plan on every ETA update. ETAs move by 4 minutes every 2 minutes. How many gate changes does your design announce per flight, and what does the station manager say?"

### H8. Two buses serve the remote stands; each carries 50 passengers and a round trip is 12 minutes
- Question: "What does a remote stand cost in practice? Is bus capacity ever the constraint?"
- Tag: DISTRACTOR
- Why it does not change the design: the 25-minute unloading figure in the packet already includes bus time for a normal load. Bus capacity only matters for a wide-body at a stand and the packet already shows that outcome (41-minute departure delay for 901). Modeling buses is scope creep for this case; the remote stand penalty should scale with passenger count and that is enough.

### H9. The gate is released at pushback, not at jet-bridge undock; undock precedes pushback by 3 to 8 minutes
- Question: "Which event marks the gate as free: jet bridge undocked or pushback from the tracking feed? Are they the same moment?"
- Tag: DESIGN-CHANGING
- Effect: the release event is pushback, and the buffer starts there. A design that starts the buffer at undock hands the gate over 3 to 8 minutes early, which with a 10-minute buffer leaves as little as 2 minutes of real clearance. The jet-bridge sensor is useful as confirmation of occupancy (docked means the aircraft is physically there), not as the release.
- If the candidate never asks: "Your state machine goes OCCUPIED to BUFFER on 'undocked.' The aircraft is still at the gate for up to 8 minutes after undock. Where did the buffer go?"

### H10. Every departure also needs a tug for pushback, about 10 minutes per pushback
- Question: "Are the two tug crews ever a bottleneck? Do pushbacks use the same crews as tows?"
- Tag: DISTRACTOR
- Why it does not change the design: at 58 departures a day and 4 to 8 tows, two crews are not close to saturated. The M1 answer is to note tug capacity as a stated limitation, not to schedule tugs. A candidate who builds a tug scheduler has spent time on the wrong thing.

### H11. A cancellation of the inbound leg cancels the outbound leg as well, unless the airline sends a separate equipment message assigning another aircraft
- Question: "When a flight is cancelled, what happens to the paired departure and to the gate reservation?"
- Tag: DESIGN-CHANGING
- Effect: a cancellation event removes the whole turn's interval from the gate timeline and should trigger an opportunistic check of whether any holding or remote-stand aircraft can now be gated. A design that removes only the arrival leg leaves a phantom departure blocking a gate.
- If the candidate never asks: "Flight 350 is cancelled at 15:10. What is in your gate 4 timeline at 16:00?"

### H12. Terminal layout, walking distance, concessions and parking impose no constraint on gate choice
- Question: "Does distance from the gate to the international hall, to concessions, or to the parking structure matter for assignment?"
- Tag: DISTRACTOR
- Why it does not change the design: there is no walking-time or connection-distance rule at this terminal; connections are measured by time only. The square footage, concession revenue, parking count and opening year are context, not inputs.

### H13. The airport's operating agreement with the airlines is measured on three things, in this order: taxiway holds, missed connections, gate changes after boarding starts. Departure delay is the airline's metric, not the airport's
- Question: "What does the airport get measured on? If I must choose between a taxiway hold, a missed connection, and a gate change, which is worst?"
- Tag: DESIGN-CHANGING
- Effect: fixes the priority order for contention and the relative weights in the cost function: a hold is worse than a change, a missed connection is worse than a change, and a change before boarding is cheap. On 27 August this makes 118 (31 connecting) outrank 126 (arrived first). A candidate who orders by arrival time reproduces that incident; a candidate who orders by passenger count picks 126 (70 versus 44) and also reproduces it.
- If the candidate never asks: "Your tie-break is arrival order. That is exactly what happened on 27 August. Defend it."

### H14. Seven aircraft overnight at gates; the first departures at 06:00 push back from those gates
- Question: "What is the state of the gates at the start of the day? Are they empty at 21:00 when the plan is built?"
- Tag: DISTRACTOR
- Why it does not change the design: it is initial state for the nightly plan (some gates begin the day with an occupied interval), not a new mechanic. A design that models gate timelines handles it with no extra code. Worth noting, not worth designing for.

### H15. Gates go out of service with as little as 10 minutes' notice when a jet bridge faults; the ramp phones the controller
- Question: "How does the system learn a gate is out of service? Is it always planned, like gate 7, or can it happen mid-bank?"
- Tag: DESIGN-CHANGING
- Effect: out-of-service is an event, not a static attribute. It evicts every interval on that gate's timeline from the notice time onward and triggers re-placement of each evicted turn in priority order. A design with gate 7 hard-coded as unavailable has no path for gate 4 failing at 17:10.
- If the candidate never asks: "Gate 4's jet bridge faults at 17:10 with 377 on it and 466 due at 18:00. What does your design do, and in what order?"

## Consistency notes for the panelist

- On 9 September, gate 9 was occupied by an international regional flight from 16:20 until its 17:30 pushback, then reserved for an 18:05 international arrival. Gate 4 had flight 377 until 17:45 and flight 466 due at 18:00. Gate 2 was occupied until 18:10. Gate 5 was free from 16:45. These facts make gate 1 the unique feasible gate for 412 at 16:32 and at 17:05; give them if the candidate walks the incident and asks.
- If asked whether the 388 delay could have been known earlier: no, 16:32 is the first signal. The point of the incident is that 33 minutes of warning was enough and nobody used it.
- If asked the ground times of the four midday long-stay aircraft: 350, 290, 260 and 205 minutes. All exceed the 120-minute tow threshold.
