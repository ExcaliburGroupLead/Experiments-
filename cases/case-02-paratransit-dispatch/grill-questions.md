# Grill questions: Harlow County Paratransit Dispatch

Each question cites the reference-solution section or state-table row it targets. Answer ladders follow ef-expectations.md: Weak is gut feel or restatement; A2 is a local reason; M1 is explicit reasoning, a named trade-off, a rejected alternative, and the assumption it rests on; M2 adds reframing, a knob, a second-order effect, and how they would find out they were wrong. Answers are written as spoken sentences.

Question types are marked: [CONSCIOUS] for "was that conscious or did it just feel right" (Q2, Q5, Q9, Q14), [BREAKS] for "what breaks if X is wrong" (Q6, Q7, Q8, Q16), [WRONG-PREMISE] for questions the candidate must push back on (Q11, Q12).

---

### Q1. Why cheapest insertion across every vehicle instead of the nearest vehicle with a free seat? (6.5)

Weak: "Nearest is the obvious choice for a same-day request; it gets there fastest." Or: "Cheapest insertion is what the textbook says."

A2: "Nearest vehicle is what caused the dialysis incident; van 7 was nearest but had a deadline behind it. So I check every vehicle."

M1: "Nearest optimizes one number, the deadhead to the new pickup, and ignores everything the vehicle has already promised. I replaced it with cheapest feasible insertion because the cost then includes the deadhead anyway, plus what the insertion does to the rest of the route. The trade-off is compute: I evaluate every position on every vehicle, which is about a million operations, which is fine at this scale. The alternative I rejected was nearest plus a one-stop lookahead, because the walkthrough shows the violation can be two stops away at P3. It rests on the assumption that booked riders' windows are hard; if the county lets them slip, nearest with a penalty might be acceptable."

M2: "Nearest treats the fleet as sixteen independent taxis; the packet's coverage incident is the same disease in a different place. Cheapest insertion treats the routes as a shared stock of slack that requests draw on. The knob is the slack weight; if I set it to zero I get pure travel minimization, which will over-pack routes, and I'd see it as a rising rate of re-check alerts in the afternoon. If I saw same-day acceptance fall below the current 61% with no lateness, I'd know the weight is too high. The second-order effect is that drivers get more mid-route changes, so the tablet update path has to be solid."

### Q2. [CONSCIOUS] You insert wheelchair trips first in the overnight build, then appointment trips, then returns. Was that ordering conscious, or did it just feel right? (6.6)

Weak: "It felt natural to do the hard ones first." Cannot say what "hard" means.

A2: "Wheelchair riders can only go on nine vehicles, so I placed them while there was room."

M1: "It was conscious, and it's a scarcity argument. Insertion order matters for a greedy build because early trips see empty routes. The scarcest resource is a wheelchair position: 18 positions across 9 vehicles for the whole county. Second scarcest is a hard deadline. Return trips have only a window, so they fit last. The trade-off is that a return trip in a remote corner might end up unplaced when an earlier wheelchair trip took the only nearby van; that shows up on the dispatcher list and I'd accept it for version one. The alternative is ordering by window start, which is what a FIFO instinct gives you, and it fills routes with easy morning trips and strands the afternoon wheelchair riders."

M2: "Yes, and I'd check it rather than trust it: run the build both ways on last month's bookings and count unplaced trips. If ordering by scarcity is right, the wheelchair-first build leaves fewer unplaced. The next refinement is a regret measure, insert the trip whose second-best option is worst, but that's a lot more code for a lightly loaded fleet. The thing to watch is that 40% of bookings are standing orders, so the same ordering produces the same routes every day, which is good for drivers and bad for discovering better routes; I'd reseed occasionally."

### Q3. Why is a rider's dropoff deadline not a fixed number you compute the night before? (6.2, A4)

Weak: "I do compute it the night before; appointment time minus nothing."

A2: "Because the appointment is fixed but the ride-time limit depends on when they boarded."

M1: "The deadline is the minimum of two things: the appointment, which is static, and boarding time plus max ride, which moves every time the pickup moves. If I froze it overnight, a 15-minute delay at pickup would produce a phantom ride-time violation at the dropoff and my re-check would start moving trips for no reason. So the forward pass carries each on-board rider's planned boarding time and checks the dropoff against it. The assumption is that ride time is measured from actual boarding, which I asked and confirmed; if the county measured from window start, the deadline would be static and I'd simplify."

