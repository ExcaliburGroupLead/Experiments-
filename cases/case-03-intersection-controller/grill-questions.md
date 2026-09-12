# Grill questions: Route 12 at Foundry Street

Each question names the decision point in reference-solution.md it targets (pseudocode section P1 to P8, phase-table row, or transition row T1 to T11). Answers are written as the candidate would say them.

## Q1. Precedence (P3, line order; T8)
"A train and a fire truck both want the intersection at second 14 on 3 June. Which wins in your design, and why?"
- Weak: "The train, because a train is bigger and can't stop." Cannot say what happens to the truck's request.
- M1: "Rail wins, and the truck's request stays pending rather than being dropped. The reason is asymmetry of consequence: the train cannot stop and the vehicles on the tracks cannot leave without a green, while the fire department's procedure already requires the truck to be able to stop at a red. The trade-off is up to about 20 seconds of truck delay. The alternative, emergency first, holds E until the emitter is gone at about second 43 and starts clearing at 49; the train arrives at 64 with the clearance still running. The assumption this rests on is that the county confirmed rail-first policy, which I asked about."
- M2: everything above, plus: "The precedence is the order of three lines in choose_target, so if the county reversed the policy the change is a reorder, not a rewrite. Second-order effect: the truck sits at a red it was just shown green for, so the fire department will see this as a regression unless they are told the sequence; I'd log every overlap and report the truck delay distribution. I'd revisit if the receiver could be moved further west so the truck's request arrives earlier."

## Q2. Rail truncation of pedestrian clearance (P7, truncate_ok; hidden facts 2 and 3)
"You let the train cut a flashing DON'T WALK short but not the truck. Was that conscious, or did it just feel right?"
- Weak: "Pedestrians are more important than trucks, but trains are more important than pedestrians." Cannot produce a number.
- M1: "Conscious, and it's the one exception in the transition function. Without it, a rail request arriving at the start of the 10 s Foundry crossing clearance takes 10 plus 4 plus 2 seconds to reach the clearance green, so the 20 s clearance ends at 36 s, after the gates are horizontal at 33. For the truck the equivalent worst case is 23 s, which the department accepted. So the numbers, not the hierarchy, decide it. The alternative is no truncation ever, which fails the crossing agreement's 10 s requirement."
- M2: "I'd also say what the pedestrian gets instead: the vehicle movements crossing them are held red until the all-red completes, so the truncation removes 10 s of flashing but never shows a conflicting green. The knob is which crossings the exception applies to: the Route 12 crossing is parallel to the clearance green and needn't be truncated at all. If I were wrong about the 10 s agreement number I'd find out from the crossing agreement itself, and the fix is one boolean."

## Q3. Vehicle green outlasting the pedestrian clearance (A9; P7 parallel_crossing check)
"Your vehicle green stays on until the flashing interval ends and only then goes yellow. Was that a decision or an accident of how you wrote it?"
- Weak: "That's just how the loop came out."
- M1: "A decision. The packet says the flashing interval is the time a pedestrian needs, so the parallel vehicle green ending earlier gains nothing for safety and confuses drivers who see yellow while the crossing is still active. The cost is up to 3 or 4 seconds on every preemption entry from phase C. The alternative is to overlap the yellow with the last seconds of flashing; I rejected it for simplicity, and I know it's a common agency setting."
- M2: "The overlap is the knob I'd expose, because it buys the fire truck the same seconds the non-truncation policy costs. I'd want to know the county's practice before turning it on, because it changes what a pedestrian sees at the moment they reach the curb."

## Q4. Which direction gets the clearance green (row TC; hidden fact 5)
"On the rail signal, which direction of Foundry Street goes green in your design, for how long, and why that one?"
- Weak: "Foundry goes red so nobody drives toward the train." (This is the 2 April design.)
- M1: "Southbound only, for 20 seconds. The vehicles at risk are the ones that already crossed the tracks and queued at the stop line; the tail of that queue is on the crossing once it exceeds eight. Northbound is red because it heads into the gate. Twenty seconds is the packet's figure for eight vehicles to clear, and the budget is 6 seconds to get there plus 20, ending at 26 against gates horizontal at 33."
- M2: "The fixed 20 s is a simplification. It could gap out early on the southbound detector or extend to 25 if the detector still shows vehicles; I kept it fixed because the margin is 7 seconds and a stuck-on detector would otherwise extend it into the train. If the storage ever changes, say the stop line moves, the 20 s and the 8 are the two numbers to re-measure."

