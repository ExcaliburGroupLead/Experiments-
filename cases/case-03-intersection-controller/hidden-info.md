# Hidden information: Route 12 at Foundry Street

Facts the packet does not contain. The panelist reveals each only when asked a question that would surface it. Tags: DESIGN-CHANGING (the design must differ once this is known), CANDIDATE'S DECISION (there is no fact; the panelist says so and the candidate must choose), PANEL-INTRODUCED EDGE CASE (a fact the candidate cannot know; the panelist supplies it in the grill), or DISTRACTOR (a reasonable question whose answer should not change the design).

## 1. Precedence between rail and emergency preemption
- Question: "If a train and a fire truck ask for preemption at the same time, which one wins? Is there a county policy or is that mine to decide?"
- Tag: DESIGN-CHANGING
- Answer: County policy, written into the crossing agreement with the railroad, is that rail preemption takes precedence over every other input. The fire department's own operating procedure requires trucks to approach any signal at a speed from which they can stop unless the signal is showing green to them.
- Effect: the preemption layer needs an ordered precedence (rail, then emergency, then normal). What happens to the lower request is fact 16's question, not this one's.
- If the candidate never asks: the panelist runs the 3 June incident and asks "in your design, which input wins at second 14, and what is the reason other than that trains are heavier?" A candidate with no precedence rule, or with "whichever came first", is asked to trace the timeline to the gates reaching horizontal.

## 2. Whether emergency preemption may cut a pedestrian clearance short
- Question: "Is the controller allowed to end a flashing DON'T WALK early for a fire truck?"
- Tag: DESIGN-CHANGING
- Answer: No. County practice is that no vehicle preemption shortens a pedestrian clearance. The fire department has accepted that a truck may meet a red for up to about 30 seconds at this intersection because of it.
- Effect: pedestrian clearance is a constraint enforced inside the transition logic, not a phase that a preemption can override; the emergency target phase is reached only after the flashing interval completes plus yellow plus all-red. Whether the WALK interval (as opposed to the flashing interval) may be cut is the candidate's choice: protecting both gives a 30 s worst case, cutting WALK gives 23 s, and both fit what the department accepted.
- If the candidate never asks: the panelist says "the 19 May request came 9 seconds into the flashing interval; suppose it had come at the start of WALK instead. Walk me through the seconds until the truck has green. Who decided the truck can wait that long?"

## 3. Whether rail preemption may cut a pedestrian clearance short
- Question: "Same question for the train: may the track clearance green start before a pedestrian clearance has finished?"
- Tag: DESIGN-CHANGING
- Answer: Yes. The crossing agreement requires the track clearance green to begin no later than 10 seconds after the circuit signal, which cannot be met if a 10-second flashing interval on the Foundry Street crossing plus yellow plus all-red must run first (16 seconds).
- Effect: the transition logic has exactly one truncation exception, and it applies only when the requested target is the track clearance green; the dwell target has no budget and waits for a pedestrian like any other phase. Without the exception, track clearance starting at 16 seconds ends at 36 seconds, after the gates are horizontal at 33 seconds. The agreement's 10 s leaves 4 s of the flashing interval that could be kept for the pedestrian (entry costs 6 s); whether to keep it is the candidate's choice (Q2 follow-up).
- If the candidate never asks: the panelist gives "circuit signal arrives 1 second into the flashing DON'T WALK on the Foundry Street crossing" and asks for the timeline against the gates. Then: "which interval did you choose to cut, and why that one?"

## 4. Which movements the fire truck needs green
- Question: "What should be green for the truck? The receiver can't tell whether it is going straight or turning left."
- Tag: DESIGN-CHANGING
- Answer: The fire department wants eastbound through and eastbound left green and westbound stopped. About a third of runs turn left toward the hospital on Foundry Street, and the receiver cannot distinguish them.
- Effect: the emergency target is a phase that does not exist in the normal sequence (eastbound through plus eastbound left). Entering it from phase A changes only the westbound through movement if the design can drive movements individually; entering it from phase C changes everything. Exiting it must go through a normal safe transition like any other phase.
- If the candidate never asks: the panelist asks "your emergency phase is phase A. A truck turns left through opposing westbound through traffic on a green. Was that a conscious decision?" This probe replaces Q20; ask one form, not both.

