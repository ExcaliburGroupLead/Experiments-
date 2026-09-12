# Grill questions: Route 12 at Foundry Street

Each question names the decision point in reference-solution.md it targets (pseudocode section P1 to P7 of section 6, or the matching routine in section 6a; phase-table row; transition row T1 to T9). Answers are written as the candidate would say them, in 30 to 60 seconds. Ladder: Weak (below A2) / A2 (a correct local reason, no trade-off, alternative, or assumption) / M1 (reason, trade-off, a rejected alternative, the assumption it rests on) / M2 (reframes if needed, second-order effect, the knob to expose, how they would find out they were wrong).

Substitute the candidate's own names for the reference's. If the candidate's design lacks the decision point a question targets, ask the wrong-premise form of it: state what their design does on the packet's numbers and ask whether that was conscious. Every exemplar number below is either in the packet or in the hidden-info panelist script.

## Run sheet

Ask these in order; they make every rubric M1 gate observable (two wrong-premise questions for dimension 6, a panel-introduced case for dimension 5, the four EF markers) and close with the stakeholder question. Budget about 25 minutes.

1. Q1 precedence, including the reversal follow-up.
2. Q4 clearance direction, including the storage-of-four follow-up.
3. Q2 truncation asymmetry, including the 4-second-floor follow-up.
4. Q15 minimum green under preemption.
5. Q11 wrong premise: the held truck.
6. Q12 wrong premise: the needless yellow (both forms work for 6a and section 6 designs), including the exit-path follow-up for 6a designs.
7. Q7 recall length, including the recall-to-minimum follow-up.
8. Q6 resume phase.
9. Q9 emitter dropout (panel-introduced) or Q23 stuck rail input.
10. Q18 the 14 March mechanism, only if the candidate has not already used stock, flow, delay, or feedback language unprompted on a design point; prompted use scores A2 on dimension 7 indicator (d) unless the candidate then applies it to a design change.
11. Q5 dwell movements, only if no simplification with its cost has been named by now (a 6a builder usually names atomic phases at Q12).
12. Q25 the fire chief: the closer; scores dimension 7 indicator (e) as well as dimension 6.

If time remains: Q26 late pedestrian press, Q24 WALK cut.

Hidden-info probes to ask first when the candidate never surfaced a design-changing fact (from hidden-info.md "If the candidate never asks"): fact 1 (precedence: "which wins at second 14?"), fact 16 (causality: "where is the rail request stored at second 15?"), facts 2 and 3 (truncation: "request at the start of WALK; walk me through to green"), fact 17 (yellow and all-red: "what does eastbound show at second 0 on 19 May, and which line makes it wait?"), fact 11 (minimum green: "circuit at 2 s into A; show me second 33"), fact 5 (clearance: "which direction of Foundry goes green, for how long?"), fact 4 (truck movements: "a truck turns left through opposing traffic; conscious?"), fact 6 (detector: "07:42 and 07:50; who knows?"). The probes for facts 4, 5, 6 and 11 replace Q20, Q4, Q7 and Q15 respectively; ask one form, not both.

## Q1. Precedence (P3, line order; T8)
"A train and a fire truck both want the intersection at second 14 on 3 June. Which wins in your design, and why? Now suppose the county reverses the policy. Show me 3 June with one change to your design and tell me the second at which the train arrives relative to the end of clearance."
- Weak: "The train, because a train is bigger and can't stop." Cannot say what happens to the truck's request, and cannot make the reversal without redesigning.
- A2: "Rail first, because the train can't stop and the truck can. Reversing it means swapping two lines." Produces no timeline for the reversal.
- M1: "Rail wins, and the truck's request stays pending rather than dropped. The trade-off is up to about 20 seconds of truck delay. The alternative, emergency first, holds E until the emitter is gone at about second 41 (43 with a hold) and the train arrives at 64 with the clearance still running. The assumption is the county's rail-first policy, which I asked about. Reversed: swap the two lines in choose_target; clearance then runs 47 to 67 (49 to 69 with the hold) against a train at 64."
- M2: "Second-order effect: the truck sits at a red it was just shown green for, so the fire department will read this as a regression unless the sequence is explained; I'd log every overlap and report the truck delay distribution. I'd revisit if the receiver could be moved further west so the truck's request arrives before the circuit's is likely."

