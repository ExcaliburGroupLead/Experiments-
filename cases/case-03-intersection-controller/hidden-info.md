# Hidden information: Route 12 at Foundry Street

Facts the packet does not contain. The panelist reveals each only when asked a question that would surface it. Tags: DESIGN-CHANGING (the design must differ once this is known) or DISTRACTOR (a reasonable question whose answer should not change the design).

## 1. Precedence between rail and emergency preemption
- Question: "If a train and a fire truck ask for preemption at the same time, which one wins? Is there a county policy or is that mine to decide?"
- Tag: DESIGN-CHANGING
- Answer: County policy, written into the crossing agreement with the railroad, is that rail preemption takes precedence over every other input. The fire department's own operating procedure requires trucks to approach any signal at a speed from which they can stop unless the signal is showing green to them.
- Effect: the preemption layer needs an ordered precedence table (rail, then emergency, then normal), and a lower-priority request that arrives while a higher one is active must be held, not discarded, so it is served the moment the higher one exits.
- If the candidate never asks: the panelist runs the 3 June incident and asks "in your design, which input wins at second 14, and what is the reason other than that trains are heavier?" A candidate with no precedence rule, or with "whichever came first", is asked to trace the timeline to the gates reaching horizontal.

## 2. Whether emergency preemption may cut a pedestrian clearance short
- Question: "Is the controller allowed to end a flashing DON'T WALK early for a fire truck?"
- Tag: DESIGN-CHANGING
- Answer: No. County practice is that no vehicle preemption shortens a pedestrian clearance. The fire department has accepted that a truck may meet a red for up to about 25 seconds at this intersection because of it.
- Effect: pedestrian clearance is a constraint enforced inside the transition logic, not a phase that a preemption can override; the emergency target phase is reached only after the flashing interval completes plus yellow plus all-red.
- If the candidate never asks: the panelist says "the 19 May request came 9 seconds into the flashing interval; suppose it had come at the start of WALK instead. Walk me through the seconds until the truck has green. Who decided the truck can wait that long?"

## 3. Whether rail preemption may cut a pedestrian clearance short
- Question: "Same question for the train: may the track clearance green start before a pedestrian clearance has finished?"
- Tag: DESIGN-CHANGING
- Answer: Yes. The crossing agreement requires the track clearance green to begin no later than 10 seconds after the circuit signal, which cannot be met if a 10-second flashing interval on the Foundry Street crossing plus yellow plus all-red must run first (16 seconds).
- Effect: the transition logic has exactly one truncation exception, and it applies only when the requested target comes from the rail layer. Without the exception, track clearance starting at 16 seconds ends at 36 seconds, after the gates are horizontal at 33 seconds.
- If the candidate never asks: the panelist gives "circuit signal arrives 1 second into the flashing DON'T WALK on the Foundry Street crossing" and asks for the timeline against the gates. Then: "which interval did you choose to cut, and why that one?"

## 4. Which movements the fire truck needs green
- Question: "What should be green for the truck? The receiver can't tell whether it is going straight or turning left."
- Tag: DESIGN-CHANGING
- Answer: The fire department wants eastbound through and eastbound left green and westbound stopped. About a third of runs turn left toward the hospital on Foundry Street, and the receiver cannot distinguish them.
- Effect: the emergency target is a phase that does not exist in the normal sequence (eastbound through plus eastbound left). Entering it from phase A changes only the westbound through movement; entering it from phase C changes everything. Exiting it must go through a normal safe transition like any other phase.
- If the candidate never asks: the panelist asks "your emergency phase is phase A. A truck turns left through opposing westbound traffic on a green. Was that a conscious decision?"

## 5. Which movements to clear and which to hold during the train
- Question: "Which vehicles are the ones ending up on the tracks, and which movements does the county want stopped while the train is passing?"
- Tag: DESIGN-CHANGING
- Answer: The vehicles at risk are southbound: they cross the tracks, then queue at the Foundry Street stop line, and when the queue exceeds eight the tail is on the crossing. Track clearance therefore means southbound Foundry Street green with everything else red. While the train passes, northbound Foundry Street and the eastbound left turn (both head into the lowered gate) must be red; Route 12 through traffic may run; westbound right-turners heading north are tolerated because the 60 m storage holds them.
- Effect: defines two rail-owned phases: track clearance (southbound only, 20 seconds) and dwell (Route 12 through, left turns red) that the rail layer requests in sequence. A candidate who holds Foundry Street red on the rail signal has reproduced the 2 April incident.
- If the candidate never asks: the panelist asks "on the rail signal, which direction of Foundry Street goes green in your design, and for how long? Show me where the seven queued vehicles are at second 25."

