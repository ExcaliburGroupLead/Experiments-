# Hidden information: Harlow County Paratransit Dispatch

Facts not in the packet. The panelist reveals each one only when asked a question that would surface it. Questions are phrased the way a candidate would ask them.

## The 3 to 5 questions a strong candidate asks in the first two minutes

1. "When a pickup window and an appointment time cannot both be met, which one governs?" (H1)
2. "Is a same-day request allowed to make a booked rider late, or is the booked rider's window and appointment untouchable?" (H3)
3. "How long does a driver wait before a rider is a no-show, and when does that clock start?" (H2, H7)
4. "Is the ride-time limit measured from actual boarding or from the start of the window?" (H4)
5. "When the driver takes the break, can there be riders on board, and is there a time band for it?" (H6)

A candidate who asks 1, 2 and 3 has surfaced every mechanic the reference solution depends on. A candidate who asks only about fleet cost, fuel, or the number of dispatchers has not read for constraints.

## Design-changing facts

### H1. Appointment time governs over the pickup window. DESIGN-CHANGING
Question: "In the 08:00 to 08:30 window with a 08:45 appointment 26 minutes away, which one is the real constraint?"
Answer: The appointment. County practice is that dispatch may move a rider's pickup window earlier by up to 60 minutes from the requested time at booking so that the appointment can be met. The booking system does not do this; the intake clerk is supposed to and often does not.
How it changes the design: the pickup stop's latest time is not the window end; it is min(window end, appointment minus direct travel minus boarding time). The system should compute this at intake and reject or flag bookings where the result is earlier than the window start. In the packet's example the latest feasible pickup is 08:17, not 08:30.
If the candidate never asks: the panelist will hand them the 08:00 to 08:30 / 08:45 booking and ask their pseudocode to schedule it, then ask why the design accepted a trip that cannot be on time.

### H2. No-show wait is 5 minutes. DESIGN-CHANGING
Question: "What is the rule for how long a driver waits at a no-show?"
Answer: County policy says 5 minutes. The 2 to 22 minute range in the packet exists because nothing enforces it and drivers decide on their own. The driver records the no-show on the tablet; the tablet does not currently check the time.
How it changes the design: the no-show deadline is a computed time per stop, the tablet should refuse a no-show entry before it, and forward propagation of the route must assume the full wait at every future pickup that has not yet been served (the pessimistic bound) or the zero wait (the optimistic bound). The choice is a design decision the candidate must make and defend.
If the candidate never asks: the panelist asks "your driver has been sitting at (2, 3) for 9 minutes; what does the system tell them to do, and what does that do to the next three stops?"

### H3. A same-day request may not push a booked rider outside their window or past their appointment. DESIGN-CHANGING
Question: "May a same-day insertion make an already-booked rider late?"
Answer: No. Booked riders' windows and appointment times are hard. A same-day request may use up slack in a route but may not create a violation. If no vehicle can take it without a violation, the request is declined or the rider is offered a later window. There is no written version of this rule; the dialysis incident is why a supervisor now says it out loud.
How it changes the design: same-day insertion is a feasibility check over every downstream stop of the candidate vehicle, not a check on the new trip alone. This is the fact that kills greedy nearest-vehicle assignment.
If the candidate never asks: the panelist runs the dialysis incident through the candidate's pseudocode step by step. If the design inserts the same-day trip ahead of the dialysis dropoff without checking the 08:30 deadline, that is a hard fail (see rubric).

### H4. Ride time is measured from boarding, not from window start. DESIGN-CHANGING
Question: "Is the ride-time limit measured from when the rider boards or from when the window opens?"
Answer: From boarding. The complaints that measured from window start were dismissed. Direct travel time for the limit is the grid estimate for the rider's own pickup-to-dropoff pair.
How it changes the design: the dropoff deadline for a rider is not a fixed number stored on the stop; it is planned boarding time plus the limit, and it shifts whenever the pickup is delayed. Forward propagation has to carry each on-board rider's boarding time and check it at their dropoff. A design that stores a static dropoff deadline computed overnight will produce false violations after every delay.
If the candidate never asks: the panelist asks "your rider's pickup slipped 15 minutes because of a no-show wait; is their dropoff deadline still the same number?"

### H5. A no-show on the outbound trip does not cancel the return trip. DESIGN-CHANGING
Question: "If the rider is a no-show in the morning, what happens to their afternoon return trip?"
Answer: Nothing automatic. The return trip stays scheduled unless the rider cancels it. About half of such return trips are also no-shows; the other half are riders who got to the appointment another way and still need the ride home. Dispatchers are supposed to phone the rider; they do it when they have time.
How it changes the design: the no-show transition must not cascade to linked trips. The system should flag the linked return as "outbound no-show" so a dispatcher can confirm it, and should treat its slack as at risk but not free.
If the candidate never asks: the panelist proposes "surely you cancel the return trip too" and sees whether the candidate accepts a rule that strands riders at clinics.

### H6. The break is 30 minutes, must start between 11:00 and 13:30, and the vehicle must be empty. DESIGN-CHANGING
Question: "When does the driver take the break, and can a rider be on board during it?"
Answer: The break must start between 11:00 and 13:30 and lasts 30 minutes. No rider may be on board. The driver takes it wherever the vehicle is; there is no requirement to return to the garage.
How it changes the design: the break is a stop in the route with a start window, 30 minutes of service time, zero travel, and a load constraint of zero. It participates in forward and backward propagation like any other stop. Insertions that place a dropoff after the break while the pickup is before it are infeasible.
If the candidate never asks: the panelist asks the candidate to insert a 12:40 pickup into a route whose driver has not yet had the break and watches whether the break exists in their model at all.

