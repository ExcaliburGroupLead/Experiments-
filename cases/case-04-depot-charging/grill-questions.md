# Grill questions: Harrow Street Depot overnight charging

Each question names the decision point in reference-solution.md it targets (pseudocode line numbers in section 6, or a row of the state table in section 4). Answers are written as the candidate would say them. The candidate's design need not match the reference; the ladder describes the quality of reasoning, not agreement.

Marked questions: [CONSCIOUS] is a "was that conscious or did it just feel right" question. [BREAKS] is a "what breaks if X is wrong" question. [WRONG PREMISE] is a question whose premise misreads the design and must be pushed back on.

---

### Q1. You order plugs by the least slack anywhere in the plug's chain, not by the van on the plug. Why? (lines 15 to 21)

- Weak: "The van on the plug is the one charging, so I looked at its deadline. The queue is for later."
- M1: "The plug is the scarce thing, not the van. If I score the plug by its current van, a van with a late departure can sit on a fast plug for an hour while the van waiting behind it has an early departure and no other way to charge. So the plug's score is the tightest van in its line, including the moves in between. The trade-off is that I am now charging a relaxed van early to free the plug, which can push a genuinely tight van on another plug back a slot. It rests on the assumption that the attendant actually does the move within 15 minutes."
- M2: "Same as above, and it also means the score is only as good as the queue assignment underneath it. If assign_seekers puts a van in the wrong line, the urgency is wrong too, so those two functions have to be reviewed together. The knob is MOVE; if the attendant is slower than 15 minutes I would see it as vans finishing after their projected time even though they got the power they asked for, and I would log request-to-connect latency to catch it."

### Q2. Least slack first. Not earliest departure, not largest deficit. Why that key? (line 44)

- Weak: "Earliest deadline is the standard thing, but I added the charge time so it's a bit smarter."
- M1: "Earliest departure ignores how long the charge takes: van B needs 320 minutes on a 12 kW plug and departs at 05:00, and a van departing 04:45 needing 20 minutes is ahead of it on pure deadline, which is backwards. Largest deficit ignores departure entirely and starves a small-need early van when the cap binds late. Slack is deadline minus time to finish, so it captures both. The alternative I rejected is a weighted score of the two, because I could not justify the weights. Slack rests on the charge-time estimate being right, which depends on the plug rate and the knee."
- M2: "Least slack first is the least-laxity scheduling rule, and its known weakness under a hard budget is that it rotates power among many jobs and finishes them all late together, which leaves no room for a surprise at 03:00. So I would add a secondary rule once every chain has an hour of slack: finish the chain closest to done, which also frees plugs and cuts attendant moves. The symptom of mis-tuning is a lot of chains finishing in the last hour of the window."

### Q3. [CONSCIOUS] Fifteen-minute slots. Was that conscious or did it just feel right? (Constants; line 83)

- Weak: "It felt like a reasonable interval. Every minute seemed too often."
- M1: "It was conscious: the demand charge is measured on 15-minute averages, so if my cap holds inside every 15-minute window the bill is bounded by the cap. I aligned the tick to the clock quarter-hours for the same reason. Between ticks, events still re-run the plan, so I am not stuck for 15 minutes when a van plugs in. The cost is that projections have a granularity of a quarter hour; that is why the finish-time arithmetic is in minutes and only the allocation is per slot."
- M2: "As above, and I would add that the tick is really only there for the tariff boundary and the deadline countdowns; everything else is event-driven. If the utility moved to 5-minute demand windows the tick changes and nothing else does. The place it could bite is a set-point change mid-window: the average of 0 for 10 minutes and 240 for 5 is 80, always under the cap, so it is safe in one direction only, and I would never let an event push a set-point above the budget mid-window."

### Q4. [BREAKS] Your deferral rule uses a one-hour safety margin. What breaks if that is wrong in either direction? (line 47)

- Weak: "An hour is a safe buffer. I could make it two."
- M1: "If SAFETY is too small, say zero, a chain that could just barely fit in the cheap window defers, then loses a slot to the cap at 21:00 because everyone else deferred too, and now it is at negative slack and I raise the demand target to save it. The hour is there to absorb cap contention at 21:00. If SAFETY is too big, vans charge in the evening at three times the price and, worse, they add to the evening draw, which is exactly the 12 March pattern in miniature. The right value depends on how crowded the first cheap slots are; with 560 kW of plugs wanting 230 kW of budget, an hour covers about four slots of waiting."
- M2: "I would not keep it as a constant. The real question is 'how many slots will this chain plausibly wait at 21:00', and I can estimate that from the total need already on site divided by the budget. On a light night the margin can be 15 minutes; on a heavy one, two hours. The symptom that it is wrong is D being raised in the first hour after 21:00; if I see that in the log, SAFETY was too small for that night's load."