M2: "The reason it matters is stability: a static deadline makes the re-check noisy in exactly the situations where the dispatcher is busiest. I'd also point out that measuring from boarding creates a perverse incentive: a late pickup buys the driver a longer allowed ride, so the on-time pickup metric is what keeps the ride-time rule honest. If riders' ride-time complaints kept rising while my metric said everything was fine, I'd look at whether late pickups were being used to absorb detours."

### Q4. Your propagation uses max(arrival, window start) as the service start. Why not just the arrival time? (6.2, H7)

Weak: "If we're early we just pick them up early."

A2: "The rider doesn't have to be ready before the window, so we might wait."

M1: "Two reasons. The rider isn't obliged to be at the door before the window, so planning on an early boarding would be planning on luck. And the no-show clock starts at the later of arrival and window start, so a driver who arrives at 07:20 for a 07:30 window can't call a no-show until 07:35. If I used arrival directly, every early vehicle would look like it had more slack than it does and the downstream stops would be planned too tight. The trade-off is that a rider who is ready early and boards early gives the vehicle free time that the plan didn't count on; the re-check picks that up as extra slack. It rests on H7; if the county required riders to be ready from the start of a 30-minute window I'd still use the max because the window start is that."

M2: "This line is where most dispatch systems quietly lie to themselves. I'd expose no parameter here, because it's a policy fact, but I would log the gap between planned start and actual boarding per stop. If early boardings are common in the morning, I'd let the overnight build plan on window start minus five minutes for standing-order riders who consistently board early, with the re-check as the safety net."

### Q5. [CONSCIOUS] You cap slack consumption at a 10-minute buffer per stop in the cost. Was 10 a conscious number? (6.4)

Weak: "Ten felt like a reasonable margin."

A2: "It's about the size of a no-show wait, five minutes, plus a bit."

M1: "The number itself is a starting point, but the structure was conscious. If I charged for all slack consumed, the system would refuse to use a route with an hour of slack because the insertion used forty minutes of it, which is exactly what the slack is for. If I charged nothing, I'd pack routes down to zero margin and every no-show wait would cascade. So I charge only for slack taken from below a buffer. Ten is the no-show wait plus a slow trip on the 30 mph estimate. The assumption is that the estimate is roughly right; the alternative is padding the travel time itself, which I rejected because it penalizes every stop equally rather than the stops that are actually tight."

M2: "I'd expose it and tune it from the re-check log. The symptom of B too small is alerts clustered in the afternoon when the morning's no-show waits have compounded. The symptom of B too large is same-day acceptance falling while on-time stays high. I'd also expect B to differ by vehicle type: a lift van does five-minute boardings, so a slow wheelchair boarding eats a bigger share of a ten-minute buffer. And there's a second-order effect: a high buffer makes the overnight build spread trips across more vehicles, which is the coverage incident's opposite, more coverage, more fuel."

### Q6. [BREAKS] What breaks if the 30 mph estimate is 20% optimistic across the whole county? (6.1, section 9)

Weak: "Then we'd be late sometimes."

A2: "Every planned time would be too early; I'd add a padding factor."

M1: "The feasibility check would say yes to insertions that are actually infeasible, so the re-check would fire constantly and start moving trips between vehicles, and the moves would themselves be planned with the same bad estimate. That's a feedback loop: bad estimates create delays, delays trigger moves, moves add deadhead computed with bad estimates. The fix is the TRAVEL_PAD knob, which I'd set from the ratio of actual to planned leg times in the location feed. The trade-off is that padding everything by 20% reduces same-day capacity by roughly that much. I'd rather pad and be honest than run tight and let the re-check do the work, because the re-check moves riders and riders notice."

M2: "I'd reframe: the risk isn't a uniform 20%, it's that the error is structured, by time of day and by area, and a uniform pad hides that. The location feed gives actual leg times for free, so I'd compute a pad per hour band, which is still one number per hour, not a routing engine. The thing to watch is that padding interacts with the ride-time rule: the direct time in the limit is the estimate, so padding travel without padding the limit tightens every share. I'd pad both or neither."

### Q7. [BREAKS] What breaks in your design if the county's real rule is that a same-day request may displace a booked rider? (6.7, A3)

