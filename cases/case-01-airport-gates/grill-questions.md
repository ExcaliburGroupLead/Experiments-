# Grill questions: Cedar Ridge Regional Airport, Gate Assignment

Each question is mapped to a decision point in reference-solution.md (section 5 table row, section 6 pseudocode function, or section 4 state-table row). The three answer levels follow the ladder in ef-expectations.md. Answers are written as the candidate would say them.

Panelists: ask the question exactly as written, then follow the candidate. A candidate whose design differs from the reference is graded against their own design; the levels below describe the quality of reasoning, not agreement with the reference.

---

### Q1. Why does the algorithm run at 16:32 on 9 September, rather than when 412 lands?
Maps to: section 5, DEP_DELAY row.

Weak: "Because the delay came in then." (Restates the trigger without saying why it is the right trigger.)

M1: "The delay message is the earliest moment the system knows gate 3 will still be occupied at 17:05. Acting then gives 33 minutes to move 412 and announce it before boarding; acting at landing gives zero and produces a hold. The trade-off is that early action moves flights on information that might change again, so I only re-place when the revised interval actually overlaps, not on every message. This rests on the assumption that delay messages are reasonably accurate, which the packet supports with a 38-minute median lead."

M2: "Same as M1, and I would add a detection path for the delay that is never sent: if the jet bridge is still docked at STD plus 5 with no message, synthesize a delay. The knob is the re-plan threshold; if I see many gate changes reversed within 10 minutes, the threshold is too low. The second-order effect is on the airline: every early move is an announcement, so I would report changes-per-day next to holds-per-day and let operations see both."

### Q2. Was checking gate 5 against the 901 reservation a conscious decision, or does "free" just mean "nobody on it right now" in your design?
Maps to: section 6, feasible(); section 4, gate state RESERVED versus FREE.

Weak: "Free means free. If nobody is there, it's available." (This is the 17:19 decision that produced the 901 hold.)

M1: "Conscious. A gate is free for an interval, not at an instant. The controller's whiteboard showed gate 5 empty and it was, for 25 minutes. My feasibility check tests the whole window, arrival to release, against the timeline, which is why gate 5 fails for 412 and gate 1 passes. The alternative is to keep a current-occupancy flag, and the packet shows two incidents caused by that model."

M2: "Yes, and I would go further: the RESERVED state is derived from the timeline rather than stored, because a stored flag is exactly what the whiteboard is, and two sources of truth is the 14 August incident. The thing I would watch is the opposite failure, over-reserving: if ETAs are pessimistic, gates sit empty while aircraft hold. I would measure empty-while-reserved minutes per gate to find out."

### Q3. Your tie-break puts connecting passengers ahead of arrival order. What breaks if the connecting count from the airline is wrong or missing?
Maps to: section 6, priority_order().

Weak: "It's usually right." Or: "Then it falls back to something."

M1: "If the count is missing I treat it as zero and the order falls through to the next key, most constrained aircraft first, then ETA, so it degrades to a reasonable default. If the count is wrong, the damage is bounded: I am choosing who docks first, not who gets a gate at all, and the difference is a few minutes. The assumption is that the data exists two hours out, which the packet states. What I would not do is order by total passengers, because on 27 August that also picks 126."

M2: "I would also ask what the count measures. 'Connecting within 60 minutes' includes passengers who will make it anyway; what I actually care about is connections at risk given the current wait. So the M2 version weights connecting passengers by whether the expected hold pushes them past their departure. And the knob is the key order itself; if I am wrong that misconnects outrank arrival order, that is a policy fact from the airport's operating agreement, and I would ask for it before shipping rather than infer it from one incident."

### Q4. Why is size compatibility a hard constraint but oversize placement a cost? Those seem like the same thing.
Maps to: section 6, feasible() versus cost() oversize term.

Weak: "A wide-body can't fit at gate 3 so that's hard. The other one is just a preference."