## 5. What the county requires while the train passes
- Question: "During the train, may Route 12 through traffic run, and which Foundry Street and left-turn movements does the county want red?" Or: "What does the crossing agreement actually require?"
- Tag: DESIGN-CHANGING
- Answer: The crossing agreement forbids showing green to any movement that leads onto the crossing while the gates are down. It requires the clearance green to begin within 10 seconds of the circuit signal (give fact 3's answer here as well) but does not say which movements lead onto the crossing, which movement the clearance green serves, or how long it runs.
- Effect: the candidate works out from the geometry that southbound is the movement to clear (it has crossed the tracks and queued at the stop line; the tail is on the crossing above eight) and that northbound, the eastbound left, and the westbound right (made from the through lane) lead into the gate, then decides what runs during the train. Whether the westbound through head, which also permits the right turn, counts as leading onto the crossing is the candidate's call; both answers are defensible if the cost is named (westbound Route 12 stopped for up to 3 minutes, versus right-turners held by the gate in the 60 m storage). Holding Foundry Street red on the rail signal reproduces 2 April.
- If the candidate never asks: the panelist asks "on the rail signal, which direction of Foundry Street goes green in your design, and for how long? Show me where the seven queued vehicles are at second 25." This probe replaces Q4; ask one form, not both.

## 6. What to do with a detector known to be failed
- Question: "When a detector has failed, what should its phase do: be skipped, be served every cycle, or something else?"
- Tag: DESIGN-CHANGING
- Answer: There is no county standard for what a phase does when its detector has failed; the present controller does nothing. Maintenance responds to an alarm within one business day. No alarm exists today.
- Effect: the candidate must choose a recall length (minimum, maximum, or by time of day) and must add an alarm. Any served-every-cycle choice is correct; skipping the phase reproduces 14 March. Q7 tests the choice.
- If the candidate never asks: the panelist says "the fault flag arrives at 07:41. What does your controller do at 07:42? What does it do at 07:50? Who knows the loop is broken?" This probe replaces Q7's opening; ask one form, not both.

## 7. How a shorted loop can be recognized
- Question: "The amplifier only flags open circuits. How would the controller ever know a loop is stuck on?"
- Tag: DESIGN-CHANGING (M2 refinement only; a 6a design that handles the fault flag is not deducted for lacking it)
- Answer: Only by time. No real vehicle occupies a loop continuously through more than one service of its phase. The county has no threshold on file.
- Effect: a per-detector continuous-occupancy timer (the reference uses 10 minutes; "three services of the phase without a gap" is a better-scaled version) that marks the detector failed; both failure modes then map to the same handling. The observable difference between a stuck-on loop and a recalled phase is only the alarm, which is the point. The panel introduces it in Q8.
- If the candidate never asks: the panelist says "the northbound loop shorts at noon. Describe the intersection at 12:30. Has anyone been told?"

## 8. What the queue looks like when the train has passed
- Question: "When the circuit clears, what is waiting, and does the county say where the controller should go next?"
- Tag: CANDIDATE'S DECISION
- Answer: After a 3-minute train at the afternoon peak, 8 to 12 southbound vehicles are released across the crossing in a platoon (the packet says they arrive at the stop line together), plus whatever queued northbound. The county has no rule on the resume phase.
- Effect: the exit from rail preemption should go to a phase the candidate names and can justify. The reference goes to phase C at maximum green rather than back to whatever phase was interrupted, because phase A has effectively been running the whole time. Next-in-sequence is acceptable if the cost is named.
- If the candidate never asks: the panelist asks "the circuit clears. Your controller goes to which phase, and why not to the one it interrupted 3 minutes ago?"

## 8a. Pedestrian press while phase A is resting
- Question: "If someone presses the Foundry Street button while phase A is resting in green, does WALK start at once or wait for the next phase A?"
- Tag: CANDIDATE'S DECISION
- Answer: No county rule; the present controller starts WALK at once if no conflicting call is waiting.
- Effect: either choice is acceptable. Starting at once means the ring's end rule for A must wait out a WALK that began mid-rest (up to 17 s added to the minor street's wait). Waiting means a pedestrian at a quiet hour can wait for a vehicle to arrive.
- If the candidate never asks: Q26 covers it.