## 6. What to do with a detector known to be failed
- Question: "When a detector has failed, what should its phase do: be skipped, be served every cycle, or something else?"
- Tag: DESIGN-CHANGING
- Answer: County maintenance standard: a phase whose detector has failed is placed on recall, meaning it is called every cycle and runs to its maximum green, and an alarm is sent to the maintenance desk, which responds within one business day.
- Effect: a failed detector is treated as constant occupancy (call always present, extension always satisfied) plus an alarm. Skipping the phase reproduces 14 March. Serving it at minimum green only under-serves the afternoon queue.
- If the candidate never asks: the panelist says "the fault flag arrives at 07:41. What does your controller do at 07:42? What does it do at 07:50? Who knows the loop is broken?"

## 7. How a shorted loop can be recognized
- Question: "The amplifier only flags open circuits. How would the controller ever know a loop is stuck on?"
- Tag: DESIGN-CHANGING
- Answer: Only by time. No real vehicle occupies a loop continuously through more than one service of its phase. The county's threshold is 10 minutes of unbroken occupancy.
- Effect: a per-detector continuous-occupancy timer that marks the detector failed at 10 minutes; both failure modes then map to the same handling (recall plus alarm). The observable difference between a stuck-on loop and a recalled phase is only the alarm, which is the point.
- If the candidate never asks: the panelist says "the northbound loop shorts at noon. Describe the intersection at 12:30. Has anyone been told?"

## 8. What the queue looks like when the train has passed
- Question: "When the circuit clears, what is waiting, and does the county say where the controller should go next?"
- Tag: DESIGN-CHANGING
- Answer: After a 3-minute train, 15 to 25 southbound vehicles are released across the crossing in a platoon, and northbound has been red for the whole train. The county has no rule on the resume phase.
- Effect: the exit from rail preemption should go to phase C at maximum green rather than back to whatever phase was interrupted, because phase A has effectively been running the whole time. The same reasoning applies after emergency preemption.
- If the candidate never asks: the panelist asks "the circuit clears. Your controller goes to which phase, and why not to the one it interrupted 3 minutes ago?"

## 9. Momentary loss of the emitter signal
- Question: "Does the receiver ever drop the emitter signal briefly while the truck is still approaching or in the intersection?"
- Tag: DESIGN-CHANGING
- Answer: Yes, for up to 1 second as the truck passes under the mast arm.
- Effect: the emergency layer must hold its request for about 2 seconds after the signal is lost before exiting; otherwise the controller starts a yellow on the truck's own lane while the truck is inside the intersection.
- If the candidate never asks: the panelist says "the signal drops for 0.8 seconds at second 22 and returns. What does your controller do during those 0.8 seconds?"

## 10. Leading or lagging left turn
- Question: "Does phase B run before or after phase A?"
- Tag: DISTRACTOR
- Answer: County standard is leading: the sequence is C, B, A.
- Why it does not change the design: the sequence is a configuration list the ring logic walks; no rule in the algorithm depends on which comes first. A candidate who spends more than a minute here has confused data with logic.

## 11. Preemption during flashing operation
- Question: "What if a train or a truck comes between 23:00 and 05:00?"
- Tag: DISTRACTOR
- Answer: County practice is that flashing operation is not interrupted. Foundry Street drivers already stop at the flashing red, volumes are 6 per hour, and the truck proceeds on flashing yellow.
- Why it does not change the design: it removes a branch rather than adding one. The only consequences are that entry to flash at 23:00 waits for an active preemption to finish, and a request still present at 05:00 is served on exit through the normal priority logic.

## 12. Median refuge on Route 12
- Question: "Is there a median on Route 12 where a pedestrian could stop halfway?"
- Tag: DISTRACTOR
- Answer: No. Route 12 is 22 m curb to curb with no refuge.
- Why it does not change the design: if there were a refuge the clearance could be split into two halves and truncated at the midpoint; there is not, so the 18-second interval is indivisible.

## 13. A second train or a re-signal
- Question: "Can a second train follow closely, or can the circuit re-signal shortly after clearing?"
- Tag: DISTRACTOR
- Answer: Single track; trains are never less than 10 minutes apart. A stopped train that restarts can re-signal the circuit while the gates are still down.
- Why it does not change the design: a rail layer whose stage resets to track clearance on any new circuit signal handles this for free. A candidate who needs a special case for it has a design smell worth probing, but not a wrong design.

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

## Questions a strong candidate asks in the first two minutes
1. "When a train and a fire truck overlap, which wins, and is that the county's decision or mine?" (surfaces 1)
2. "May a preemption cut a pedestrian clearance short, and is the answer different for the train and the truck?" (surfaces 2 and 3)
3. "On the rail signal, which vehicles are on the tracks and which movements need to be green or red during the train? And what does the fire truck need green?" (surfaces 4 and 5)
4. "When a detector is failed, what should its phase do, and how would I detect a stuck-on loop?" (surfaces 6 and 7)
5. "When a preemption ends, is there a rule about which phase runs next?" (surfaces 8)