## Q2. Rail truncation of pedestrian clearance (P7, truncate_ok; 6a step; hidden facts 2 and 3)
"You let the train cut a flashing DON'T WALK short but not the truck. Was that conscious, or did it just feel right?" Follow-up: "The agreement gives you 10 seconds and your entry takes 6. Why cut the flashing interval to nothing when you could leave the pedestrian 4 of those seconds?"
- Weak: "Pedestrians are more important than trucks, but trains are more important than pedestrians." Cannot produce a number.
- A2: "Conscious: the train can't wait and the truck can, so only the train gets to cut it." Follow-up: "I didn't think of that; I'd add it."
- M1: "Conscious, and it's the one exception in the transition function, and it applies to the clearance green only, not to dwell. Without it, a rail request at the start of the 10 s Foundry crossing interval takes 10 plus 4 plus 2 seconds to reach the clearance green, so the 20 s clearance ends at 36, after the gates are horizontal at 33. The pedestrian gives up as much as 4 seconds of the 10, which is the trade-off. The alternative, no truncation ever, fails the crossing agreement's 10 s requirement. The assumption is that the 33 s gate figure is right; the truck's worst case is 23 s, which the department accepted, so it needs no exception." Follow-up: "A floor of 10 minus yellow minus all-red on the remaining interval is one comparison in the same line; I cut to zero because it is the simpler rule and the trade is 4 seconds for a pedestrian already 6 seconds from being hit by nothing. I'd take the floor if the county asked."
- M2: "I'd say what the pedestrian gives up precisely: with truncation at the start of the 10 s interval, southbound is green at second 6, so a pedestrian still in the crosswalk has up to 4 seconds less than promised; yellow and all-red cover the other 6. That residual is what the crossing agreement accepts. The exception applies only to crossings that conflict with the clearance green, which is why my table lets the Route 12 crossing continue during clearance." Follow-up: "The floor should be computed from the table per crossing so a yellow edit cannot eat it, and logged, because it is the only number in the design the railroad can audit."

## Q3. Overlapping yellow with the flashing interval (A8; P7 parallel_crossing check; 6a step)
"Overlap Route 12's yellow with the last 4 seconds of the Foundry crossing's flashing interval. What does the truck gain on a request from phase A, and what does a pedestrian 2 m from the curb see?"
- Weak: "The truck gains the whole yellow." Or cannot say what the pedestrian sees.
- A2: "The truck gains 4 seconds; the pedestrian sees the parallel road go yellow but nothing green."
- M1: "Four seconds: the westbound yellow runs during the last 4 of the 10, so the eastbound left comes on 2 seconds after the interval ends instead of 6. In my design that's 4 seconds on the left turn only, because eastbound through never left green; in an atomic design it's 4 seconds on the whole emergency phase. The pedestrian 2 m from the curb sees westbound Route 12 go yellow while they're still in the crosswalk, and no conflicting green until 2 seconds after they reach the curb, so it's a confusion cost, not a safety cost. The trade-off is those 4 seconds against a signal that tells the pedestrian the road is changing under them. The alternative, no overlap, is my default. The assumption is the packet's: the flashing time is exactly what the pedestrian needs, so the 2 s all-red after it is real margin."
- M2: "The overlap is the knob I'd expose, because it buys the fire truck the same seconds the non-truncation policy costs. I'd want the county's practice before turning it on, because it changes what a pedestrian sees at the moment they reach the curb, and I'd expect the complaint to arrive as 'the light turned yellow while I was crossing'."