## 9. Momentary loss of the emitter signal
- Question: "Does the receiver ever drop the emitter signal briefly while the truck is still approaching or in the intersection?"
- Tag: PANEL-INTRODUCED EDGE CASE
- Answer: Yes, for up to 1 second as the truck passes under the mast arm. The candidate cannot know this from the packet; the panelist supplies it in Q9.
- Effect: the emergency layer holds its request for about 2 seconds after the signal is lost before exiting; otherwise the controller starts a yellow on the truck's own lane while the truck is inside the intersection. An M2 refinement; the M1-sufficient design exits on loss and the candidate is expected to add the hold when the fact is introduced.

## 10. Leading or lagging left turn
- Question: "Does phase B run before or after phase A?"
- Tag: DISTRACTOR
- Answer: County standard is leading: the sequence is C, B, A.
- Why it does not change the design: the sequence is a configuration list the ring logic walks; no rule in the algorithm depends on which comes first. A candidate who spends more than a minute here has confused data with logic.

## 11. Whether a preemption may end a green before its minimum
- Question: "May a preemption end a phase before its minimum green has run, or does the minimum always apply?"
- Tag: DESIGN-CHANGING
- Answer: A preemption may end any green at once; the minimum greens bind normal phase changes only. The yellow and all-red still run in full.
- Effect: the design must have two different ways a phase ends: the normal termination rule (which honors minimum, extension, and pedestrian intervals) and a target change from the preemption layer (which honors only yellow, all-red, and pedestrian clearance). A design that applies the 30 s minimum under rail fails the budget: a circuit signal 2 seconds into phase A would start clearance at 34 s and end at 54 s, after the train at 50 s.
- If the candidate never asks: the panelist says "the circuit signals 2 seconds into phase A. Does your design wait out the 30 second minimum? Show me second 33." This probe replaces Q15; ask one form, not both.

## 12. Median refuge on Route 12
- Question: "Is there a median on Route 12 where a pedestrian could stop halfway?"
- Tag: DISTRACTOR
- Answer: No. Route 12 is 22 m curb to curb with no refuge.
- Why it does not change the design: if there were a refuge the clearance could be split into two halves and truncated at the midpoint; there is not, so the 18-second interval is indivisible.

## 13. A second train or a re-signal
- Question: "Can a second train follow closely, or can the circuit re-signal shortly after clearing?"
- Tag: DISTRACTOR
- Answer: Single track; trains are never less than 10 minutes apart. A stopped train that restarts can re-signal the circuit while the gates are still down.
- Why it does not change the design: a rail layer that deactivates on clear and re-enters clearance on any new signal handles this for free. A candidate who needs a special case for it has a design smell worth probing, but not a wrong design.

## 14. The cabinet conflict monitor
- Question: "What happens if the software ever commands two conflicting greens?"
- Tag: DISTRACTOR
- Answer: The cabinet has a hardware conflict monitor that forces all-flash and requires a technician reset.
- Why it does not change the design: it is the backstop, not the design. A candidate who relies on it has designed a controller that trips itself; the transition logic must never command conflicting greens in the first place.

## 15. Whether the daily traffic count matters
- Question: "Do I need the 18,400 vehicles per day for anything?"
- Tag: DISTRACTOR
- Answer: No. It was used to set phase A's 30-second minimum, which is already in the packet.
- Why it does not change the design: the algorithm consumes the timings, not the volumes.

