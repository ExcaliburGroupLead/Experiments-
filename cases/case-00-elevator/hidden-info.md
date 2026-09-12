# Hidden information: Halvorsen Tower elevator dispatch

Facts the panelist holds and reveals only when asked. Each entry gives the question as a candidate would phrase it, the tag, the answer the panelist gives, how it changes the design, and (for design-changing facts) what the panelist does if the candidate never asks.

## Design-changing facts

### H1. A car may not change direction with passengers aboard

Question: "Can a car reverse direction while it has passengers on board, for example to pick up a call behind it?"

Answer: No. Outside of fire recall, a car with passengers aboard keeps its direction until every car call in that direction has been served. An empty car may reverse anywhere. The 17:05 incident violated this and produced the complaint.

Design change: the ETA for a call behind a loaded car must include finishing the current run first. The dispatcher must never issue a reversal command to a loaded car in normal service. The only reversal with passengers is the fire recall path, which is a different state.

If never asked: the panelist asks the candidate to compute the ETA of a car whose call is behind it, then asks whether car 1 at 17:05 would reverse under the candidate's design. A design that reverses is a hard fail (see rubric).

### H2. What clears a hall call when a full car arrives, and whether boarding is detectable

Question: "When a car that is already full stops at or passes a hall call, what clears the call? Can the controller tell whether anybody got on?"

Answer: Under the current controller, any car opening its doors in the call's direction clears the lamp, which is what happened at 08:41. The new controller owns the lamps and may define the rule. The controller cannot detect boarding except through a change in the load reading at door close.

Design change: a car at or above the full threshold should not stop for a hall call at all; the call stays registered and is reassigned to another car. If a car opens its doors at that floor for a car call while full, the lamp still should not clear, because nobody can board. Clearing must be tied to "a car with room opened in that direction," not to "a car opened."

If never asked: the panelist runs 08:41 through the candidate's design and asks what the lamp does and how long the people at floor 4 wait. A design in which the full car stops and clears the lamp is a hard fail.

### H3. Exact meaning of executive priority

Question: "The lease says an executive call is served 'with priority.' What does that mean in practice: a time target, a dedicated car, skipping people already aboard?"

Answer: The property manager's working definition: the executive call is answered within 60 seconds by a car that makes no hall-call stops on its way; passengers already aboard that car are delivered to their car-call floors first, because a car cannot carry people past their floor; once the executive boards, the executive's car call is served without intermediate stops. There is no dedicated car. The floor 18 key switch means a down trip (nearly always to the lobby); the security desk button means an up trip from the lobby to 18. There are three to five executive calls per day. The lease has no penalty clause and no stated time.

Design change: executive service is a per-car mode entered by the car the dispatcher chooses; the choice must weigh the time to unload passengers already aboard, so a nearly empty car far away often beats a full car nearby (car 4 at 08:50 with 11 passengers was the wrong choice). The car's pending hall assignments are released. Hall calls are still ignored en route.

If never asked: the panelist asks which car the candidate's design sends at 08:50 and what happens to the 11 passengers already aboard. A design that carries them past their floors, or that stops at hall calls en route, is marked down under algorithm correctness.

### H4. What happens to pending calls and passengers when a car leaves service

Question: "When a car is switched to maintenance, or it faults, what should happen to the hall calls assigned to it and to any passengers aboard?"

Answer: The machine-room key is an intent, not an emergency stop. The technician expects the car to stop accepting new work, deliver whoever is aboard to their car-call floors, and then go out of service wherever it becomes empty. Hall calls assigned to it must be released to the other cars immediately. A drive or door fault is different: the car stops at the nearest floor, opens its doors if it can, raises an alarm, and its calls are released immediately. Both the key switch and fault signals are available inputs.

Design change: two transitions, not one. Key switch produces a draining state that finishes car calls only; fault produces immediate out-of-service. Both release hall assignments at the moment of the transition, which is what did not happen at 08:20.

If never asked: the panelist replays 08:20 and asks where the two passengers end up and who serves floors 5, 7 and 11. A design that leaves those calls assigned to car 3 is a hard fail.

### H5. Calls are per-direction; there is no destination entry

Question: "Are hall calls only up and down, or is there any way to know a passenger's destination before they board, for example from the turnstiles?"

Answer: Per-direction only. The turnstile records a badge and a time, not a floor, and the only feed exposed to the controller is entries per minute. Destination dispatch would require replacing the hall fixtures at roughly $480,000 and is out of scope.

Design change: the dispatcher never knows how many people are behind a hall call or where they are going. The lobby up call at peak represents a queue of unknown size that re-registers as soon as it clears. The turnstile rate is useful only as a demand signal for detecting the morning peak. Any design that groups passengers by destination is not implementable here.

If never asked: the panelist asks how the design decides how many cars the lobby needs at 08:25, and whether the design assumes it knows destinations.

### H6. The load sensor reports weight, not a count, and the full threshold is a design choice

Question: "Does the load sensor give a passenger count or a weight? How often? Is the 'full' threshold fixed?"

Answer: It reports weight in kilograms, sampled continuously while the doors are open and once at door close. There is no count; the 12 passengers at 08:41 came from camera review. The only threshold in the current controller is the 110% overload door hold. The new controller chooses its own "full" threshold. In practice people stop boarding a visibly crowded car well before the rated load, so buildings set the bypass threshold between 60% and 80% of rated weight, per car, and tune it.

Design change: "full" is a per-car weight threshold, not "15 people." Car 5 has a different rated load. The dispatcher reasons in kilograms and treats the threshold as a knob with a known symptom on each side: too low and cars leave the lobby with space; too high and 08:41 recurs.