M1: "They are different directions. Too small a gate is physically impossible, so it goes in feasible. Too big a gate works but consumes a scarce resource: only 4 gates take a wide-body and one of those is international. Putting 412 on gate 5 was legal and it cost 901 its gate. A cost term lets the system prefer gate 1 when both are feasible, and still use gate 5 when nothing else fits. The alternative is a rule 'never put narrow on 5 to 8' and that strands capacity on quiet days."

M2: "Right, and the oversize weight should not be constant. It should rise when a wide-body is due within the window and fall when none is, because the scarcity is temporal. Simplest version: the cost is oversize times the number of wide-body arrivals in the next 3 hours that would have no other gate. I would expose the base weight and watch for two symptoms: wide-bodies at remote stands means it is too low, narrow-bodies holding while 5 to 7 sit empty means it is too high."

### Q5. Your buffer is a function of gate and aircraft size. Was that conscious, or did you just copy the packet's sentence about jet bridges into a lookup table?
Maps to: section 6, BUFFER(g, s); hidden H1.

Weak: "The packet said gates 5 to 8 take longer so I added a case." (No number, no question asked.)

M1: "Conscious, and I asked for the number, which is 15 minutes after a wide-body at 5 through 8. I made it a function of the departing aircraft and the gate rather than a constant because the packet gives two different physical causes: the pushback gap and the bridge repositioning. The trade-off is one more thing to configure. If the airport later says all buffers are 12, the function collapses to a constant with no code change elsewhere."

M2: "And I would note that the buffer belongs to the interval that just ended, not to the one about to start. That matters when an equipment swap changes the departing aircraft's size after the next reservation was placed: the release time moves and the next interval may now overlap. That is why EQUIP_SWAP recomputes release even when the gate still fits. The knob to expose is the table itself, and the symptom of it being wrong is marshaller stops."

### Q6. Walk me through what your design does at 16:32 if 412's outbound, 417, had already started boarding.
Maps to: section 4, LOCKED row; section 6, resolve().

Weak: "It would move it anyway, the gate is blocked." Or: "It can't board, it hasn't landed."

M1: "Good catch on the second point: 417's passengers can be at gate 3 boarding a plane that has not arrived, that is what 'boarding has begun' means for a turn. In my design 417 locks at STD minus 40, which is 17:15, so at 16:32 it is not locked. If the delay had come at 17:20, 412 would be locked to gate 3, resolve() would find nothing movable, and the system would raise an alert to the controller rather than silently move a boarding flight. The controller can then move it manually or hold 412. The assumption is the 40-minute lock, which I asked for."

M2: "Same, plus I would question whether a lock is the right primitive. The station manager objects to changes after boarding starts, but a 24-minute taxiway hold is worse for the same passengers. So I would make the lock overridable with a cost that is very high, not infinite, and have the alert show the controller the two outcomes side by side: move with an announcement, or hold for N minutes. What I would find out first is how often this actually happens; if it is twice a month, an alert is fine and I keep the design simple."

### Q7. Suppose the tracking feed's ETA is systematically 6 minutes optimistic during the evening bank. What breaks?
Maps to: section 6, ETA_UPDATE handling; REPLAN_THRESHOLD; TAXI.

Weak: "Nothing, the ETA updates every 2 minutes so it corrects itself."

M1: "Two things. Reservations start too early, so gates look busier than they are and I might refuse a feasible placement. And the 5-minute jitter threshold is tuned for symmetric noise; a 6-minute bias means the last correction always lands above the threshold and triggers a re-plan late, near landing. I would detect it by comparing ETA at 20 minutes out with actual landing time per hour of day and correcting the offset in the feed adapter, not in the algorithm."

M2: "And the bias interacts with the lock. Late corrections happen close to boarding, so re-placements that could have been free at 16:32 become locked conflicts at 17:10. So an optimistic feed raises the alert rate, not the hold rate, and the symptom shows up in the controller's workload before it shows up in the board's metric. I would put the observed bias on a dashboard next to alerts per bank."