## Q5. Left turns during dwell (row DWELL)
"Why are both left turns red while the train passes? The westbound left doesn't go anywhere near the crossing."
- Weak: "It seemed safer to keep it simple."
- M1: "The eastbound left heads into the gate, so it must be red. The westbound left conflicts with eastbound through, so it cannot run alongside dwell anyway; serving it would mean cycling dwell between A and B while the train passes. I chose to hold Route 12 through for the whole train because that's the movement with no alternative and the fire truck's movement. The cost is westbound left delay of up to 3 minutes."
- M2: "If the county wanted the westbound left served during long trains, dwell becomes a two-phase mini-ring, A and B-without-eastbound-left; that's a new phase row and no change to the transition logic. I'd want the train length distribution before adding it."

## Q6. Resume phase after preemption (P6 ring_resume; T6, T9)
"The circuit clears. Your controller goes to phase C. Why not back to the phase it interrupted?"
- Weak: "It felt fair to go back where we were."
- M1: "Because 'where we were' has been served the whole time: dwell is phase A, and E is most of phase A. C and B have been red for up to 3 minutes and a platoon of 15 to 25 vehicles is about to arrive southbound. So the resume rule is 'first of C, B, A with a call', which is the most starved first. The alternative, next in sequence, would sometimes serve A again for another 30 seconds."
- M2: "The subtle case is the interrupted phase's pedestrian call: a pedestrian who pressed the button for the Route 12 crossing before the train has waited through it, and my rule serves them first because the pedcall is a call on C. I'd measure post-train queue clearance time and adjust C's maximum, which is the knob."

## Q7. Recall to maximum on detector failure (P2; hidden fact 6)
"A failed detector makes its phase run to maximum every cycle. Why maximum and not minimum?"
- Weak: "Because the county said so."
- M1: "Because with the detector gone I can't see the queue, and the afternoon peak needs more than 8 seconds; the cost is 30 seconds of Route 12 red per cycle for an empty street at other times. Minimum recall under-serves the queue we know exists at 15:00; maximum recall over-serves at 21:00. Between a delay cost and a capacity cost with no data, I took the delay cost on the heavier road because it's bounded and visible, and the alarm bounds its duration to a business day."
- M2: "The observable symptom of mis-tuning is Route 12 queues at off-peak on a day with an open alarm. The knob is recall length by time of day, which a fixed-time plan table could supply. And I'd note that a stuck-on loop and a recalled phase look identical to drivers; the entire value of detecting the short is the alarm."

## Q8. The 10-minute stuck-on threshold (P2, 600 s; hidden fact 7)
"What breaks if 10 minutes is the wrong number?"
- Weak: "Not much, it's just a timer."
- M1: "Too short and a stalled car over the loop, or a queue that never fully clears at peak, raises a false alarm and a truck roll; but the phase behavior doesn't change, so the cost is maintenance nuisance. Too long and a real short goes unreported while the phase runs to maximum every cycle, which is the same behavior with nobody told. So the number trades alarm noise against time-to-detection; either way the intersection is safe, which is why I was comfortable picking a policy value."
- M2: "I'd set it relative to the cycle: occupancy that spans three consecutive services of the phase without a gap cannot be a vehicle, because the vehicle would have moved. That version is self-scaling and I'd expose it as 'N services' rather than seconds."