Weak: "Then I'd let it displace them."

A2: "I'd remove the hard check and add a penalty for lateness instead."

M1: "The feasibility function is where the rule lives, so the code change is small: booked riders' windows go from hard constraints to a lateness cost. What breaks is the promise. Right now the design can tell a booked rider their window is real. Under displacement, the dialysis rider is late whenever a same-day request is worth more than her lateness, and someone has to set that price. The trade-off is same-day acceptance versus booked reliability, and the packet's own metric, 83% appointment dropoffs on time against a 95% target, tells me which way the county is already losing. So even if displacement were allowed I'd default the lateness cost high enough that it only happens with a dispatcher override."

M2: "I'd push on the premise: displacement is a policy choice with a budget behind it, the state funding agreement. A design that makes displacement easy will drift the county below 95% one same-day trip at a time, and nobody will see a single decision that did it. If the county insists, I'd make displacement explicit: the system proposes it, names the rider who gets late and by how much, and a dispatcher approves. That way the cost is visible in the log and I can show the board which same-day trips cost which appointments."

### Q8. [BREAKS] What breaks if the tablet sends a BOARDED event twice, or a DROPPED before a BOARDED? (6.8, state table idempotency)

Weak: "The driver would just tap it again correctly."

A2: "I ignore duplicates by checking the state first."

M1: "Each handler checks the current state before transitioning, so a second BOARDED is a no-op and doesn't double-count the seat. For out-of-order, I distinguish between events that imply their predecessor and events that don't: BOARDED without ARRIVED means the driver forgot to tap arrived, so I infer arrival at the same timestamp. DROPPED without BOARDED could be a missed tap or a wrong stop, so I bounce it to the tablet for confirmation rather than guess. The trade-off is driver friction on the second case, which I accept because a wrong DROPPED frees a seat that's still occupied. The assumption is events arrive within a couple of minutes; if the tablet can be offline for an hour I'd need to timestamp at the tablet and replay in order."

M2: "The principle is that the route is the source of truth and events are evidence, not commands. I'd add the location feed as a second witness: a BOARDED event when the vehicle is three miles from the stop is suspicious. The second-order effect of being strict is that drivers learn to tap in the right order, and the second-order effect of being lenient is that the data you use to tune the pad and the buffer is wrong. I'd rather be strict and measure the bounce rate."

### Q9. [CONSCIOUS] When the re-check finds a route at risk, you move return trips first and appointment trips last. Was that a conscious ordering? (6.9, A9)

Weak: "Returns are less important."

A2: "The supervisor said appointments come first, so I move the other ones."

M1: "Conscious, and it's two decisions. First, which trips are protected: appointment trips, because their deadline is a medical appointment and the packet's metric is 95% for them. Second, which to try moving first: the least protected, because moving a return trip off the late vehicle often restores the appointment trip without touching it. The trade-off is that return riders absorb the disruption, and I asked about that: returns at a clinic that slip more than an hour generate board complaints, so I carry a 60-minute soft limit on returns and the dispatcher sees it. The alternative was moving the trip that's latest first, which would sometimes move the dialysis rider to another vehicle mid-route and that's the rider you least want to hand off."

M2: "I'd reframe it as who bears the variance. Appointment trips have a hard edge; return trips have a soft edge; the system pushes variance onto the soft edge. That's correct until the soft edge is a person in a wheelchair sitting outside a clinic for an hour, so the 60-minute limit is the knob and the complaint log is how I'd know it's wrong. The thing I'd watch for is the archetype where the soft edge absorbs so much that returns become systematically late, riders stop booking returns and start booking them as fake appointments, and now every trip has a hard edge."

### Q10. Walk me through the dialysis incident with your pseudocode and tell me where the naive design and yours diverge. (7.1)

Weak: Recites the packet times without showing the propagation. Cannot say why van 7 has no feasible position.

A2: "My check would see the 09:10 dropoff is after 08:30 and reject van 7, then pick another vehicle." Does not enumerate the positions or notice the ride-time violation.