## Q4. Which direction gets the clearance green (row TC; hidden fact 5)
"On the rail signal, which direction of Foundry Street goes green in your design, for how long, and why that one? Now the stop line is moved 30 m north so the storage holds four. What numbers change, and what happens at signal time to a queue of six?"
- Weak: "Foundry goes red so nobody drives toward the train." (This is the 2 April design.)
- A2: "Southbound, because that's the queue that's on the tracks; 20 seconds because that's what eight vehicles take. With four of storage the clearance is shorter."
- M1: "Southbound only, for 20 seconds. The vehicles at risk already crossed the tracks and queued at the stop line; the tail is on the crossing once it exceeds eight. Northbound is red because it heads into the gate. The budget is 6 seconds to get there plus 20, ending at 26 against gates horizontal at 33. The alternative is both directions green, which sends northbound into the descending gate; the cost of southbound-only is that northbound and Route 12 wait the full clearance. The assumption is that the queue is under eight when the circuit signals. With four of storage, a peak queue of six has two vehicles on the crossing when the circuit signals, which today needs more than eight. The clearance still fixes it: the queue discharges from the front and the tail is off the tracks in the first few seconds; six take about 15 s, so 6 plus 15 is 21, inside 33. What changes is the margin: 20 s was sized for the storage, and the storage no longer bounds the queue, so I would end clearance on southbound gap-out with a 20 s floor and a 25 s cap and accept that a stuck-on loop runs it to the cap. A queue longer than the cap can clear is not a controller problem, and the only signal I have for it is how long the southbound loop stays occupied after the clearance green starts."
- M2: "The fixed 20 s is a simplification. It could gap out early on the southbound detector or extend to 25 if the detector still shows vehicles; I kept it fixed because the margin is 7 seconds and a stuck-on loop would otherwise extend it into the train. The storage and clearance numbers are the two things to re-measure if the geometry changes, and how long the southbound loop stays occupied after the green starts (about 20 s for a queue of eight) is the only measurement I have and the one that tells you the normal timing is wrong before a train does."
- Follow-up, if the candidate argues the tail is off the tracks within about 10 s of green: agree that the queue discharges from the front, then ask "which number in the packet supports 10, and what would you measure to replace the 20?" M1: "None; 20 is the only number I have for the whole queue, so I design to it, and the crossing agreement's 10 s start rule stands regardless of when the tail clears. I'd measure how long the southbound loop stays occupied after the clearance green starts, from the first month of logs." M2 adds that the measured number becomes the clearance length and the pedestrian floor in Q2 grows with it.

## Q5. Route 12 movements during dwell (row DWELL; A3)
"While the train passes, which Route 12 movements run in your design? What about the westbound right turn, which is made from the through lane and heads into the gate?"
- Weak: "Everything on Route 12 runs; the train doesn't affect it."
- A2: "Through traffic both ways; the lefts are red because the eastbound one goes toward the crossing."
- M1: "Route 12 through both ways. The eastbound left is red because it leads into the gate; the westbound left conflicts with eastbound through anyway. The westbound right shares the through head and does head toward the gate; I let it run and rely on the 60 m storage and the gate itself. That is a deliberate simplification: my table can't express 'through but not right', so the thing it can no longer say is exactly that. The alternative is westbound through red for the whole train, which costs westbound Route 12 up to 3 minutes; a right-turn red arrow is the hardware fix. The assumption is fewer than eight westbound right-turners during a train."
- M2: "If the railroad reads its agreement strictly, and it usually does, the westbound through head counts as leading onto the crossing and dwell becomes eastbound through only; that's one table cell. I would put that question to the railroad through the county before go-live rather than decide it for them, and I'd count westbound right-turners per train first."

## Q6. Resume phase after preemption (P6 ring_resume; 6a resume; T6, T9)
"The circuit clears. Your controller goes to phase C. Why not back to the phase it interrupted?"
- Weak: "It felt fair to go back where we were."
- A2: "C, because it has been waiting the longest."
- M1: "Because 'where we were' has been served the whole time: dwell is phase A, and E is most of phase A. C and B have been red for up to 3 minutes and the packet says the released vehicles arrive together. So the rule is 'first of C, B, A with a call', starved first. The trade-off is that B waits one more phase. The alternative, next in sequence, would sometimes serve A again for another 30 seconds. The assumption is that the platoon needs C's full maximum, which at 8 to 12 vehicles it does."
- M2: "The subtle case is the interrupted phase's pedestrian call: someone who pressed for the Route 12 crossing before the train has waited through it, and my rule serves them first because the pedcall is a standing call on C. I'd measure post-train southbound loop occupancy and adjust C's maximum, which is the knob."

## Q7. Recall length on detector failure (P2; 6a read_inputs; hidden fact 6)
"A failed detector makes its phase run to maximum every cycle. Why maximum and not minimum? Set it to recall-to-minimum instead and describe 15:30 on a weekday."
- Weak: "Maximum is the safe choice." No reason given.
- A2: "Maximum, because I can't see the queue, so I assume the worst."
- M1: "With the detector gone I can't see the queue, and the afternoon peak needs more than 8 seconds; the cost is 30 seconds of Route 12 red per cycle for an empty street at other times. Minimum recall under-serves the queue we know exists at 15:00; maximum over-serves at 21:00. With no data I took the bounded cost, and the alarm caps it at a business day. Assumption: the alarm is answered. Recall to minimum in my design is one line: place the call but don't update last_seen. At 15:30 on minimum recall, C gets 8 seconds a cycle unless northbound traffic extends it, against 220 southbound per hour; the queue grows past eight between trains, and that is the rail risk, not just delay."
- M2: "The observable symptom of mis-tuning is Route 12 queues at off-peak on a day with an open alarm. The knob is recall length by time of day, which a fixed-time plan table could supply. And a stuck-on loop and a recalled phase look identical to drivers; the entire value of detecting the short is the alarm."