### Q5. [WRONG PREMISE] Your rule means nothing charges before 21:00, so 320 kW of fast plugs sit idle for five hours every evening. Why build a rule that wastes the depot's most expensive asset? (line 47)

- Weak: "You're right, that is a waste. I could let the fast plugs run in the evening."
- M1: "The premise is not quite my rule. The rule is per chain: a plug charges in the evening whenever waiting would cut its slack below an hour, so a van returning late with a big need and an early departure does charge at 19:00. On 12 March nothing charged because every chain could afford to wait. Whether that is a waste depends on what the evening charge buys: on a normal night the cheap window has 2,070 kWh of budget against 1,700 kWh of need, so evening charging saves nothing and costs $0.16 per kWh plus whatever it adds to the peak. The fast plugs are still doing their job overnight, cycling two or three seekers each. The assumption is the 1,700 kWh average; if the fleet grows, the rule starts letting evening charging through by itself, because slack shrinks."
- M2: "As above, and the second-order point is that evening charging on fast plugs has a hidden benefit the rule does not see: it frees plugs earlier, which reduces the number of moves the attendant has to do after midnight. If the attendant is the bottleneck rather than power, I would want a term in the deferral test for that. I would find out by looking at the request backlog around 23:00 to 01:00. If it is regularly above four, the evening fast-plug capacity is worth using despite the tariff."

### Q6. [BREAKS] Suppose 300 kW is a breaker after all and it trips the whole depot for 20 minutes. What breaks in your design? (lines 41, 53 to 55)

- Weak: "Nothing, because I never go above 300."
- M1: "Two things. First, my hard cap has no margin: the budget is 300 minus 10 base load, and a set-point is a request, not a measurement; if two plugs overshoot by 2 kW each I am at 304 and everything trips, which is a far worse outcome than the demand charge I was protecting against. So I would hold a margin, maybe 5 percent, under a physical limit. Second, line 53 raises D up to SITE_CAP when a chain is critical; with a breaker there is nothing to raise into, so the triage step has to fire earlier. The design's shape survives; the numbers and the escalation path change."
- M2: "And the failure mode changes character. With a contract, an overshoot costs money linearly. With a breaker, an overshoot costs 20 minutes of zero charging for 28 vans, which is 230 kW x 20 minutes, about 77 kWh of lost delivery right when everyone is tight, and then a restart surge. So under a breaker I would also stagger set-point changes across a slot rather than switching twelve plugs at once, and I would treat the measured meter reading, not the sum of set-points, as the feedback signal. That is a control loop I do not need under a contract."

### Q7. Why does D ratchet up to the month's realized peak? Is that not just giving up on the demand charge? (line 60)

- Weak: "Once you've hit the peak it doesn't matter anymore, so I use it."
- M1: "The demand charge is billed on the single highest 15-minute window in the month. Once that window has happened, any draw up to that level for the rest of the month is free. So holding D below the realized peak after a bad night buys nothing and costs deadlines. The ratchet is not giving up; it is refusing to pay twice. The trade-off is that the ratchet only resets at the billing boundary, so the design has to know the billing month, and the first night of the month is the one where D really matters."
- M2: "And there is a second-order effect: the ratchet makes the first bad night of the month set the ceiling for the whole month, which means an operator should care most about the first week. I would expose the current month_peak on the dashboard and, on the first of the month, start D from a computed number rather than last month's peak. If I were wrong about how the utility bills, for instance if it used a rolling twelve-month ratchet, which some tariffs do, the whole trade-off flips and D should be held low all year; that is a question I would ask the utility contract owner before shipping."

### Q8. Why does D start at 240? How would you know it is the wrong number? (Site.D)