M1: "They diverge at the moment the same-day request is scored. The naive rule computes one number, six miles to the pickup, and stops. Mine tries every position pair on van 7: pickup-then-dropoff-before-D1 gives D1 at 09:10, fails on the appointment and on ride time, 76 against 40. Dropoff after D1 gets D1 to 08:28, which works, but pushes P3 to 09:32 against a 08:45 latest. Dropoff after D3 blows the same-day rider's own limit, 78 against 68. So van 7 is out, not because it was far but because its promises were tight. Van 3 at (14, 2) takes it with 24 minutes of added travel and the dialysis rider is dropped at 08:14."

M2: "The point I'd make is that the naive design had no way to be wrong loudly. It found a vehicle, so it succeeded by its own measure. The re-check is the part that would have caught it even if the insertion logic were bad: at 08:08 after boarding the second rider, propagation shows D1 at 09:10, the trip is at risk and can't move because R1 is on board, so the dispatcher gets an alert at 08:08 rather than a complaint at 09:10. I want both layers because the insertion logic depends on estimates and the re-check depends on events."

### Q11. [WRONG-PREMISE] Your design cancels the return trip when the outbound is a no-show, which seems efficient. How do you handle the rider who got to dialysis another way and still needs the ride home? (T8, A5)

Weak: Accepts the premise. "Yes, I cancel it; they'd have to call back."

A2: "Actually I don't cancel it, I just leave it." Cannot say why.

M1: "I don't cancel it, and that was on purpose. A no-show tells me the rider wasn't at the door at 07:35; it doesn't tell me where they are at 15:00. About half of those return trips are still wanted. So the no-show transition flags the linked return as OUTBOUND_NOSHOW and leaves it scheduled; a dispatcher confirms with the rider. The cost is that the other half of those returns waste a stop and a five-minute wait. The alternative, cancelling automatically, strands people at clinics, and I'd rather waste a stop than do that. It rests on the half-and-half figure from the panel."

M2: "I'd add that the flag has a use beyond the dispatcher: the re-check can treat OUTBOUND_NOSHOW returns as the first candidates to move or drop when a route is at risk, because their expected value is half a rider. That's a soft priority, not a cancellation. And if the county wanted to reduce the waste, the lever is the rider call, not the algorithm; I'd measure how many flagged returns get confirmed within an hour."

### Q12. [WRONG-PREMISE] Since your re-check runs every two minutes and rebuilds routes, isn't the plan changing under the drivers constantly? (6.9, section 5)

Weak: "Yes, but the tablet updates automatically so it's fine."

A2: "It doesn't rebuild, it only checks." Cannot say what it does when the check fails.

M1: "It doesn't rebuild anything. Every two minutes it re-propagates each route from the vehicle's current position, which is read-only. Only when a stop is projected late does it try to move one trip to another vehicle, cheapest insertion, and stops as soon as the route is feasible again. Routes change by insertion, removal, or one move, never by re-optimization. That's a deliberate trade: a 15-minute batch rebuild would find better routes and would also change what every driver sees four times an hour. I chose stability because drivers and riders both act on the plan."

M2: "The premise is worth naming because it's the design I rejected, and I can say what would make me switch. If the log showed that at-risk routes usually needed two or three moves to fix, single-move repair is too weak and a local rebuild of the affected vehicles is the next step. The observable is moves per at-risk event. And I'd add hysteresis: a stop that's projected one minute late shouldn't trigger a move because the estimate isn't that precise; I'd only act above a threshold, which is another use of the buffer B."

### Q13. Your capability filter for wheelchair riders is the first line of the feasibility function. Why a filter and not a cost term? (6.3, 7.3)

Weak: "Because a van without a lift can't take them." Restates the constraint.

A2: "A cost would still sometimes pick a standard van if it was cheap enough."

M1: "A cost term is for things you'd accept more of at a price. There's no price at which a standard van boards a wheelchair; the van 4 incident is what happens when the rule is applied by a person under time pressure. So it's a hard filter, and it runs before any arithmetic so the reassignment path after a breakdown can't skip it; the same function is called for overnight, same-day, breakdown, and override. The trade-off is none; the only alternative is a soft rule and the packet shows its failure mode."

M2: "The interesting part is the second constraint hiding behind it: a lift van with both positions occupied is a standard van for the next hour. That's why the filter is only the first line and the load check in propagation is the second. I'd also expose to dispatchers a count of free wheelchair positions by area over the next hour, because that's the resource that actually runs out, and the overnight build could keep one lift van lightly loaded per region. That's the zone idea applied only where the scarce resource is."