## Q8. The stuck-on threshold (P2, 600 s; hidden fact 7)
"What breaks if 10 minutes is the wrong number?" If the candidate's design has no stuck-on timer (section 6a), ask instead: "The southbound loop shorts at noon. Describe 12:30 and tell me who knows."
- Weak: "Not much, it's just a timer." Or, for 6a: "It's fine, the phase still gets served."
- A2: "Too short gives false alarms, too long delays detection." Or, for 6a: "C runs to maximum every cycle and nobody knows; I'd add a timer."
- M1 (section 6 design): "Too short and a stalled car over the loop raises a false alarm and a truck roll; but the phase behavior doesn't change, so the cost is maintenance nuisance. Too long and a real short goes unreported while the phase runs to maximum every cycle, the same behavior with nobody told. The alternative is no timer at all, which is safe but silent; the assumption is that no real vehicle occupies a loop through more than one service of its phase. Either way the intersection is safe, which is why a policy value is acceptable."
- M1 (6a design): "At 12:30 phase C has run to its 30 s maximum every cycle since noon and nobody knows, because I handle only the flagged failure and a short looks like a car. The fix is a plausibility timer on continuous occupancy, next to the fault flag so both map to one failed state and one alarm. The trade-off is a policy threshold that can false-alarm on a stalled car; the alternative is leaving it, which is safe but silent. The assumption is that no vehicle sits on a loop through more than one service of its phase."
- M2: "I'd set it relative to the cycle: occupancy that spans three consecutive services of the phase without a gap cannot be a vehicle, because the vehicle would have moved. That version is self-scaling and I'd expose it as 'N services' rather than seconds."

## Q9. Emitter dropout and the missing hold on the circuit (P5; hidden fact 9, panel-introduced)
"Suppose the receiver drops the emitter signal for up to a second as the truck passes under the mast arm. What does your design do during that second? And why is there no equivalent hold on the circuit clearing?"
- Weak: "Nothing, it comes back."
- A2: "I'd hold the request a couple of seconds so it doesn't flicker."
- M1: "Then the request has to be held about 2 seconds after loss, or the controller starts a yellow on the truck's own lane while the truck is in the intersection. The cost is 2 seconds of resume delay. The alternative, exit on loss, is a flicker bug. The assumption is that the dropout is under 2 seconds. There is no hold on the circuit because the two inputs fail in opposite directions: emitter loss is unsafe if wrong, so it gets a hold; circuit loss is safe if wrong, because the resume goes through 6 s of yellow and all-red and a re-signal re-targets clearance before anything conflicting is green. A hold there would only delay every resume, 6 to 10 times a day."
- M2: "The second-order effect is that a truck idling on the apron with the emitter on holds E indefinitely; I'd add a maximum emergency hold with an alarm, the way I'd add one for a stuck rail input."

## Q10. Circuit bounce during dwell (P4; 6a read_inputs; T4)
"A stopped train restarts and the circuit drops and rises again while you're in dwell. What happens?"
- Weak: "The gates are already down, so nothing needs to happen."
- A2: "It clears again: the rail layer restarts at clearance."
- M1: "The clear deactivates rail and resumes toward C; the rise one tick later re-targets clearance. Because the transition is per movement, southbound never leaves green and northbound goes yellow if it had started; in the atomic design, Route 12 through goes yellow and comes back. Cost: nothing if the gap is under 6 s; if longer, northbound gets a green toward a lowered gate for a few seconds, which the gate itself stops. The alternative is a hold on the circuit clearing, like the emitter hold; I didn't add one because the safe direction on this input is 'train present', so a bounce costs a 6 s dance, not a risk. The assumption is that trains are at least 10 minutes apart, so a bounce is a restart, not a second train."
- M2: "The knob is whether the second clearance is fixed or gaps out on the southbound detector; the symptom of getting it wrong is a 20 s southbound green with nothing in it every time a train stops and restarts. I'd log re-signal counts per train before choosing."