## Q9. The 2-second emitter hold (P5; hidden fact 9)
"You hold the emergency request 2 seconds after the signal is lost. Conscious?"
- Weak: "Seemed like a safe buffer."
- M1: "Yes; the receiver drops the signal for up to a second under the mast arm, and without the hold the controller would start a yellow on the truck's lane while the truck is in the intersection. Two seconds covers the dropout and costs two seconds of resume delay. The alternative is to treat loss as immediate exit, which is exactly a flicker bug."
- M2: "The second-order effect is that a truck idling on the apron with the emitter on holds E indefinitely; I'd add a maximum emergency hold with an alarm, the way I'd add one for a stuck rail input."

## Q10. Re-signal during dwell (P4; T4)
"A stopped train restarts and the circuit rises again while you're in dwell. What happens?"
- Weak: "The gates are already down, so nothing needs to happen."
- M1: "The stage resets to CLEAR and the target becomes TC again, so southbound gets a 20 s green to clear whatever queued in the storage while the train sat. That falls out of P4 without a special case; the only thing that matters is that the gates are still down, so the storage holds at most 8 and the clearance is quick."
- M2: "If the gates actually rose between the two signals, vehicles may have crossed and the queue could exceed 8, which is the case the design handles; if they didn't, the clearance is harmless. Either way I'd rather clear than not."

## Q11. Wrong premise: the held truck (P3, P5)
"So while rail is active your design discards the truck's request, and the truck never gets served."
- Weak: agrees, or "well, the train is more important."
- M1: "That's not what it does. The request stays active in the emergency layer; choose_target simply doesn't return it while rail is active. And dwell is Route 12 through, so the truck going straight gets green at second 45 without E ever being entered. When the circuit clears, if the emitter is still present, E is the next target. The only thing the truck doesn't get is the left turn, and that's toward the closed gate."
- M2: "The distinction between 'not the target' and 'discarded' is the whole difference from the present controller, so I'd want that in the test plan: an overlap test where the truck's emitter outlasts the train and E is entered after the circuit clears."

## Q12. Wrong premise: the needless yellow (P7 per-movement model; designer note 1)
"Your safe transition runs a full yellow and all-red on every movement, so when a truck requests E from phase A, the truck's own lane shows red for 6 seconds."
- Weak: agrees and apologizes.
- M1: "No; the transition is per movement. Eastbound through is in both A and E, so it never leaves green; only westbound through goes yellow, then red, then after 2 s the eastbound left comes on. An atomic-phase model would do what you describe, and that's why I didn't use one."
- M2: "The same property is what makes entering TC from phase C cheap: southbound stays green and only northbound clears. It costs a conflict check per crossing, which is a small table."

## Q13. Phase A's end rule (P6 should_end; R2)
"Phase A ends 10 seconds after a call once it's past 30. What breaks if 10 seconds is wrong?"
- Weak: "It's the packet's number."
- M1: "It sets how quickly the minor street is served when A is resting. Too small and a single left-turner interrupts Route 12 constantly; too large and Foundry Street delay grows and the southbound queue reaches the tracks more often before a train even arrives. The second is the more dangerous direction, because the whole rail design assumes the queue is under 8 at the moment the circuit signals."
- M2: "That's a feedback loop worth naming: longer A rest means longer southbound queues, which means the track clearance starts with more vehicles than the 20 s was sized for. I'd monitor the queue count at the circuit signal and treat any reading above 8 as a timing problem, not a rail problem."

## Q14. Yellow as data (P7; R3)
"Suppose the county changed Route 12's yellow to 5 seconds. What changes in your design?"
- Weak: "I'd update the timers wherever they appear."
- M1: "One value in the movement table. No logic reads the yellow except the timer in drive_signals. The budgets shift: rail entry from phase A becomes 7 s and clearance ends at 27, still inside 33. The truck's worst case doesn't move, because it comes from phase C and uses Foundry Street's 3 s yellow, and noticing that is the point of keeping yellow per movement rather than per intersection."
- M2: "Which is why I'd have the transition function report its own worst-case entry time from the table, so a timing change shows its effect on the rail margin before anyone deploys it."