### H7. A vehicle may arrive before the window; the rider is not obliged to board before it opens. DESIGN-CHANGING
Question: "If the vehicle gets there early, does the rider have to come out?"
Answer: No. The vehicle waits. The rider may board early if they are ready, but the schedule cannot assume it. The no-show clock starts at the later of vehicle arrival and window start.
How it changes the design: planned service start at a pickup is max(arrival, window start). Early arrival is free slack for the vehicle, not a way to shorten the route. This is the line in the propagation code that most candidates get wrong by using arrival time directly.
If the candidate never asks: the panelist asks "your vehicle arrives at 07:20 for a 07:30 window; when does your code say it leaves?"

### H8. Vehicles go out of service mid-day about twice a week; riders on board are transferred at the roadside. DESIGN-CHANGING
Question: "When a vehicle breaks down, what happens to the riders already on it and to the rest of its route?"
Answer: Riders on board wait in the vehicle until another vehicle collects them at the roadside. All remaining stops on the route must be given to other vehicles. Lift van 9's fault is one such case; the dispatcher reassigned stops one at a time to the nearest vehicle.
How it changes the design: the out-of-service event produces a batch of trips to reinsert, some of which now have a pickup at the breakdown location, the original dropoff, the original deadlines, and a ride clock that is already running. The reinsertion must apply the same capability filter (wheelchair position) as any insertion. Wheelchair trips should be reinserted first because only 9 vehicles can take them.
If the candidate never asks: the panelist replays the van 9 incident and asks where in the candidate's pseudocode the wheelchair check lives for a reassignment, as opposed to a fresh booking.

### H9. Driver tablet events arrive with up to 2 minutes of delay; dispatchers may override any assignment. DESIGN-CHANGING
Question: "How reliable and how timely are the tablet events, and can a dispatcher override the system?"
Answer: Drivers tap arrived, boarded, dropped, and no-show, sometimes a minute or two after the fact, occasionally twice, occasionally out of order. The location feed is every 30 seconds and is reliable. Dispatchers can reassign any trip by hand and the system must accept it.
How it changes the design: state transitions must be idempotent (a duplicate boarded event is a no-op), out-of-order events need a rule (accept boarded without arrived and infer the arrival), and the periodic re-check should use vehicle location plus the last event, not the event alone. A manual override is an insertion with the vehicle fixed and the feasibility check still run so the dispatcher sees the consequences.
If the candidate never asks: the panelist sends a duplicate boarded event through the state table and asks what happens.

### H10. When delay forces a choice, appointment trips go ahead of return trips. DESIGN-CHANGING
Question: "If a vehicle is running late and cannot make both an appointment dropoff and a return pickup on time, which one gives way?"
Answer: There is no written rule. The dispatch supervisor's practice is that appointment dropoffs go first. Return riders who wait more than 60 minutes past their window at a medical facility generate complaints to the county board, so returns are not free to slip either.
How it changes the design: the re-check needs a priority order for which at-risk trip to move first and, when nothing can move, which lateness to accept. Appointment trips first, then return trips by how far past their window they would be. The 60-minute figure is a second, softer limit the candidate can expose as a knob.
If the candidate never asks: the panelist gives a late vehicle with one dialysis dropoff and one return pickup both at risk and asks the candidate's code to choose.

## Distractors

### H11. 40% of bookings are standing orders (same trip every week). DISTRACTOR
Question: "Are many of the bookings recurring?"
Answer: Yes, about 40%, mostly dialysis and day programs, entered once and generated nightly.
Why it does not change the design: they are ordinary booked trips by the time the 18:00 build runs. A candidate who builds a separate path for recurring trips has added complexity for nothing. It does suggest the overnight build could seed from yesterday's routes, which is an optimization, not a requirement.

### H12. Fare is a flat $3.50 paid on board. DISTRACTOR
Question: "Does the fare vary by distance or by rider type?"
Answer: No.
Why it does not change the design: no cost or revenue term depends on it.

### H13. Riders are not dropped more than 30 minutes before an appointment. DISTRACTOR
Question: "Is there an earliest allowed dropoff for an appointment?"
Answer: Riders prefer not to be dropped more than 30 minutes early, but there is no rule and no metric.
Why it does not change the design: the 30-minute pickup window already bounds how early the dropoff can happen. Adding an earliest-dropoff bound is harmless but unnecessary; a candidate who spends time on it has misjudged what matters.

### H14. Actual travel times differ from the grid estimate by up to 20% in either direction. DISTRACTOR
Question: "How accurate is the 30 mph estimate?"
Answer: Plus or minus 20% depending on time of day and the part of the county.
Why it does not change the design: the structure is unchanged. It argues for a padding factor on the estimate or a minimum slack buffer in the cost function, both of which are knobs the M2 answer exposes. A candidate who proposes building a routing engine has left the case.

### H15. The three dispatchers share one queue of same-day calls. DISTRACTOR
Question: "Do the dispatchers split the county between them?"
Answer: No. Any dispatcher takes any call.
Why it does not change the design: the system decides the vehicle; dispatchers relay. It matters only for the zone-based alternative, where each dispatcher could own a zone.