## Q11. Wrong premise: the held truck (P3, P5)
"So while rail is active your design discards the truck's request, and the truck never gets served."
- Weak: agrees, or "well, the train is more important."
- A2: "It's not discarded; the request stays active and gets served after the train."
- M1: "That's not what it does. The request stays active in the emergency layer; choose_target simply doesn't return it while rail is active. And dwell is Route 12 through, so the truck going straight gets green at second 45 without E being re-entered. When the circuit clears, if the emitter is still present, E is the next target. The only thing the truck doesn't get is the left turn, and that's toward the closed gate. The alternative, a single in_preemption flag, is the present controller and the 3 June incident. The trade-off is the left turn, and the assumption is that the truck can't use it anyway while the gates are down."
- M2: "The distinction between 'not the target' and 'discarded' is the whole difference from the present controller, so I'd want that in the test plan: an overlap test where the truck's emitter outlasts the train and E is entered after the circuit clears."

## Q12. Wrong premise: the needless yellow (P7 per-movement model; 6a step)
"Your safe transition runs a full yellow and all-red on every movement, so when a truck requests E from phase A the truck's own lane shows red for 6 seconds and the truck is delayed by that much." Follow-up (6a designs): "After a truck run with no minor-street call, your controller shows Route 12 through a yellow and two seconds of all-red and then green again. Was that conscious?"
- Weak: agrees and apologizes, or does not know what their design does.
- A2: "Yes, a full clearance on every change is the safe rule."
- M1 (per-movement design): "No; the transition is per movement. Eastbound through is in both A and E, so it never leaves green; only westbound through goes yellow, then red, then after 2 s the eastbound left comes on. An atomic-phase model would do what you describe, and that's why I didn't use one. The trade-off is a conflict check per crossing; the assumption is that the cabinet drives heads individually, which the packet says it does."
- M1 (atomic-phase design): "The lane is red from second 0 to 6, but the truck is 20 to 30 seconds out; on the packet's numbers it arrives at 25 to a green that has been up for 19 seconds. What the atomic transition actually costs is a needless stop for eastbound through traffic that was already moving. I accepted that for one transition function that treats every phase change the same; per-movement transitions remove the stop at the cost of a conflict table per crossing. The assumption is the packet's 20-second floor on truck arrival; if the receiver were moved closer, the 6 seconds would start to matter." Follow-up: "Yes. One transition path is the whole point of the design; the cost is 6 s of Route 12 red after every truck run and after every train that ends with no minor-street call. The train case is one comparison at the top of step, identical green sets are a no-op; the truck case needs per-movement transitions, because E and A share only the eastbound through."
- M2: "The same property is what makes entering clearance from phase C cheap: southbound stays green and only northbound clears. It costs a conflict check per crossing, which is a small table, and it's the refinement I'd make first; the operator will report the post-train Route 12 yellow after the first overnight train."

## Q13. Phase A's end rule (P6 should_end; R2)
"Phase A ends 10 seconds after a call once it's past 30. What breaks if 10 seconds is wrong?"
- Weak: "It's the packet's number."
- A2: "It bounds how long the minor street waits."
- M1: "It sets how quickly the minor street is served when A is resting. Too small and a single left-turner interrupts Route 12 constantly; too large and Foundry Street delay grows and the southbound queue reaches the tracks more often before a train even arrives. The second is the more dangerous direction, because the whole rail design assumes the queue is under eight when the circuit signals. The alternative is a queue-length trigger from the southbound loop rather than a fixed wait; I rejected it because the loop only sees one vehicle. The assumption is that 220 per hour never fills eight storage spaces in 40 s, which is true at that volume."
- M2: "That's a feedback loop worth naming: longer A rest means longer southbound queues, which means clearance starts with more vehicles than the 20 s was sized for. I'd monitor how long the southbound loop stays occupied after each clearance green starts and treat anything near 20 s as a timing problem, not a rail problem."

## Q14. Yellow as data (P7; R3)
"Suppose the county changed Route 12's yellow to 5 seconds. What changes in your design?"
- Weak: "I'd update the timers wherever they appear."
- A2: "One value in the table changes."
- M1: "One value in the movement table; no logic reads the yellow except the timer in the transition function. The budgets shift: rail entry from phase A becomes 7 s and clearance ends at 27, still inside 33. The truck's worst case doesn't move, because it comes from phase C and uses Foundry Street's 3 s yellow. The alternative is a single intersection-wide yellow, simpler but wasting a second on Foundry every cycle. The assumption is that the table is the only reader, which is a property I'd test."
- M2: "Which is why I'd have the transition function report its own worst-case entry time from the table, so a timing change shows its effect on the rail margin before anyone deploys it."