- Weak: "It's below 300 and above what we need."
- M1: "1,700 kWh over the 9-hour cheap window is 189 kW average, plus 10 base load, and I wanted about 20 percent margin for contention and late arrivals, which is 240. At 200 the window delivers 1,710 kWh, which is no margin at all. I would know it is wrong from two logs: if D is raised at line 53 more than a couple of nights a month, 240 is too low; if month_peak never gets within 30 kW of D, it is too high and I am paying for headroom I do not use."
- M2: "I would rather compute it at 21:00 from the vans actually on site: total need divided by cheap hours remaining, plus a margin, and let the ratchet take it from there. The knob then becomes the margin, not the number. What I would watch is the distribution of finish times: if most chains finish in the last two hours of the window, the margin is too thin even though nothing failed."

### Q9. [BREAKS] Suppose the answer to 'can the attendant move vans' had been no. What breaks? (lines 31 to 37, 62 to 71)

- Weak: "Then the unplugged vans can't charge. That's not something the software can fix."
- M1: "The whole queue-per-plug idea depends on moves. Without moves, 20 vans a night never charge, and no allocation rule fixes that. What survives is the power allocation and the deferral rule. What I would do instead is move the decision to the moment of arrival: a display at the gate that tells the arriving driver which space to take, using the same finish-time calculation, and vans that arrive when all plugs are full stay unplugged until morning, so the 04:00 report becomes the main output rather than a safety net. And I would push hard on the question, because the packet says the attendant holds every key; 'no procedure' is not 'not possible'."
- M2: "As above, and the deeper answer is that the packet's incidents are not power problems; two of the four are plug-assignment problems. If assignment is out of scope, the depot needs more plugs, not better software, and I would say that in the recommendation: 28 plugs for 48 vans with no moves is a 20-van-a-night gap that no scheduler closes. The number that decides between 'buy plugs' and 'pay an attendant to move vans' is the cost of a plug against the cost of the moves, and I would ask for both."

### Q10. [CONSCIOUS] You cap normal move requests at two per slot. Conscious or did it feel right? (line 71)

- Weak: "Two seemed manageable for one person."
- M1: "It was a rough conversion of the answer I got, 8 moves per hour, into slots. It is crude and I said so. The reason for a cap at all is that a burst of vans reaching target in one slot would otherwise generate eight requests the attendant cannot keep up with, and my urgency arithmetic assumes each move takes 15 minutes from request. A queue of stale requests makes the projections lie. The high-priority path is uncapped because a critical chain is worth interrupting tire checks for."
- M2: "The honest version is a small model of the attendant as a resource with a service time, and requests scheduled against it like everything else. Then the projected finish time of a seeker includes waiting for the attendant, not just for the plug, and the urgency sort accounts for it. The signal that the crude cap is hurting is chains missing their projection by roughly a multiple of 5 minutes."

### Q11. When do you take a plug away from a van that still needs it? (lines 68 to 70)

- Weak: "I don't. A van that's charging keeps its plug until it's done."
- M1: "Only when the seeker in the queue is at negative slack and the holder can afford to go back into a queue and still make its own deadline. That is a narrow rule on purpose: preemption costs a move, 15 minutes of that plug, and a no_pause van cannot be preempted at all without a re-plug. The alternative, never preempting, is what the pilot does, and the 19 May case shows why it is not enough: van 26 needed a fast plug at 05:30 and the fast plugs were all holding vans that were done or nearly done."
- M2: "I would state the rule in one line for the attendant: 'the system only asks you to unplug a van that is not finished when another van will otherwise miss its departure, and it will say so on the request.' The second-order risk is churn: two vans swapping a plug back and forth as their slacks cross. I prevent it by only preempting on negative slack, never on 'slightly tighter', and I would add a minimum hold time if I saw it happen."

### Q12. [CONSCIOUS] Waiting and paused are one state in your table. Conscious or did it just come out that way? (state table, PLUGGED_IDLE row)

- Weak: "They're both just not charging, so I merged them."
- M1: "Conscious. The allocator recomputes from need and slack on every event, so whether a van is idle because it is waiting for 21:00 or because the cap took its power last slot does not change what the allocator does next. Two states would have meant two code paths that had to be kept consistent. I kept a reason code on the state because the attendant and the dispatcher do want to know why a van is idle, and because the no_pause vans need 'was charging' to be visible. The thing I gave up is the ability to treat a paused van differently from a never-started one, and I could not find a reason to."
- M2: "And the reason code is the audit trail: at 04:00 if a van is short, the sequence of reason codes says whether it lost to the cap, to the tariff rule, or to a late plug. That is what the operator needs when deciding whether to raise D or buy plugs. If I were wrong and pausing turns out to matter, for example if the utility charged for set-point changes, the reason code already carries the information to split the state later."