### Q14. [CONSCIOUS] You assume zero no-show wait when planning and the full five minutes once the driver is waiting. Was that split conscious? (6.2, 6.9, A2)

Weak: "I hadn't thought about the wait in the plan."

A2: "Five minutes at every stop would waste too much time, so I only count it when it happens."

M1: "Conscious. Planning the full wait at every pending pickup costs 5 minutes times about 26 pickups per route, over two hours a day per vehicle, to protect against a 6% event. Planning zero and catching it in the re-check costs a little slack when it happens. I chose the second because the re-check is already there and the buffer B carries roughly one no-show wait per stop. The trade-off is that two no-shows in a row on one route will exceed the buffer and trigger a move. The alternative I'd consider is planning the wait only for riders with a no-show history, which the booking system could carry."

M2: "I'd frame it as expected value versus variance. Zero-wait planning is right on average and wrong in the tail; the re-check is the tail handler. The knob is the fraction of the wait to plan for, from 0 to 1, and I'd set it from the observed no-show rate by rider, since 6% overall probably means 30% for a few riders and 1% for the rest. The second-order effect of planning the wait for known no-show riders is that their pickups get planned later in windows, which is fine, but their routes carry more slack that same-day requests can then consume, so the system self-corrects."

### Q15. Why do you decline a same-day request rather than ask a booked rider to move? (6.7)

Weak: "Booked riders booked first."

A2: "It's the rule the supervisor gave me."

M1: "Two reasons. First, the fairness rule the county actually runs on: booked riders have a promise, same-day riders have a request. Second, the mechanics: asking a booked rider to move means a phone call and a possible no, and the algorithm can't wait for that. So the system declines, offers the best near-miss window, and hands the dispatcher the option of a manual override that shows what it would break. The trade-off is that acceptance stays around where it is, maybe a bit higher because I search every vehicle rather than idle ones. The assumption is the H3 rule."

M2: "I'd distinguish declining from declining forever. The near-miss offer is the important part: most same-day riders want a ride today, not at 08:00 exactly, and the second-best insertion is often only 40 minutes later. I'd measure acceptance on the offer, not on the first ask. And I'd watch for the loop where riders learn that same-day requests get worse windows and start booking placeholder trips the day before and cancelling, which shows up as a rising late-cancel rate."

### Q16. [BREAKS] What breaks if a vehicle goes out of service with three riders on board, one of them in a wheelchair? (6.8, T12)

Weak: "Another vehicle picks them up."

A2: "I create new trips from the breakdown location and insert them."

M1: "The handler creates three transfer trips with pickup at the vehicle's location, the original dropoff and deadline, and the original boarding time so the ride clock keeps running; those clocks may already be half spent, which makes the transfers tight. They go into the batch with the pending pickups, wheelchair first. What breaks is that the wheelchair transfer needs a lift van with a free position that can reach the roadside in time, and there may be none; then the dispatcher gets an alert immediately, not after a wrong van arrives. The assumption is riders wait in the vehicle; if they're moved to a curb the pickup is still the same place."

M2: "I'd add that the ride-time rule is going to be broken for some of these riders no matter what, so the handler should mark those trips as exempt from the ride-time check rather than let the feasibility function reject every vehicle. That's a knob: which constraints relax under a breakdown. The second-order effect is that pulling two or three vehicles toward a breakdown creates a coverage hole somewhere else for half an hour, which is the 13:10 incident by another route; I'd accept it and watch the same-day decline rate in the following hour."

### Q17. How do you know the overnight build runs fast enough, and what did you give up to make it fast? (section 8)

Weak: "Computers are fast."

A2: "It's about 16 vehicles times positions squared, so it's fine."

M1: "Sixteen vehicles, up to about 55 stops per route, so around 1500 position pairs per vehicle, each checked with a 55-step propagation, is roughly 1.3 million operations per insertion and 385 insertions. Seconds, not minutes. What I gave up is optimality: greedy insertion in a fixed order can leave a trip unplaced that a better order would place. I accept that because the fleet is lightly loaded, about 26 trips per vehicle over 8.5 hours, and because the unplaced list is a dispatcher's morning task, not a rider's problem."