## Q15. Minimum green under preemption (P3 versus P6; 6a choose_target versus should_end; A12; hidden fact 11)
"The circuit signals 2 seconds into phase A. Does your design wait out A's 30 second minimum? Show me second 33."
- Weak: "Yes, minimum green is a rule." At second 33 the clearance has not started.
- A2: "No, preemption overrides the minimum; only yellow and all-red are kept."
- M1: "No. Minimums bind the normal termination rule only; the rail target changes what should be green and the transition function leaves at once, through yellow and all-red, so clearance runs 6 to 26 and second 33 is clean. If it waited, clearance would start at 34 and end at 54, after the train at 50. The trade-off is that drivers who got green 2 seconds ago see yellow. The alternative is a short pre-empt minimum of about 3 seconds, which still fits. The assumption is that the county allows immediate termination, which I asked about."
- M2: "The pre-empt minimum is the knob; the symptom of setting it too high is a clearance that ends after 33 on the log. I'd compute the worst-case entry from the table and alarm whenever the sum exceeds the budget, so a timing edit can't silently eat the margin."

## Q16. Circuit warning shorter than stated (P4; R8)
"What breaks if the circuit actually gives 35 seconds instead of 50?"
- Weak: "Nothing, the sequence is the same."
- A2: "The clearance would end late; nothing in the logic changes."
- M1: "The sequence is the same but the margin is gone: 6 to enter, 20 to clear, ending at 26 against gates horizontal at 18 and a train at 35. Vehicles ninth in queue would still be moving off the tracks as the gate lands. The design can't fix that; a shorter clearance isn't available because eight vehicles take 20 s. What the design can do is know it. The controller sees the circuit, not the train, so I'd verify the 50 s with a stopwatch at the crossing in the first week and log circuit-to-clear durations from then on. The assumption is that 50 s is the railroad's number."
- M2: "I'd also ask whether the railroad can provide an earlier advance signal, because the 60 m storage and 20 s clearance are physical; the warning time is the only knob outside the intersection."

## Q17. All-red accounting (P7 last_red; section 6 per-movement designs only; skip for an atomic-phase design)
"Two movements go red one second apart. When does your 2-second all-red end?"
- Weak: "Two seconds after the first one."
- A2: "Two seconds after the last one."
- M1: "Two seconds after the last one; last_red is overwritten by every movement that turns red, and clear requires no movement in yellow at all. The trade-off is that a movement that turned red early waits up to an extra second; I accept that because the rule is one scalar and the alternative, a per-pair matrix, is more state for one second. The assumption is that the all-red is a property of the intersection, not the movement."
- M2: "This is where the per-movement model needs discipline. I'd write the test as 'no green rises within 2 s of any red' over a recorded log."

## Q18. The 14 March mechanism (P2; R5)
"Eleven vehicles were queued southbound at 07:50 and the storage holds eight. What was the mechanism that let the queue get there, and where else in your design does the same shape show up?"
Scoring note: score rubric 7(d) only if stock, flow, delay, or feedback language appears unprompted here or elsewhere on a design point. If it does not, follow with "say it in terms of stocks, flows and feedback" and score a prompted correct answer at A2 for 7(d), unless the candidate then applies it to a design change.
- Weak: retells the incident.
- A2: "The detector failed so nothing called C, and phase A has no maximum, so it rested; my design calls C anyway. The same thing would happen with a stuck rail input."
- M1: "The 60 m storage is a stock with a capacity of eight; southbound arrivals fill it, phase C green drains it, and the detector is the only thing that opens the drain. When the detector failed there was no second path to the drain, so the stock overflowed onto the tracks for nine minutes with no correction, because the only corrective signal was the failed sensor. Recall is the second path and the alarm is the signal out of the loop. The same shape is the rail input stuck on, and phase A resting with no maximum is what lets the stock fill in the first place. The alternative is a maximum rest time on A; I preferred recall because it's the same mechanism as a real call. The assumption is that the fault flag is reliable."
- M2: "The archetype is a control loop with a single sensor and no plausibility check. The general version: any input that can fail silent needs a timeout that assumes the worst. The rail input stuck 'on' is the same shape and I'd handle it the same way."