## Q15. Flash entry timing (P8; T10)
"It's 23:00 and a pedestrian is halfway across Route 12. What does the controller do?"
- Weak: "It goes to flash; the pedestrian has flashing DON'T WALK."
- M1: "It finishes the clearance first. Flash is a target like any other, and the transition function won't yellow the parallel vehicle green while the crossing is in FDW; after that, yellow, all-red, then flash outputs. Same logic delays flash entry while a preemption is active; it's the priority layer refusing to set flash.active, not a special case."
- M2: "The exit at 05:00 is the riskier end: all-red for 6 s then phase A, and if a train is coming at 05:00:03, TC outranks A from the first tick after exit. I'd test exactly that boundary."

## Q16. Circuit warning shorter than stated (P4; R8)
"What breaks if the circuit actually gives 35 seconds instead of 50?"
- Weak: "Nothing, the sequence is the same."
- M1: "The sequence is the same but the margin is gone: 6 to enter, 20 to clear, ends at 26 against gates horizontal at 18 and the train at 35. Vehicles that were ninth in queue would still be moving off the tracks as the gate lands. The design can't fix that; it's a warning-time problem. What the design can do is know it: log the time from circuit signal to end of clearance against the train arrival time and alarm if the margin is under some threshold."
- M2: "I'd also ask whether the railroad can provide an earlier advance signal, because the 60 m storage and 20 s clearance are physical; the warning time is the only knob outside the intersection."

## Q17. All-red accounting (P7 last_red)
"Two movements go red one second apart. When does your 2-second all-red end?"
- Weak: "Two seconds after the first one."
- M1: "Two seconds after the last one; last_red is overwritten by every movement that turns red, and clear requires no movement in yellow at all. The alternative, per movement, would let a new green start 1 s after the last red, which is the rule the packet forbids."
- M2: "This is where the per-movement model needs discipline: the all-red is a property of the intersection, not the movement. I'd write the test as 'no green rises within 2 s of any red' over a recorded log."

## Q18. Defending the truck's 20-second wait (walkthrough 7.2)
"Explain to the fire chief why his truck sat at a red for 20 seconds on your version of 3 June."
- Weak: "The train had priority."
- M1: "Because in that 20 seconds we moved eight cars off a crossing with a train 40 seconds out, and the truck could stop while the train could not. The truck was still through 20 seconds earlier than it would have been in a collision scene. The department's own procedure assumes the truck can meet a red; this is the case it was written for. And the truck's straight-ahead movement came back on as soon as the tracks were clear, not at the end of the train."
- M2: "I'd bring the count: this overlap happens a few times a year, the truck loses at most 25 seconds, and the alternative had a car on the tracks. I'd also offer the department the thing that actually helps: an earlier emitter detection point so E is established before the circuit is likely to arrive."

## Q19. Systems view of 14 March (P2; R5)
"Describe 14 March in terms of stocks, flows, and feedback."
- Weak: retells the incident.
- M1: "The southbound queue is a stock; arrivals are the inflow; phase C green is the outflow. The detector is the sensor that opens the outflow. When it failed open, the outflow valve never opened, the stock grew for 9 minutes, and nothing in the loop corrected it because the only corrective signal was the detector itself. The fix is a second path to the valve, which is what recall is, plus a signal out of the loop to a human, which is the alarm. Phase A resting is the same loop from the other side: it rests because nothing tells it not to."
- M2: "The archetype is a control loop with a single sensor and no plausibility check. The general version: any input that can fail silent needs a timeout that assumes the worst. The rail input stuck 'on' is the same shape and I'd handle it the same way."

## Q20. Pedestrian button placing a vehicle call (P2 place_call)
"A pedestrian pressing the Route 12 crossing button also places a vehicle call on phase C. Was that conscious?"
- Weak: "That's how the packet described it."
- M1: "Conscious. The crossing runs with C, so C must be served for the pedestrian to walk; and a pedestrian call forces C's effective minimum to 25 seconds, which is above C's 8 second minimum. The design keeps pedcall separate from call so that a vehicle call alone doesn't start a WALK and so the walk can be served immediately when A is resting."
- M2: "The second-order effect is that a pedestrian call on C extends the Route 12 red by up to 17 seconds compared to a vehicle-only service, which will show up as arterial delay on days with many pedestrians; it's the right cost, but I'd report it separately."