### Q8. You said the delayed aircraft stays and the later reservation moves. Why not the other way around?
Maps to: section 5, DEP_DELAY row; section 6, resolve() movable filter.

Weak: "Because it's already there."

M1: "Because it is physically at the gate with the jet bridge on. Moving it means a tow, 20 minutes of tug time, and deplaning if passengers are aboard. Moving a reservation costs an announcement. Those are not the same order of cost, so the rule is: the party that can be moved by a message yields to the party that can only be moved by a tug. The exception is a long-stay aircraft that is tow-eligible, which try_displace handles. That is a real trade-off: on 27 August the right answer was to tow."

M2: "I would state it as a general precedence: physical state beats promised state, and locked promise beats open promise. That one sentence resolves every conflict in the design and I would rather defend one rule than six special cases. The second-order effect is that a chronically late aircraft at gate 5 pushes every later wide-body around; if I saw that pattern, I would change the nightly plan, not the day-of rule, by giving that turn slack."

### Q9. Two international wide-bodies arrive 70 minutes apart. Gate 8 is the only gate that takes both. What does your design do with the second one?
Maps to: section 6, feasible() customs clause; hidden H5; try_displace().

Weak: "It goes to a remote stand." Or: "It waits for gate 8."

M1: "I asked whether international departures need the customs gate; they do not, only arrivals. So the first wide-body deplanes at 8 for 30 minutes, gets towed to 5, 6, or 7 for the rest of its 90-minute turn, and gate 8 releases at about 30 plus 20 plus 15. That is under 70 minutes, so the second one gates normally. It costs one tow. If I had not asked, the second one holds 15 minutes and goes to a stand with 268 passengers, which is the 901 outcome by another route."

M2: "That, and I would plan the tow at 21:00 the night before rather than discover it on demand, because it is visible in the schedule. This is the one place where tow-by-rule beats tow-on-demand in my design, and I would carry the tow-off as a planned split interval from the start. The knob is whether the tow target gate is chosen at night or at the time; I would choose it at the time, because the day will have moved."

### Q10. What happens in your design when gate 4's jet bridge fails at 17:10 with flight 377 docked and 466 due at 18:00?
Maps to: section 5, GATE_OOS row; section 6, handle(GATE_OOS).

Weak: "It marks gate 4 out and reassigns everything."

M1: "377 is AT_GATE, so it is not evicted; it is a manual case, the ramp will either deplane by stairs or tow it, and the system alerts. 466 and anything after are evicted and re-placed in priority order, so a holding aircraft or one with connections goes first. This is the same code path as a planned outage like gate 7, just with a from_time of now. The assumption is that the ramp tells the controller within minutes, which I asked about; 10 minutes' notice is typical."

M2: "I would add that the eviction should be lazy about the from_time: if the ramp says 'back in 40 minutes,' I want to evict only intervals in that window and keep the rest, otherwise a short fault produces a cascade of announcements. So GATE_OOS carries an expected return time, and GATE_RTS confirms or extends. The symptom of getting this wrong is gate changes that get reversed."

### Q11. Your re-plan threshold is 5 minutes. Was that a conscious number or did it feel right?
Maps to: section 6, REPLAN_THRESHOLD; hidden H7.

Weak: "It felt reasonable." Or: "5 minutes is standard."

M1: "I asked how noisy the feed is: up to 4 minutes either way until 20 minutes out. I set the threshold just above the noise so jitter does not trigger re-placement, and I only re-place when the revised interval overlaps, so the threshold is a second guard, not the first. The trade-off is that a real 4-minute shift that matters gets caught only when it creates an overlap, which is acceptable because overlap is what I actually care about."

M2: "And I would say the threshold is the wrong knob to expose; the right one is a minimum improvement to justify a change. A gate move that saves 3 minutes of wait is not worth an announcement. So cost() has a change penalty, and the threshold is just there to save compute. If I saw gate changes that were reversed within 10 minutes, I would raise the change penalty first."