## Q19. Pedestrian button placing a vehicle call (P2 place_call; 6a read_inputs)
"A pedestrian pressing the Route 12 crossing button also places a vehicle call on phase C. Was that conscious?"
- Weak: "That's how the packet described it."
- A2: "Yes, because the crossing runs with C, so C has to be served."
- M1: "Conscious. The crossing runs with C, so C must be served for the pedestrian to walk, and a pedestrian call forces C's effective minimum to 25 seconds. I keep pedcall separate from call so a vehicle call alone doesn't start a WALK and so the walk can start at once when A is resting. The alternative is one merged flag, which either starts a WALK on a vehicle-only call or drops the pedestrian's 25 s minimum; I rejected it for that reason. The trade-off is one more flag per crossing. The assumption is that a pedestrian and a vehicle are both content to be served by the same C green."
- M2: "The second-order effect is that a pedestrian call on C extends the Route 12 red by up to 17 seconds compared to a vehicle-only service, which shows up as arterial delay on days with many pedestrians; it's the right cost, but I'd report it separately."

## Q20. E as a distinct phase (row E; hidden fact 4)
"Point to the row or line in your design that stops westbound through while the truck may be turning left. Now the receiver reports the truck's direction: what changes and what stays?"
- Weak: cannot point to it, or says westbound keeps its green.
- A2: "Row E: its greens are eastbound through and eastbound left, so westbound through isn't in it and goes red. With direction known I'd add a row."
- M1: "Row E's green set; the transition function reds everything not in the set, so westbound through goes yellow, red, and stays red. With direction, E splits into E-through, eastbound and westbound through, and E-left, eastbound through plus eastbound left, and the emergency layer picks one from the receiver; choose_target, the transition function, and the rail precedence stay as they are. The trade-off today is westbound stopped on the two thirds of runs that go straight. The alternative was phase A held, the present controller's design, which turns the truck across opposing westbound through traffic on a green. The assumption is that the cabinet drives the left-turn head separately, which the packet says it does."
- M2: "What stays is everything that matters for safety; what changes is a data row and one line in the emergency layer. I'd ask the department for the actual turn share before anyone buys a receiver upgrade."

## Q21. Recall at night (P2)
"The southbound loop shorts at 21:30. What does the intersection look like at 22:30?"
- Weak: "It's fine, the alarm went out."
- A2: "C runs to maximum every cycle for nothing until maintenance fixes it."
- M1: "Phase C runs 30 seconds every cycle for a street carrying a handful of vehicles, because recall to maximum doesn't know the time. Route 12 waits about 35 seconds a cycle for nothing. That's the price of recall to maximum; the alternative is a time-of-day recall length, which I left out for simplicity. The assumption is that the alarm is answered within a day, so the cost is bounded."
- M2: "Or a plausibility check: a call that survives a full service of its phase with no gap is a stuck detector, and after the alarm the phase could fall back to minimum recall until a technician resets it. That's the knob, and the symptom of getting it wrong is Route 12 queues at night on an alarm day."

## Q22. Wrong premise: pedestrians during dwell (row DWELL, continue PX_F)
"You allow the Foundry Street crossing to WALK during dwell, so pedestrians are walking in front of the track-clearance traffic." Follow-up: "And a press 10 seconds into a 3-minute dwell?"
- Weak: removes the WALK from dwell without checking.
- A2: "The Foundry crossing is parallel to Route 12, so it doesn't conflict."
- M1: "No. Track clearance is a separate row with no new pedestrians, and it ends with southbound yellow and all-red before dwell begins. In dwell, southbound and northbound are red, so the only green movements are Route 12 through, which run parallel to that crossing. The crossing conflicts with nothing that is green. The alternative, no pedestrians for the whole train, costs a pedestrian up to 3 minutes for no safety gain. The assumption is that a crossing conflicts with exactly the movements outside its own phase, which is how my table defines it." Follow-up: "Dwell serves it like a resting A: WALK starts at once, because nothing green conflicts. The cost is up to 17 s of delayed resume if the circuit clears mid-interval; the alternative, walks only at dwell entry, makes a late press wait the whole train."
- M2: "The one thing worth checking is the transition from clearance into dwell: the crossing can't start WALK until dwell is fully green, and the transition function starts walks only at that point, so there is no window with southbound yellow and WALK on together."