### Q13. [BREAKS] What breaks if all 48 vans, not 14, do not resume after a pause? (lines 43, 49 to 50)

- Weak: "Then I'd never pause anyone."
- M1: "Then every charge is a commitment: once a plug starts, its power is locked until the van reaches target. The allocator becomes a bin-packing of non-preemptible jobs under the budget, which is harder than what I have and can leave budget stranded because I cannot start a 40 kW job with 30 kW free. The rotation behavior of least slack first is gone; I would have to choose a start order that packs well, probably longest job first among tight chains. What survives unchanged is the deferral rule and the queue per plug."
- M2: "I would also ask what a pause costs precisely, because 'does not resume' means a 5-minute re-plug by the attendant, so a pause is a move, and my request queue can model it. Fourteen vans is low enough to just avoid; forty-eight means the attendant does re-plugs as part of normal work, and the tuning question is how many re-plugs per night are acceptable. I would find out by counting them, which the request log already does."

### Q14. [BREAKS] Routes are published at 20:00 in your assumptions. What breaks if the routing team says 23:00? (line 8, assumption A3)

- Weak: "Then targets are wrong until 23:00. Most vans keep their route so it's probably fine."
- M1: "Two hours of cheap-window charging happen on provisional targets. For the 85 percent of vans on the same route as yesterday, nothing changes. For the rest, a van charged to a provisional 52 that then needs 74 has lost nothing except that it now competes at 23:00 with less slack; a van charged toward 74 that only needs 52 has used 22 kWh of budget that another chain wanted. The deferral rule does not protect me here because 21:00 to 23:00 is already cheap. I would raise the provisional target for vans with no history to 64 and accept some over-charging, because a missed departure costs $1,200 and 22 kWh of misplaced cheap energy costs under $2."
- M2: "And I would push on the routing team, because a 23:00 publication with departures at 05:00 leaves six hours for a 320-minute charge on a standard plug; the system can work with it but the margin is gone for the big-need vans. The alternative is to ask the routing system for a preliminary publication at 18:00 with a confidence flag. If I could not get that, I would show the dispatcher at 23:00 which vans' targets moved by more than 10 kWh, since those are the ones at risk, and that is the same report as 04:00 run earlier."

### Q15. [WRONG PREMISE] You charge the earliest-departing van first, so a van departing at 08:30 with a 62 kWh route will be starved on a busy night and leave short. How do you handle that? (line 44)

- Weak: "I'd add a rule that big-need vans get a fast plug."
- M1: "That is not the order I use. The key is slack, which is departure minus time to finish, so a van departing 08:30 that returned with 8 kWh and needs 74 on a standard plug has 690 minutes minus 330, which is 360 of slack at 21:00, and a van departing 05:00 needing 20 kWh has 480 minus 100, which is 380. The big-need late van is ahead in the sort. Where the premise would be right is pure earliest-deadline-first, and that is why I did not use it."
- M2: "As above, and the case where my design does get the late big-need van wrong is different: if it is unplugged and the fast plugs all have three vans queued, its finish time is late and the assignment puts it on a standard plug, where 370 minutes is fine at 21:00 but not at 01:00. So the real risk for that van is arrival time, not the sort key, and the mitigation is the preemption rule or steering it to a fast plug at the gate."

### Q16. For the 19 May case, why not a flag 'route changed after target reached' and a restart branch? It is simpler. (lines 88 to 91, TARGET_REACHED row)

- Weak: "A flag would work too. I just did it this way."
- M1: "The flag handles one path into the same situation and misses the others: the provisional-to-real change at 20:00, a plug fault that leaves a van short, a reserve change. All of them are 'need went from zero to positive'. If the state transition is driven by need rather than by the event that changed it, every path is covered by one line, and the 19 May incident becomes ordinary. The special branch is the pilot's design, and the pilot is what failed."
- M2: "The general principle is that the state should be a function of the data, not a record of history; TARGET_REACHED means need is zero right now, and the moment that stops being true the van is back in the pool. The one place I keep history on purpose is the no_pause flag combined with 'was charging', because there the history changes what is physically possible. I would test this by replaying the 19 May event log against the design and checking the set-point on S9 and the request on F2 at 05:31."

### Q17. When the night is infeasible you freeze the largest-need van as the victim. Why that van, and what does the dispatcher see? (lines 75 to 80)