### Q12. You put remote stands in the same candidate list as gates, with a cost per passenger. Why not a separate fallback path?
Maps to: section 6, place() loop over gates + stands; cost() stand term.

Weak: "It was simpler." (Correct instinct, but no reasoning.)

M1: "Because a stand is a worse gate, not a different kind of thing. Putting it in the same cost function means the system chooses a stand when the alternative is a long hold, and chooses a hold when a gate frees in 5 minutes, using the same arithmetic. The per-passenger weight encodes the bus and the 25-minute unloading. The alternative is a rule 'stand after 15 minutes,' which I also have as the timer, but that rule alone sends a regional with 30 passengers to a stand when waiting 16 minutes was cheaper."

M2: "I would keep it, and note one second-order effect: a stand is not free for the departure either. 901 departed 41 minutes late from a stand, so the stand cost should include the outbound consequence, not just the inbound bus. That is why the weight is per passenger and higher than it looks. The thing I would find out is the stand-to-gate tow rate: if aircraft at stands are routinely towed to a gate for departure, the stand is only an arrival fallback and the cost should reflect that."

### Q13. Your design moved 417's passengers from gate 3 to gate 1 at 16:32. The panel's reading is that your cost function prefers moving flights over holding aircraft. Is that right?
Premised on a wrong reading. Maps to: section 6, cost() change term and feasible().

Weak: Accepts the premise. "Yes, holds are worse so I move flights."

M1: "Not quite. Gate 3 was infeasible for 412, not expensive; it overlaps 455 at 18:10 even if 412 accepts a 40-minute wait. So there was no hold-versus-move choice at gate 3. Among feasible gates, the change penalty of 228 was paid at every one of them because any gate other than 3 is a change; the decision between gates 1, 2 and 6 was made on wait. Where the cost function does prefer a move over a hold is when both are feasible, and I do that deliberately because holds are the board's metric and changes before boarding are cheap."

M2: "Same push-back, and the reframe: the question is really 'what is the exchange rate between a minute of hold and one announcement.' At W.wait 10 and W.change 200, the system will accept a 20-minute hold to avoid one change, which is too much given the board's target of zero holds. I would set the change penalty lower, about 100, and tell the airlines that changes before boarding will go up and holds will go to zero, and let them tell me if that is the wrong trade."

### Q14. The controller reassigns 221 to gate 2 by radio. Your system rejects it. The controller does it anyway on the radio. What now?
Maps to: section 5, MANUAL_REASSIGN row; single source of truth.

Weak: "The system should always be the source of truth." (Ignores that the radio is real.)

M1: "The system has no authority over the radio; it has authority over the boards and the printed plan. So the reject must be fast and specific, 'gate 2 has 233 at 14:50, gate 4 is feasible for 233, apply both?', so that the path of least resistance is through the system. If the controller bypasses it, the jet bridge docked event on gate 2 will show a turn the timeline did not expect, and the system should reconcile to physical reality and alert, not fight it. Physical state wins."

M2: "And I would treat bypass count as the adoption metric. If controllers go around the tool during banks, the tool is too slow or too strict. The override with atomic re-placement of the displaced turn is the feature that makes the tool faster than the radio. I would also log every rejected manual move with the reason, because that log is the evidence for tuning the cost weights."

### Q15. What breaks if a departure delay message is never sent and the aircraft just sits at gate 3?
Maps to: section 9, known limitations; section 5, LANDED row.

Weak: "Then the next aircraft holds. Nothing I can do."

M1: "The first signal is the next arrival landing and finding the gate occupied, which is the incident. The mitigation is in the data I already have: the jet bridge reports docked, and I know STD. If docked is still true at STD plus 5 with no pushback event, the system synthesizes a DEP_DELAY with an estimated duration and re-places the next reservation. That is a weaker signal than the airline's message, so I would use a larger threshold for it. I listed this as a limitation because I did not build it into the main path."

