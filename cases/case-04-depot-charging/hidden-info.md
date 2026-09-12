# Hidden information: Harrow Street Depot overnight charging

Facts the packet does not state. The panelist gives each one only when asked a question that would surface it. "If the candidate never asks" says what the panelist does with the fact in the grill.

## Design-changing facts

### H1. The 300 kW limit is contractual, not physical
- Question: "Is 300 kW a breaker that trips, or a number in a contract? The March incident recorded 536 kW, so something let that through."
- Tag: DESIGN-CHANGING
- Answer: The 300 kW is the contracted maximum demand in the utility agreement. The service entrance and main breaker are rated 600 kW. Nothing trips above 300 kW. Draw above 300 kW is billed through the demand charge like any other draw, and each month above 300 kW counts as a contract breach; three breaches in twelve months oblige the depot to pay for a supply upgrade.
- Effect: the scheduler is the only thing that enforces the limit. The plugs will happily draw 560 kW. A design that assumes the hardware protects it has no enforcement at all. The candidate must treat 300 kW as a hard cap inside the allocator and set a lower target for the demand charge.
- If never asked: the panelist asks "on 12 March the meter read 536 kW against a 300 kW limit; where in your design is the line that makes that impossible tomorrow?"

### H2. The attendant can move vans; drivers cannot be asked to
- Question: "Who can move a van from one space to another after the driver leaves, and how long does a move take?"
- Tag: DESIGN-CHANGING
- Answer: Drivers leave at end of shift and are not on call. The attendant holds keys to every van and can unplug a van, drive it to another space, and plug in a different van. A move takes about 5 minutes. The attendant has other duties (gate, tire checks, incoming drivers) and can do at most about 8 moves per hour. Today nobody tells the attendant which van to move, so no moves happen.
- Effect: plug assignment becomes a schedulable resource. The design must produce move requests for the attendant (which van off, which van on, which plug) and must assume a delay and a throughput limit. Without this fact, 20 of 48 vans can never charge and the 14 April and 3 May incidents cannot be fixed.
- If never asked: the panelist asks "van 41 is in a space with no plug and van 08 is sitting at 100 percent on F3; in your design, what happens, and who does it?"