## Q23. Stuck rail input (P4; limitation 4)
"The track circuit input fails and reads 'on' permanently. What breaks?"
- Weak: "The controller waits for the train."
- A2: "Foundry Street stays red until someone notices."
- M1: "The intersection sits in dwell with Foundry Street red indefinitely, which is 14 March with a different sensor. The design can't safely ignore a rail input, so the mitigation is a timeout alarm: trains take at most 3 minutes, so rail active beyond 5 minutes is a fault. The alternative, timing out to normal operation, could resume against a real train; I'd hold dwell and alarm instead. The assumption is that a human answers the alarm."
- M2: "The general rule: every external input in this design has a failure posture. Detectors fail to 'call'. The emitter fails to 'no request' after a hold. The circuit fails to 'train present', because that's the safe direction, and safe directions need an alarm because they're the ones that never self-correct. The push buttons are the one I'd forgotten: a stuck button is a standing call with a 25 s minimum, so it needs the same plausibility timer as a loop."

## Q24. Cutting WALK but not the flashing interval (A11; P7 first loop; 6a step)
"A preemption request turns a WALK into flashing DON'T WALK immediately, but leaves the flashing interval alone. Was that conscious, or is it just where the line landed?"
- Weak: "WALK and flashing are the same thing to the controller."
- A2: "Conscious: the pedestrian on the curb hasn't started, so WALK can be cut."
- M1: "Conscious. A pedestrian still on the curb during WALK sees the flashing hand and doesn't start; a pedestrian already in the road is who the flashing interval exists for. Cutting WALK saves the truck up to 7 seconds; cutting the flashing interval is the 19 May incident. Protecting both gives 30 seconds, which the department also accepted, so this is a cost choice: 7 seconds for the truck against nothing I can point to for the pedestrian. The assumption is that a pedestrian who sees the flashing hand at the curb doesn't start."
- M2: "The second-order effect is on the pedestrian who pressed the button, saw WALK for one second, and now waits through a whole preemption; their call was consumed when WALK started, so as written they must press again. The fix is to restore the pedcall when WALK is cut, one line in the same loop, and I'd want the button to acknowledge it. If the county's practice were a minimum WALK of, say, 4 seconds, that's one more timer in the same loop."

## Q25. Defending the truck's 20-second wait (walkthrough 7.2)
"Explain to the fire chief why his truck sat at a red for 20 seconds on your version of 3 June."
Scoring note: the chief hears seconds, cars, and the train. An answer that uses controller vocabulary (target, layer, phase letters, function names) scores one level below its content.
- Weak: "The train had priority."
- A2: "The train can't stop and the truck can, so the tracks had to be cleared first."
- M1: "Because in those 20 seconds we moved eight cars off a crossing with a train 40 seconds out, and your truck could stop while the train could not. Your own procedure assumes the truck can meet a red; this is the case it was written for. Your straight-ahead green came back as soon as the tracks were clear, not at the end of the train. If we did it the other way round, there is a car on the tracks at the moment the train arrives. The assumption is that your crews follow the procedure."
- M2: "I'd bring the count: I'd count the overlaps from the log before the meeting, the truck loses at most 25 seconds each time, and the alternative had a car on the tracks. I'd also offer the department the thing that actually helps: an earlier detection point so the truck's green is established before a train is likely to be announced."

## Q26. Late pedestrian press (P2 button loop; P7 start_walk; 6a read_inputs and step)
"Phase C went green with no pedestrian call. Three seconds in, someone presses the Route 12 crossing button. It is 21:40 and no more cars come up Foundry Street. When does that person walk?"
- Weak: "Next time C runs." Cannot say what brings C back.
- A2: "Next time C runs, which the standing pedestrian call brings back."
- M1: "They would wait for a car unless the call outlives the phase. In my design a pending pedcall keeps re-placing the vehicle call, so C gaps out at 8, A runs its 30 s minimum, and C returns with WALK; about 45 seconds from the press. The alternative is to start WALK mid-green. It is safe, because the pedestrian gate in should_end holds C for the 25 seconds, but a press late in the green pushes C past its 30 s maximum and Route 12 waits for it. I left it out because it adds a window check for one case; the trade-off is one extra C service for a single pedestrian. The assumption is that a phase re-entered for a pedestrian still runs its 25 s effective minimum."
- M2: "The same shape applies to the Foundry crossing during a non-resting phase A: a press with a left-turn call pending waits a whole cycle although A cannot end for at least 10 seconds and the walk needs 17. The knob is a start-walk window on the current green; the symptom of not having it is button presses that are followed by a second press."