M2: "Yes, and the estimated duration matters. A synthesized delay of 'unknown' should be treated as at least the time until the next reservation plus buffer, because the cost of being wrong is asymmetric: an unnecessary announcement versus a hold. I would measure how often airline messages arrive after STD; if it is common, the synthesized path becomes the main path and the message becomes a refinement."

### Q16. Tow on demand or tow by rule. You chose on demand. Defend it against the 27 August facts.
Maps to: section 2, A3; section 6, try_displace(); section 9.

Weak: "On demand is more efficient."

M1: "On 27 August the aircraft sat at gate 2 from 13:20. Tow-by-rule moves it at about 14:00 and gate 2 is open all afternoon. Tow-on-demand moves it at 16:40 when the placement fails, which still gates both 118 and 126 with two minutes of wait. Both work on this incident. I chose on demand because most days the window is not needed and each tow is two ramp movements and tug time. The trade-off is reaction time: on demand needs 30 minutes' notice, which the placement failure at 16:40 gave. If failures happened at landing rather than 30 minutes out, I would switch."

M2: "I would reframe: the choice is not binary. Plan tows at night for turns where the schedule already shows the window is needed, and tow on demand for the rest. That gets the 27 August window at 14:00 if the plan sees the afternoon bank pressure, and avoids tows on quiet days. The knob is a bank-pressure threshold in the nightly build. The symptom of getting it wrong is either tows that were not needed, which the tug crew will tell me, or on-demand tows that started too late, which shows up as holds."

### Q17. Your priority order puts holding aircraft first. Was that conscious, or is it just a queue?
Maps to: section 6, priority_order().

Weak: "First come first served for the ones waiting."

M1: "Conscious. A holding aircraft has a hard deadline, 15 minutes and then a stand, and its passengers are on board burning fuel. A planned reservation has no deadline yet. So the order is deadline first, then business value, then scarcity, then ETA. Among holding aircraft I use oldest hold first, which is the queue you are describing, but only within that tier. The alternative, connections first across all tiers, could leave an aircraft holding 14 minutes to gate a reservation that has not landed."

M2: "And I would say the tiers are the design; the sort key inside a tier is a detail. The thing I am unsure of is the boundary between tier one and tier two: a holding regional with 30 passengers versus a landing wide-body with 60 connecting. My order gates the regional. If the airport told me misconnects on a wide-body outrank a short hold, I would make tier one 'holding for more than N minutes' rather than 'holding at all,' with N exposed."

### Q18. The 27 August incident: you say arrival order was the wrong tie-break. What if the airport's real rule is first-come first-served because that is what the airlines agreed to?
Maps to: section 6, priority_order(); hidden H13.

Weak: "Then I'd use arrival order." (No push-back, no consequence.)

M1: "Then the design keeps its shape and the sort key changes; that is why priority order is one function. But I would show the airport the consequence: 19 misconnects on one evening from a rule whose only virtue is that it is easy to explain. My recommendation stays with connections first, and I would put the choice to them with the number attached. The assumption I checked was what the airport is measured on; the answer was holds, then misconnects, then changes."

M2: "I would also point out that first-come first-served has a feedback loop: airlines learn that landing first wins, so they push for earlier slots, and the bank gets tighter, which produces more contention. Connections-first has no such incentive. That is a systems argument, not a fairness one, and it is the one I would make to the airlines."

### Q19. The panel understands your nightly build sorts by ETA so that early flights get the best gates. Is that a fair description?
Premised on a wrong reading. Maps to: section 6, build_plan().

Weak: "Yes, earliest first."

M1: "No, it sorts by fewest compatible gates first, then ETA. A wide-body has 4 possible gates, an international wide-body has 1, a domestic regional has 9. Placing the most constrained first is the standard heuristic for this kind of assignment; if I placed by ETA, a 07:00 regional could take gate 5 and leave the 07:40 wide-body with nothing. ETA is only the tie-break within a scarcity class."