### H3. Routes are published at 20:00; yesterday's route is a usable estimate
- Question: "What time in the evening are routes published, and what does the system know about a van's need before that?"
- Tag: DESIGN-CHANGING
- Answer: The routing system publishes at 20:00. About 85 percent of vans run the same route as the previous day, so the previous day's route (departure time and energy estimate) is a reasonable provisional target. The remaining changes at 20:00 are within 10 kWh of the previous day in most cases.
- Effect: a van returning at 15:30 has no route for four and a half hours. The design needs a provisional target (previous day's route, or a default such as 80 percent) and must recompute when the real route arrives at 20:00. The 19 May incident is the extreme version of the same event: target changes after the van has stopped charging.
- If never asked: the panelist asks "a van plugs in at 16:10; what target does your scheduler use, and what happens at 20:00 when the route says something different?"

### H4. The departure rule is a policy; the dispatcher decides at 04:30 and wants shortfalls known by 04:00
- Question: "The packet says a van does not depart below its estimate plus reserve, and then three vans did. Is that rule enforced, and what happens when not every van can meet it?"
- Tag: DESIGN-CHANGING
- Answer: The rule is a policy, not a lock. The dispatcher reviews the fleet at 04:30 and can hold a van, swap routes between vans, or shorten a route by dropping stops. The dispatcher would like to know by 04:00 which vans will not reach target and by how much. When not everyone can be served, operations prefers to concentrate the shortfall on as few vans as possible (one van short by 30 kWh gets a shorter route or is held; three vans short by 10 kWh each is three vans that might be towed).
- Effect: the design needs a projection step that reports expected state of charge at departure for every van by 04:00, and an explicit rule for who goes short when the night is infeasible. Spreading power evenly is the wrong answer; the design should pick victims deliberately and say so.
- If never asked: the panelist asks "it is 02:00, the cap is binding, and by your own projection two vans will not make target; which two, and how did the algorithm decide that?"

### H5. Missed route and tow costs, for ordering the objectives
- Question: "What does a missed departure cost, and what does a tow cost? I need to know how those compare to the demand charge."
- Tag: DESIGN-CHANGING
- Answer: A route that does not run is covered by an outsourced carrier at about $1,200. A tow costs $1,400 plus the remainder of the route outsourced. The demand charge is $24 per kW per month. The tariff difference is $0.16 per kWh.
- Effect: this fixes the priority order of the objectives: a missed departure (about $1,200 each) outranks a demand-cap increase (40 kW is $960, once per month), which outranks charging in the expensive window (a full 36 kWh van charged at peak costs $5.76 extra). The design should therefore spend expensive energy before it raises the demand cap, and raise the demand cap before it lets a van miss departure.
- If never asked: the panelist asks "at 03:00 one van will be 20 kWh short unless you exceed your demand target by 40 kW for one hour; do you, and what number is that decision based on?"

### H6. Departures can slip up to 30 minutes
- Question: "Is the departure time a hard deadline, or can a van leave a little late?"
- Tag: DESIGN-CHANGING
- Answer: A departure can slip by up to 30 minutes without dropping stops. Beyond 30 minutes the dispatcher drops stops from the end of the route.
- Effect: the deadline has a soft extension. The 05:30 route change on van 26 becomes feasible on a fast plug with a 0 to 10 minute slip, which the system should offer as an option rather than reporting failure. It also gives the 04:00 report a second lever besides route swaps.
- If never asked: the panelist asks "van 26 needs 28 more kWh at 05:30 for a 06:30 departure; walk me through what your system says and to whom."

### H7. Fourteen vans do not resume after a pause without re-plugging
- Question: "If I set a plug to 0 kW and later back to full, does every van resume charging?"
- Tag: DESIGN-CHANGING
- Answer: 34 vans resume within a minute. The 14 vans of the 2021 model (ids 01 to 14) go to sleep after a set-point of 0 kW and do not resume until physically unplugged and re-plugged.
- Effect: pausing is not free for those 14 vans. The design either never pauses them (once started, they run to target), or treats a pause as a move request for the attendant. The simplest defensible rule: start a 2021 van only when the allocator can commit its full run, and give a started 2021 van priority over the cap ordering so it is never the one paused.
- If never asked: the panelist asks "at 02:00 your allocator drops van 07 from 12 kW to 0 to make room; at 03:00 it sets it back to 12 kW; what does the plug report at 03:01?"

### H8. Base load on the meter
- Question: "Does anything other than the plugs draw on the same meter?"
- Tag: DESIGN-CHANGING (small)
- Answer: Lighting and the office draw a steady 10 kW overnight.
- Effect: the allocator's budget is the cap minus 10 kW. A design that allocates the full 240 or 300 kW to plugs overshoots by 10 kW every slot, which at $24 per kW is $240 per month, and a 300 kW plan breaches the contract.
- If never asked: the panelist does not raise it unless the candidate claims to hit exactly 300 kW, in which case: "the meter reads 310; why?"

### H9. Plug faults
- Question: "How often do plugs fault, and what does the system see when they do?"
- Tag: DESIGN-CHANGING
- Answer: About one fault per week. The plug reports state fault and stops delivering; the van stays connected and reports no further state of charge. The attendant can reset most faults in 5 minutes if asked.
- Effect: a fault is an event that removes a plug from the pool and puts its van back into the set of vans needing a plug. The design's event list must include it, and the move-request logic must handle "van is connected but the plug is dead" as equivalent to unplugged.
- If never asked: the panelist asks "plug S12 faults at 01:30 with van 22 at 30 kWh; what happens?"

## Distractor facts

### H10. Demand charge windows are clock-aligned quarter hours
- Question: "Are the 15-minute demand windows aligned to the clock?"
- Tag: DISTRACTOR
- Answer: Yes, 00:00, 00:15, and so on.
- Why it does not change the design: the allocator caps instantaneous draw in every interval, so the average in any window is under the cap regardless of alignment. Aligning the tick to the clock is sensible but is not a design decision.

### H11. Route energy estimate accuracy
- Question: "How accurate is the route energy estimate?"
- Tag: DISTRACTOR
- Answer: Within 8 kWh in nine cases out of ten. The 12 kWh reserve exists for this reason. Estimates run about 15 percent low in January and February because of cabin heating.
- Why it does not change the design: the reserve absorbs it. A candidate who wants a seasonal reserve is welcome to expose it as a parameter, but the algorithm is unchanged.

### H12. Battery sizes
- Question: "Do all vans have 80 kWh batteries?"
- Tag: DISTRACTOR
- Answer: Yes, all 48.
- Why it does not change the design: per-van capacity would be a field, not a logic change, and here it is constant anyway.

### H13. State of charge of unplugged vans
- Question: "How does the system know the state of charge of a van that is not on a plug?"
- Tag: DISTRACTOR
- Answer: Telematics reports it at return. A parked van does not consume energy.
- Why it does not change the design: the value at return is the value at plug-in.

### H14. Fast plug pairs
- Question: "Do the fast plugs share a power cabinet, so that two plugs in a pair cannot both deliver 40 kW?"
- Tag: DISTRACTOR
- Answer: No. Each fast plug delivers 40 kW independently.
- Why it does not change the design: no extra constraint.

### H15. Space layout
- Question: "Are the plugged spaces near the gate, and does that affect which spaces drivers take?"
- Tag: DISTRACTOR
- Answer: The 28 plugged spaces are in two rows nearest the gate. Drivers take them first when free.
- Why it does not change the design: the scheduler does not control where drivers park; it controls what the attendant does afterward.

## Questions a strong candidate asks in the first two minutes

1. "Is 300 kW a physical limit or a contract number, and what actually happens above it? The March reading of 536 says nothing stopped it." (H1)
2. "Who can move a van between spaces after the driver goes home, and how long does one move take?" (H2)
3. "When exactly are next-day routes published, and how often does a van keep yesterday's route?" (H3)
4. "When not every van can meet its target, who decides what happens, by what time do they need to know, and would they rather have one van badly short or several a little short?" (H4)
5. "What does a missed departure cost against the demand charge? I want to order the objectives before I design." (H5)

A candidate who asks the first four is set up to build the right design. A candidate who asks only about numbers already in the packet (battery size, plug counts) has not found the gaps.