- Weak: "The biggest one frees up the most power."
- M1: "Two reasons. The dispatcher told me they prefer one van badly short over three slightly short, because a van slightly short gets towed and a van badly short gets its route split. And freezing the largest need frees the most budget for the rest, so it takes the fewest victims to make the remainder feasible. The alternative was latest departure, which is what least slack first produces by accident anyway, but that can pick a van whose route is long and important. The dispatcher sees the victim's projected state of charge at departure and the three levers: slip, fast-plug move, route swap. The assumption is that routes can be swapped between vans; if they cannot, the victim rule should prefer the van whose route is easiest to outsource."
- M2: "I would go one step further and give the dispatcher the fleet-wide picture rather than a victim: a sorted list of projected states of charge against a sorted list of route needs, because if routes can be swapped freely, what matters is that the k-th most charged van covers the k-th biggest route, not which van is short. That turns a 'who is the victim' question into a matching, and it is the version I would build if the swap rule turned out to be liberal. If it did not, the largest-need victim stands."

### Q18. [BREAKS] The packet says 1,700 kWh a night. What breaks if it is 2,300? (section 7.5)

- Weak: "I'd raise D to 300 and it would probably fit."
- M1: "At 230 kW the cheap window delivers 2,070, so 230 kWh have to come from somewhere. The design does not panic at 21:00; chains rotate and lose slack, and from 06:00 the deferral test stops deferring, so late-departing vans charge at $0.24 in the morning under the same budget. That is about $37 extra for 230 kWh at the tariff difference. D is raised only if a chain hits zero slack with the budget exhausted, and each 40 kW of D is $960 for the month. So the design spends the tariff before the demand charge, which is the cost order I got from the dispatcher. What breaks is if the morning window is not enough either, because the early departures leave no room: then victims are chosen and the 04:00 report has names on it."
- M2: "At 2,300 every night the right answer is not the scheduler; it is a bigger contract or more plugs, and the scheduler's job is to produce the evidence: how often D was raised, how much energy went to peak tariff, and how many victims. I would put those three numbers on a monthly page. The scheduler can also tell the dispatcher which departures to move later, since a 05:00 departure moved to 07:00 buys 240 kW-hours of window for everyone else, which is more useful than any allocation trick."

### Q19. You give a plug 2 kW of leftover budget. Why bother, and does it hurt? (line 57)

- Weak: "Might as well use it."
- M1: "It keeps the budget fully used, which over 36 slots is up to 18 kWh delivered for free. It does not hurt the demand charge because the total is still at the budget. Where it could hurt is the no_pause vans, which is why they never get a partial start, and the finish-time projection, which assumes full rate; a chain at 2 kW is really still waiting, and its slack should keep dropping. I handle that by computing slack from the assumed full rate and letting the small trickle be a bonus."
- M2: "The one physical question I would check is whether a 2 kW set-point on a 40 kW plug is even honored; many chargers have a minimum. If not, the leftover should go to the smallest plug that can use it. That is a hardware fact I would ask the vendor, and it would move the partial-allocation line down the sort to the standard plugs."

### Q20. You clear every plug queue and rebuild it on each replan. Does that not cause vans to bounce between queues and requests to flip-flop? (line 32)

- Weak: "It's simpler to rebuild. I don't think it would flip much."
- M1: "Rebuilding keeps replan idempotent and free of stale state, which is what I want from something that runs on every event. The risk is exactly what you say: a seeker assigned to F3 at 21:00 and F5 at 21:15 because finish times crossed. But the queue is a plan, not an instruction; nothing reaches the attendant until a plug actually frees, and an open request is never withdrawn by a rebuild because I check for one first at line 65. So the plan can change freely and the instructions stay stable."
- M2: "If I saw churn in the plan that made the dispatcher's projections jump around, I would add hysteresis: a seeker keeps its plug unless another plug finishes it more than 15 minutes sooner. Same idea as the preemption rule, threshold rather than strict comparison. The observable is how often a seeker's projected finish time moves by more than a slot between replans."

### Q21. Plug S12 faults at 01:30 with van 22 at 30 kWh needing 60 by 05:30. Walk me through it. (line 93, FAULT row)