## Q21. E as a distinct phase (row E; hidden fact 4)
"Why is the emergency phase its own row rather than phase A held?"
- Weak: "So the truck can turn left."
- M1: "Because the truck may turn left and the receiver can't say, so the safe set is eastbound through plus eastbound left with westbound stopped. Phase A held would leave the truck turning through opposing traffic at 60 km/h. The cost is that westbound Route 12 stops for every run, including the two thirds that go straight. Making it a row in the same table means entry and exit use the same transition logic as every other phase."
- M2: "If the receiver were upgraded to report intended direction, E would split into two rows and the layer would pick one; nothing else changes. I'd ask the department how often trucks actually turn before proposing that."

## Q22. Recall at night (P2; P8)
"The southbound loop shorts at 21:30. What does the intersection look like at 22:30?"
- Weak: "It's fine, the alarm went out."
- M1: "Phase C runs to 30 seconds every cycle for a street carrying a handful of vehicles, because recall to maximum doesn't know the time. Route 12 waits about 35 seconds a cycle for nothing until flash at 23:00. That's the price of recall to maximum, and it's the reason I'd consider a time-of-day recall length as the first refinement."
- M2: "Or a plausibility check: a call that survives a full service of its phase with no gap is a stuck detector, and after the alarm the phase could fall back to minimum recall until a technician resets it. That's the knob, and the symptom of getting it wrong is Route 12 queues at night on an alarm day."

## Q23. Wrong premise: pedestrians during dwell (row DWELL, peds PX_F)
"You allow the Foundry Street crossing to WALK during dwell, so pedestrians are walking in front of the track-clearance traffic."
- Weak: removes the WALK from dwell without checking.
- M1: "No. Track clearance is a separate row with no pedestrians, and it ends with southbound yellow and all-red before dwell begins. In dwell, southbound and northbound are red, so the only green movements are Route 12 through, which run parallel to that crossing. The crossing conflicts with nothing that is green."
- M2: "The one thing worth checking is the transition from TC into dwell: the crossing can't start WALK until dwell is fully green, and drive_signals starts walks only at that point, so there is no window with southbound yellow and WALK on together."

## Q24. Stuck rail input (P4; limitation 4)
"The track circuit input fails and reads 'on' permanently. What breaks?"
- Weak: "The controller waits for the train."
- M1: "The intersection sits in dwell with Foundry Street red indefinitely, which is 14 March with a different sensor. The design can't safely ignore a rail input, so the mitigation is a timeout alarm: trains take at most 3 minutes, so rail.active beyond 5 minutes is a fault. What the controller does after the alarm is a policy question; I'd hold dwell and alarm rather than resume normal operation against a possibly real train."
- M2: "I'd frame the general rule: every external input in this design has a failure posture. Detectors fail to 'call'. The emitter fails to 'no request' after a hold. The circuit fails to 'train present', because that's the safe direction, and safe directions need an alarm because they're the ones that never self-correct."

## Q25. Cutting WALK but not the flashing interval (A12; P7 first loop)
"A preemption request turns a WALK into flashing DON'T WALK immediately, but leaves the flashing interval alone. Was that conscious, or is it just where the line landed?"
- Weak: "WALK and flashing are the same thing to the controller."
- M1: "Conscious. A pedestrian still on the curb during WALK sees the flashing hand and doesn't start; a pedestrian already in the road is the one the flashing interval exists for. So cutting WALK costs nobody anything and saves the truck up to 7 seconds; cutting the flashing interval is the 19 May incident. The worst case for the truck goes from 30 to 23 seconds because of it. The alternative, protecting both, is safer only in the sense of being more conservative, not in any way I can point to."
- M2: "The second-order effect is on the pedestrian who pressed the button, saw WALK for one second, and now waits through a whole preemption; their call is retained and served on resume, and I'd want the button to acknowledge it. If the county's practice were a minimum WALK of, say, 4 seconds, that's one more timer in the same loop."