If never asked: the panelist waits for the candidate to write "if passengers >= 12" or similar and asks where the number comes from and what the sensor actually reports.

### H7. Mode precedence

Question: "If two modes are active at the same time, which wins? Specifically fire recall against independent service, and the maintenance key against everything else."

Answer: The property manager defers to the fire code and to the technician. Fire recall overrides independent service and executive service: car 5 not returning during the drill was a controller failure, not the plan. A car that is out of service (key switch and empty, or faulted) is not recalled; the technician is responsible for it and it may be physically isolated. A car that has the maintenance key turned but still has passengers aboard is recalled like any other car, and goes out of service once it has emptied at the recall floor. A car in independent service is not eligible for hall calls or executive calls. An executive call on a car that then gets the maintenance key is handed back to the dispatcher.

Design change: a single precedence function per car (out of service, then fire recall, then draining, then independent, then executive, then normal) instead of independent flags. Every transition out of normal releases the car's hall assignments.

If never asked: the panelist asks the candidate to show the state their design puts car 5 in when the alarm fires during independent service, and separately what happens to a car whose maintenance key is on when the alarm fires.

### H8. The recall floor depends on where the alarm originates

Question: "Is the recall floor always the lobby?"

Answer: The alarm panel reports the zone. If the alarm zone is the lobby, the alternate recall floor is 2. Otherwise it is 1.

Design change: the recall floor is a parameter carried by the fire event, not a constant, and the "moving away from the recall floor" test uses it.

If never asked: the panelist asks what the design does when the smoke detector that trips is the one in the lobby. A candidate who then says "I would make the recall floor an input" without being prompted further is fine.

### H9. Independent service and the hall lamps

Question: "When car 5 is in independent service and opens its doors on a floor with a lit hall call, does that clear the call? Do the other cars know?"

Answer: It must not clear the call. In independent service the attendant controls the doors and car calls; the car ignores hall calls, and the dispatcher must treat the car as absent for floors 3 through 11. Car 5 is in independent service roughly two hours per working day.

Design change: lamp clearing and hall assignment both key off the car's mode, not just its door state. Floors 3 through 11 lose one of four eligible cars for two hours a day and the dispatcher should degrade gracefully rather than assume five cars.

If never asked: the panelist asks whether the design's candidate set for a floor 7 call includes car 5 during a delivery, and what the lamp does when the attendant opens at 7.

### H10. Peak behavior should follow demand, not only the clock

Question: "Should the controller switch into peak behavior on a schedule, or detect it? What does the turnstile feed give?"

Answer: The manager wants behavior to follow demand because the intervals shift on Fridays, holidays and half days; the current fixed schedule has produced up-peak behavior in a near-empty building. The turnstile feed is entries per minute. A clock schedule is acceptable as a fallback when the feed is absent.

Design change: the traffic pattern is a group-level state with entry and exit thresholds and hysteresis, computed from turnstile rate and from the share of up versus down calls, with the clock as fallback. Parking and lobby policy are parameters of that state, not hard-coded to times.

If never asked: the panelist describes a holiday Monday at 08:30 with 40 people in the building and asks what the design's up-peak rule does to a down call at floor 9.

## Distractor facts

### H11. Is there a maximum wait after which a call is escalated?

Question: "Is there a rule for what happens when a call exceeds the standard?"

Answer: No rule beyond the 45 and 90 second standard. Why it does not change the design: the candidate must choose an aging rule anyway; the standard is the natural knee. The answer simply confirms the candidate owns the choice.

### H12. Can the controller shorten door holds or force the doors closed?

Question: "Can the controller cut the door hold or close on people at peak?"

Answer: Only within the stated limits; the light curtain is honored up to 30 seconds and then the doors close slowly with a buzzer. Why it does not change the design: dispatch cannot fix door dwell. It only means ETAs carry a variance the candidate should acknowledge, for example by using a nominal 12 seconds per stop or a measured average.

### H13. Can the controller limit how many people board at the lobby?

Question: "Can the system hold some capacity in a lobby car for a mid-floor call?"

Answer: No. The controller commands cars and doors, not people. A car leaving the lobby at peak will be as full as the people waiting make it. Why it does not change the design: it rules out a tempting idea, but the design already has to serve mid-floor up calls with cars that are not departing full from the lobby, which is what the ETA rule with a full-car exclusion does.

### H14. Are the cars physically identical, and does car 4 pass through floors 3 to 11?

Question: "Do all cars have the same speed and door timing? Is car 4 physically in the same shaft region as the others between floors 3 and 11?"

Answer: All five cars have the same speed and door timing; car 5 has wider doors but the same times. Car 4 travels through floors 3 to 11 at 2 seconds per floor; it simply cannot stop there. Why it does not change the design: the same timing constants apply to every car and the coverage set already handles car 4; the only effect is that car 4 is often the fastest car from the lobby to floors 12 and above because it makes no low-rise stops.

## Questions a strong candidate asks in the first two minutes

1. "Can a car reverse with passengers aboard, or only when empty?" (H1)
2. "What should happen to a hall call when a full car passes it, and what clears a lamp?" (H2)
3. "What does 'priority' mean for the executive call: a time target, a dedicated car, or something that overrides passengers already aboard?" (H3)
4. "When a car goes to maintenance or faults, what happens to its assigned calls and its passengers, and which mode wins when fire recall coincides with independent service or maintenance?" (H4, H7)
5. "Does the load sensor report weight or a count, and is the 'full' threshold mine to set?" (H6)