- Weak: "The plug stops, so the van doesn't charge. The attendant fixes it in the morning."
- M1: "The fault event marks S12 unavailable and sets van 22's plug to null, so it is a seeker again with need 30 and deadline 05:30. Two requests: reset S12, high priority, and if the reset is not confirmed by the next replan, van 22 is queued on the plug that finishes it soonest, which will be a fast plug with a nearly done holder: 30 kWh is 45 minutes on a fast plug. Slack at 01:30 is 240 minus 15 minus 45, which is fine. What the design assumes is that the attendant is on site; between 08:30 and 16:00 there is nobody, but no van is charging then either."
- M2: "I would also want the fault to feed back into the plug assignment for the rest of the night: a plug that faulted once should not be the first choice for the tightest seeker. And I would watch the fault rate per plug over a month, because one plug faulting weekly is a maintenance ticket the scheduler can generate for free."

### Q22. [CONSCIOUS] The deadline in your design is the departure time itself. No buffer for the driver's walk-around, no buffer for unplugging. Conscious? (Van.deadline; line 86)

- Weak: "The packet said departures are at those times, so I used them."
- M1: "Conscious, and I would defend it with the slip answer: the dispatcher allows 30 minutes late without dropping stops, so the deadline is if anything soft in the other direction, and adding a buffer on top of the 12 kWh reserve would be stacking margins. The packet also says drivers unplug their own van at departure, so there is no unplug step before it. If a walk-around does exist, it is a 10-minute constant subtracted from every deadline and nothing else changes."
- M2: "The thing I would actually check is not the buffer but the departure time's reliability: if departures routinely happen 15 minutes early, my deadline is wrong in the dangerous direction and the 04:00 report is late by 15 minutes. That is a data question, and I would compare the routing system's departure time against the plug disconnect events for a month."

### Q23. The fast plugs were installed in March to help the unplugged vans, and the bill went up $8,600. What is that pattern, and what is the equivalent risk in your own design a year from now? (systems thinking; section 10 and section 9)

- Weak: "They should have thought about the demand charge before installing fast plugs."
- M1: "It is a fix that fails: adding capacity to solve the plug shortage moved the problem into the demand charge because the control on power was never there, and the fast plugs are the largest single contributor to peak. The equivalent risk in my design is the ratchet: the first heavy night of the month sets D for the month, so if returns get later over the year the depot drifts to a permanently higher D and nobody notices because no departure is missed. The counter is the monthly page: D raised count, peak energy, victims."
- M2: "The archetype is fixes that fail, with a second one underneath: shifting the burden. Every time the scheduler raises D to save a departure, it relieves pressure on the real fix, which is either more plugs or later departures or a bigger contract. If the scheduler is too good at absorbing bad nights, the depot never buys the plugs. So I would make the cost of the absorption visible in dollars every month, and I would set an explicit threshold at which the scheduler stops raising D and starts naming victims, so the pain lands where the decision is made."

### Q24. [WRONG PREMISE] Your soft cap means that on any heavy night you are at 300 kW by 22:00, since every chain is behind at 21:00. So the contract is a fiction. Why not just cap at 300 and stop pretending? (lines 53 to 55)

- Weak: "That's fair. Maybe I should just use 300."
- M1: "The cap is raised only when a chain has zero or negative slack and the budget is exhausted, not when it is behind. At 21:00 on a heavy night every chain is waiting but every chain has hours of slack; the first time any chain reaches zero slack is typically after 02:00, and before that the morning tariff window is still available as the cheaper escape. On the 2,300 kWh night the sequence is cheap energy, then expensive morning energy, then D. So 300 by 22:00 does not happen unless something is badly wrong, and if it does, the log says which chain forced it."
- M2: "And even if I were wrong about the timing, capping at 300 flat would cost $1,440 a month more than 240 every month, including the light ones, whereas the soft cap costs that only on the months that need it. The right comparison is expected cost over a year, and I would compute it from a season of the log before deciding. If the log showed D at 300 most months, I would agree with you and also conclude the contract is undersized."

### Q25. Explain to the attendant, in two sentences, what changes for him tomorrow night.

- Weak: "The plugs will be controlled by the system and he'll get instructions."
- M1: "You will get a short list on the tablet: unplug this van, park it in an unplugged space, plug that van in here; do them in order and tap done. Nothing charges before nine, so do not worry when the plugs are quiet in the evening; and if a request is marked urgent, do it before anything else because a van will miss its departure otherwise."
- M2: "As above, and I would add a third sentence for the first week: 'if a van is not where the list says, tap 'not found' rather than guessing, because the system's plan is only as good as what you tell it.' That is the feedback path that keeps the model honest, and it is the one thing an attendant can do that a scheduler cannot."