## 16. Why phase A stayed held on 3 June
- Question: "On 3 June, why did phase A stay held after the circuit signaled: was the rail request lost, or was it received and outranked by the truck?"
- Tag: DESIGN-CHANGING
- Answer: The present controller accepts one preemption input at a time and discards a second while the first is active. The rail request was never registered.
- Effect: two requests must coexist in state, and a lower-priority request that arrives while a higher one is active must be held, not discarded, so it is served the moment the higher one exits; a single in_preemption flag reproduces the incident. This is the causality question the panel most wants to hear: it separates "which one wins" (fact 1) from "was the second one even kept".
- If the candidate never asks: the panelist says "trace 3 June on your design from second 14. Where is the rail request stored at second 15?"

## 17. Whether the yellow and all-red rule binds preemption
- Question: "The packet says every green ends with yellow and all-red, but on 19 May the controller changed without one. Is that rule a requirement for every change, including preemption, or a description of the normal sequencer?"
- Tag: DESIGN-CHANGING
- Answer: It is the county's requirement for every signal change. The present controller's emergency path writes outputs directly and bypasses the sequencer; that is the 19 May defect.
- Effect: yellow and all-red are enforced in one transition function that preemption entry and exit pass through. A design in which the preemption layer sets outputs reproduces 19 May.
- If the candidate never asks: "On 19 May, what does your design show eastbound at second 0, and which line makes it wait?"

## 18. A stuck push button
- Question: "Does a push button ever stick?"
- Tag: PANEL-INTRODUCED EDGE CASE
- Answer: Yes; a stuck button reports pressed continuously and the county has no detection.
- Effect: same shape as a stuck-on loop; a press that survives more than one service of its phase without release marks the button failed and alarms, and the candidate chooses whether the crossing is then served every cycle or not at all, naming the cost of each (Route 12 loses 17 s per cycle, or pedestrians lose the crossing until reset). Introduced in Q23 or Q26.

## Panelist script: numbers the grill introduces that are not in the packet

- Emitter dropout: up to 1 second under the mast arm (fact 9), used in Q9.
- 3 June truck arrival: any value from 20 to 30 seconds after the emitter; the reference walkthrough uses second 25.
- Q1 reversal: the emitter is lost 41 s after arrival (packet, 3 June); E exits at 41 (6a) or 43 (with a 2 s hold); clearance runs 47 to 67 or 49 to 69; either is after the train at 64.
- Q2 follow-up: the agreement's 10 s minus the 6 s entry leaves a 4 s floor.
- Q4 variant: "the stop line is moved 30 m north so the storage holds four vehicles."
- Q7 follow-up: 15:30 on a weekday, 220 southbound per hour (packet).
- Q14 variant: "Route 12's yellow is changed to 5 seconds"; rail entry from A becomes 7 s, clearance ends at 27.
- Q15 variant: "the circuit signals 2 seconds into phase A."
- Q16 variant: "the circuit gives 35 seconds of warning instead of 50."
- Q21: the southbound loop shorts at 21:30; describe 22:30; about 6 vehicles per hour overnight (packet).
- Q23 variant: "the track circuit input reads on permanently"; trains take at most 3 minutes, so 5 minutes of rail active is a fault.
- Q26 variant: "phase C went green with no pedestrian call; 3 seconds in, someone presses the Route 12 button; it is 21:40 and no more cars come up Foundry Street."
- Fire Station 4 makes about four runs a day (used only if a candidate asks how often an overlap happens; with 6 to 10 trains a day it is on the order of once a month).

## Questions a strong candidate asks in the first two minutes
1. "When a train and a fire truck overlap, which wins, and is that the county's decision or mine?" (surfaces 1)
2. "On 3 June, was the rail request dropped, or received and outranked? And would holding phase A have put a car on the tracks even with no truck?" (surfaces 16; the causality question)
3. "May a preemption cut a pedestrian clearance short, or a minimum green, and does the yellow and all-red rule bind preemption too? Is the answer different for the train and the truck?" (surfaces 2, 3, 11, and 17)
4. "What does the crossing agreement require while the train passes, and what does the fire truck need green?" (surfaces 4 and 5, including the 10 s start requirement)
5. "When a detector is failed, is there a rule for what its phase does, and does anyone get told?" (surfaces 6 and 7)