M2: "Right, and the limitation of that heuristic is that it is greedy with no lookahead across the day; it can fill gate 5 with legal wide-body turns back to back with exactly the buffer between them and leave no slack for a delay. I would add a slack target on 5 through 8 during banks in the nightly build, which is the piece of the alternative design I would borrow. The symptom is holds on gate 5 specifically on days with ordinary delays."

### Q20. What would make you abandon event-driven re-placement in favour of a fixed daily plan?
Maps to: section 10, trade-off table.

Weak: "If it didn't work."

M1: "If delay information arrived too late to act on. The whole case for event-driven is that the packet shows a median of 38 minutes' warning and 2-minute ETA updates. If the median were 5 minutes, re-placement would mostly happen after landing, every move would be an announcement near boarding, and slack in the plan would be the better instrument. I would know from one number: the distribution of delay-message lead time."

M2: "Also if the airlines' tolerance for changes turned out to be the binding constraint rather than holds. Then I would build the slack-optimized plan and keep only the feasibility checker and the hold timer, which fix 14 August, 2 September and the 901 stand decision without moving anything. The hybrid is my real answer: automate the checks everywhere, automate the moves only before check-in opens, and alert in between. I would run the event-driven version in shadow mode for a month and count how many of its moves the controller would have accepted."

### Q21. Your gate state is derived from the timeline rather than stored. What is the cost of that choice?
Maps to: section 4, gate state table.

Weak: "No cost, it's cleaner."

M1: "The cost is that 'is gate 5 free' is a query, not a lookup, and it has to say free for how long. That is slightly more work for the display board and a lot less for correctness, because there is no way for the stored answer to drift from the plan. The alternative is a status field updated by events, which is the whiteboard, and the packet has an incident for it. The assumption is that the timeline is complete: if the ramp parks an aircraft the system does not know about, the query is wrong, which is why I reconcile on the docked event."

M2: "The second-order cost is that the display board can show a gate as FREE that is RESERVED in 10 minutes, and a controller reading it will make the 17:19 decision again. So the board must show the next reservation, not just current state. That is a UI consequence of the data model and I would rather say it now than discover it in acceptance."

### Q22. Name the one thing in your design you are least sure of.
Maps to: anywhere; tests Points of View and candor.

Weak: "I think it's all pretty solid." Or lists something trivial.

M1: "The one-level displacement limit. I chose it so the algorithm stays explainable, one move causes at most one other move, but I can construct a case with two wide-bodies and gate 6 where a two-step swap is the only solution and my design alerts instead. At 9 gates I think it is rare. I would count UNPLACED alerts in the first month and add depth 2 if it is not rare."

M2: "The cost weights, because they encode a policy the airport has not actually stated in numbers. I would ship with them, log every decision with its cost breakdown, and after a month show operations ten decisions and ask which they would have made differently. That converts a guess into a tuned parameter, and it tells me whether the model is right before it tells me whether the numbers are."

### Q23. If your design had been running, how many gate changes would 9 September have produced, and is that better or worse than what happened?
Maps to: section 7, 9 September walkthrough.

Weak: "Fewer, because the system is smarter."

M1: "One: 417 from gate 3 to gate 1, announced at 16:32. What actually happened was also one change, 412 to gate 5 at 17:19, plus two holds, a stand, and a 41-minute delay. So the count is the same and the timing is better, 83 minutes before departure instead of 36. The comparison is not changes versus no changes; it is a change with warning versus a change without."

M2: "And I would report it that way to the airlines: same number of changes, earlier, with holds gone. The metric I would add is minutes-before-departure at announcement, because the station managers' objection is about late changes, not changes. If my design raised the count but moved the median announcement to 80 minutes out, I would expect them to accept it, and I would find out by asking, not assuming."