M2: "The number that would make me revisit is unplaced trips per night. If it's zero or one, greedy is right and an optimizer is a science project. If it's five, a one-swap improvement pass is a small addition. I would not reach for a full solver until I'd shown the swap pass wasn't enough, because every step up costs explainability, and the panel question 'why is Mrs. Jones on van 3' has to have an answer a dispatcher can give."

### Q18. Talk about this system in terms of stocks, flows, and delays. Where's the feedback loop that produced 83% on time? (section 9, 11)

Weak: Restates the metrics.

A2: "Same-day requests are added during the day and make things late."

M1: "The stock is slack in each route, minutes between planned start and latest start. Inflows are cancellations and early boardings; outflows are same-day insertions, no-show waits, and slow legs. The delay is that a same-day insertion at 07:53 doesn't show as lateness until 09:10, so nobody connects the two, and the dispatchers keep inserting because each one looked fine. That's a fixes-that-fail loop: accepting requests to hit the same-day number drains the slack that the appointment number depends on. The design's answer is to make slack visible in the cost and to re-check so that the delay between cause and effect shrinks from an hour to two minutes."

M2: "There's a second loop in the metric itself. On-time pickup is measured at arrival, so a driver who arrives on time and waits five minutes for a no-show is on time, and the downstream lateness is charged to someone else's stop. The 88% pickup figure is probably better than the system deserves and the 83% dropoff figure is where the truth lands. If I could change one thing in the county's measurement it would be to attribute downstream lateness to the decision that consumed the slack; the insertion log makes that possible."

### Q19. Where does the companion seat show up in your design, and what would you have done if you'd missed it? (section 3, 6.2)

Weak: "Companions are just another rider."

A2: "Seats per trip is 1 or 2, and the load check uses it."

M1: "It's the seats field on the trip, added and removed at pickup and dropoff in the propagation load check. If I'd missed it, a sedan with three seats would be planned with three riders and a companion and someone would be left at the curb. It's a small thing but it's the reason I keep the load check inside propagation rather than as a separate pre-check: every capacity fact goes through one line of code."

M2: "The general point is that the packet has three capacity facts, seats, wheelchair positions, and companions, and the wrong design handles them with three flags. Modeling every stop as a vector delta on a vector capacity means a fourth fact, say a service animal or an oversized chair, is a data change, not a code change."

### Q20. What did you deliberately leave out, and why? (section 9, 10)

Weak: "Nothing, I think it covers everything."

A2: "I left out traffic and real routing because we don't have the data."

M1: "Three things on purpose. Global re-optimization during the day, because stability for drivers and riders is worth more than the few minutes it would save. Zones, because the coverage incident is already handled by the cost function and zones add a balancing problem I have no data for. And a will-call return mechanic, because the same-day path covers it. Each one is a bounded addition if the county asks. What I did not leave out and would defend is the break as a stop; it's the thing most designs forget and it's why a 12:40 pickup on a route with no break yet is a trap."

M2: "I'd add what I'd leave out next if I had to cut: the slack term. Added travel alone with the hard feasibility check gets most of the value; the slack term is the refinement that keeps routes from being packed to zero margin. If the panel told me I had a week, I'd ship feasibility and travel cost, log slack, and add the term when the log showed over-packing."

### Q21. The tablet reports events up to two minutes late. How does that interact with your two-minute re-check? (6.9, H9)

Weak: "Two minutes isn't much."

A2: "I use the location feed too, so I'm not waiting on the tablet."

M1: "The re-check propagates from the location feed's position and the clock, not from the last tablet event, so a late ARRIVED doesn't make the vehicle look two minutes behind. But state transitions do wait for the tablet, so a rider who boarded at 08:00 is ON_BOARD in my model at 08:02, and for those two minutes the re-check thinks the vehicle is still at the pickup with the seat free. The consequence is a possible false at-risk flag for two minutes, and I handle it with a threshold: I only act on lateness above the buffer, not above zero. The alternative is inferring boarding from the vehicle leaving the stop, which I'd do as a fallback but not as the primary signal."

M2: "This is the reason to run the re-check on events as well as on the timer: the tablet event arrives, the state updates, and the re-check runs immediately, so a false flag lasts as long as the tablet delay and no longer. I'd instrument the gap between location-implied departure and tablet-reported boarding per driver; a driver with a consistent five-minute gap is the training problem, not the algorithm."

### Q22. A dispatcher overrides your assignment and puts a trip on a vehicle that your check says will be late. What does the system do? (section 5, 6.3)

Weak: "It shouldn't allow that."

A2: "It warns them and lets them do it."

M1: "It runs the same feasibility function with the vehicle fixed, shows the dispatcher exactly which downstream stops go late and by how much, and accepts the override with that report attached to the log. I chose not to block because the dispatcher may know something the system doesn't, a rider who called to say they're ready early, a road the estimate doesn't know. The trade-off is that a bad override reproduces the dialysis incident by hand; the log makes it attributable. Whether to block is a policy question and I'd put it to the county, not decide it in code."

M2: "The override log is the most valuable dataset the county will have, because it tells you what the dispatchers know that the model doesn't. If overrides cluster on one kind of trip or one area, that's a missing rule or a bad estimate, and the fix goes in the model. If they cluster on one dispatcher, that's a different conversation."

### Q23. Your walkthrough invents stop P3 on van 7's route. If P3 weren't there, could van 7 have taken the same-day rider? (7.1)

Weak: "No, van 7 was the wrong vehicle." Cannot recompute.

A2: "Maybe, if the dropoff came after the dialysis dropoff."

M1: "Yes. Pickup after P1, dropoff after D1: D1 at 08:28, under the 08:30 deadline by two minutes, R1's ride 34 against 40, and the same-day rider dropped at 08:56 with a 48-minute ride against 68. It's feasible but it's tight, two minutes of slack on a dialysis appointment, and the slack term in the cost would charge for that: slack at D1 drops from 16 to 2, so 8 minutes below the buffer, times 0.5, is 4 minutes of cost. Van 3 at 24 minutes of travel and no slack cost would still win if it existed; if it didn't, van 7 would take it and I'd accept that because the check passed. This is exactly what the slack term is for, and it's why I asked what else was on the route."

M2: "The number I'd want a dispatcher to see in that case is the two minutes. A feasible insertion that leaves a dialysis dropoff with two minutes of slack is a decision, not a calculation, and I'd surface anything under the buffer for a dispatcher's eyes on appointment trips only. That's a small UI rule that keeps the algorithm's honesty visible."

### Q24. If you were wrong about the five-minute no-show wait, how would you find out, and what would change? (T6, T8, A2)

Weak: "I'd ask the county."

A2: "I'd see drivers waiting longer in the location data."

M1: "Two signals. The tablet rejects no-show entries before the deadline and logs the rejection; if drivers are hitting the button at three minutes and being rejected, the rule is stricter than practice. And the location feed shows dwell at each stop; if drivers sit for twelve minutes and then board, the rider population needs more than five. What would change is one knob, NOSHOW_WAIT, and its knock-on into the buffer B, which I sized as one wait plus a slow leg. Nothing structural changes, which is the point of making the wait a parameter rather than a constant."

M2: "I'd expect the answer to differ by rider, not by county. A five-minute rule for a rider at a private home and a five-minute rule at a hospital main entrance are different things. So the finding-out is a distribution of boarding delay by pickup address type, and the change might be a per-address-type wait. The second-order effect of a longer wait is fewer no-shows and more slack consumed, which is the same trade as everything else in this design."

### Q25. Why an event-driven design at all? The county builds the schedule once a night; why not just a nightly batch and a phone? (section 5)

Weak: "Real-time is better."

A2: "Because same-day requests and cancellations arrive during the day."

M1: "Because the packet's three incidents all happened during the day: a same-day insertion at 07:53, a breakdown at 10:40, a request at 13:20. A nightly batch gives the dispatchers a plan and nothing to reason with when it changes. The event-driven part is small: five tablet events, cancellations, breakdowns, and a timer, each of which changes a route and re-propagates it. The trade-off is that I now have to handle events that are late, duplicated, or out of order, and I've accepted that cost because the alternative is the whiteboard the county already has. The design still has a batch at 18:00; the day is incremental on top of it."

M2: "I'd say the real question is where the boundary of the system sits. The nightly plan is a decision made with full information and no urgency; the daytime events are decisions made with partial information under time pressure. Keeping them in one model with one feasibility function means the daytime decisions are as principled as the nightly one, just faster. The place I'd worry is the dispatcher: an event-driven system that alerts too often trains dispatchers to ignore alerts, so the threshold on the re-check is a human factor, not a tuning detail."
