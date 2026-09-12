# Panel grill questions: Halvorsen Tower elevator dispatch

Each question is tied to a decision point in reference-solution.md (pseudocode section S0 to S9, mode table rows M1 to M6, motion table 4.2, pattern table 4.3, or walkthrough 7.x). Answers are written as the candidate would say them. Tags: [conscious] marks a "was that conscious or did it just feel right" question; [breaks] marks a "what breaks if X is wrong" question; [wrong-premise] marks a question whose premise is off and must be pushed back on.

## Q1. You assign by estimated time rather than by distance. Why? (S2 cost/eta; incident 10:20)

Weak: "The closest car is the fastest car, so I pick the closest."

M1: "Distance is a poor proxy here because a stop costs 12 seconds and a floor costs 2, so one stop is worth six floors. At 10:20 car 1 was three floors away with two stops, which is 30 seconds plus door holds, and car 2 was seven floors away with none, which is 14 seconds. My ETA counts floors and stops along the car's actual path. The alternative was distance, which is simpler and needs no path model; I rejected it because the packet's own timing numbers make it wrong by a factor of three."

M2: "Everything M1 said, and the assumption underneath is that 12 seconds per stop is stable. At peak the light curtain pushes holds toward 30 seconds, so my stop cost is understated exactly when it matters. The knob is the per-stop constant; I would replace it with a rolling average by floor and by traffic pattern from the first month of logs. The symptom of mis-tuning is calls being moved between cars by the tick because the assigned car keeps arriving later than predicted."

## Q2. A full car costs infinity. Why not a penalty? [conscious] (S2 cost, third exclusion)

Weak: "A full car can't take anyone, so it's infinite. It seemed obvious."

M1: "It was conscious. A penalty would still let a full car win when every other car is far away, and then it would stop and clear the lamp, which is the 08:41 incident. The exclusion is conditional: a full car that has a drop before the call floor is still eligible, because it will have room by then. The alternative was a large finite penalty, which handles the 'all cars far' case more gracefully; I rejected it because the failure mode of a wrong stop is worse than the failure mode of a longer wait, since a wrong stop also misleads the people waiting."

M2: "Conscious, and I would still call it a first version. Full is a weight threshold, not a fact about whether one more person fits. What breaks is that a car at 76% passes a single person at floor 4 when it could have taken them. I would expose the threshold per car, and I would watch for the symptom on each side: cars leaving the lobby with room means it is too low; repeat presses after a bypass means it is too high. The second-order effect is on the lobby loop: bypasses shorten up trips, which shortens the round trip, which raises lobby throughput."

## Q3. Where did 75% come from? [conscious] (S0 FULL; assumption A1)

Weak: "It's a reasonable number."

M1: "The packet gives me 84% with 12 people at 08:41, so at that point nobody else was boarding. 75% is about 11 people in an 1,100 kg car, which is where people visibly stop squeezing in. It is a guess informed by the one data point in the packet, and it is a per-car constant because car 5 is rated differently. I would not defend the digit; I would defend that it is a weight, that it is per car, and that it is tunable."

M2: "Same reasoning, plus I asked and was told the sensor gives kilograms and no count, so any number in persons is a fiction. I would set it from data: log the load at which hall passengers stop boarding, per car, and set the threshold at the tenth percentile of that. If the panel told me the sensor drifts by 10%, I would widen the band and prefer bypassing late rather than early, because the cost of a wasted stop is also a wasted lamp clear."

## Q4. An empty car may reverse but a loaded one may not. Where is the line, and what if the sensor is off? [breaks] (4.2 direction rule; S5 choose_next; H1)

Weak: "A loaded car shouldn't reverse because passengers would be annoyed."

M1: "The line is the EMPTY threshold, 40 kg. Below it the car has nobody aboard, so reversing costs nobody anything and it gives the dispatcher a car it can turn around immediately, which is what served the floor 9 call at 08:35. Above it the car is committed until its last car call in that direction. If the sensor reads high, empty cars are treated as loaded and the fleet loses flexibility; if it reads low, a car with one person might reverse, which is the 17:05 complaint in miniature. The backstop is that a car with car calls registered is never treated as empty regardless of weight."

M2: "I would add that car calls are the primary signal and weight is the secondary one, so a miscalibrated sensor can only cause harm in the window between someone boarding and pressing their button, which is a few seconds. The second-order effect of allowing empty reversals is more direction changes at peak, which the ETA model already prices as zero, which is slightly optimistic; a reversal takes leveling time. I would put a small constant on it and see if reassignment churn drops."

## Q5. Why exactly one car per call? What if the assigned car gets stuck behind a 30 second door hold? (S1/S2 single assignment; S3 tick; incident 12:10)

Weak: "Otherwise all the cars come, like at 12:10."

M1: "One assignment is what stops the 12:10 pile-up, and it makes the lamp meaningful: it tells the passenger a specific car is coming. The cost is that the assigned car can be delayed. That is what the tick is for: every second it recomputes the best car, and moves the call only if another car is at least 8 seconds faster, so a delay long enough to matter triggers a move but ordinary jitter does not. The alternative is broadcast with first-arrival clearing, which is robust to delay but wastes stops on every other car."

M2: "The interesting failure is opportunistic pickup. If car 2 stops at floor 5 for a car call and an up call at 5 is assigned to car 1, the people will board car 2 regardless of what the lamp says. So my door-open handler clears the call and releases car 1 whenever a non-full normal car opens in that direction. That means the assignment is a plan, not a promise. The knob is REASSIGN_GAIN; set it to zero and calls ping-pong between two cars that alternate being fastest, set it very high and 10:20 comes back with a stale assignment."

## Q6. Your escalation at the service standard. What does it actually change? (S3 tick; S2 lobby_committed exclusion)

Weak: "It bumps the priority of old calls."

M1: "It changes one thing: a call past the standard may pull a car out of the lobby loop during up-peak. Below the standard the lobby-committed cars are excluded for non-lobby calls, so the lobby throughput is protected. Above it they become eligible. This is a starvation guard, the same idea as aging in a priority queue. In systems terms, the lobby is a stock with a fixed inflow at peak; without a floor on lobby capacity the queue grows without bound, and without aging the mid-floor calls starve. Escalation is the coupling between the two."

M2: "I would also say escalation should be rare, and its frequency is the diagnostic. If it fires many times per peak, LOBBY_MAX is too high for the demand, or a car is out of service and the fleet is short. I would count escalations per pattern and show it to the property manager as the number that tells them whether the trade-off they chose is holding. And I would make the standard per floor band eventually, because the top floors have fewer eligible cars."

## Q7. LOBBY_MAX is 3. Why 3, and does it matter? [conscious] (S0; 4.3 UP_PEAK; section 9)

Weak: "Three felt like a good balance."

M1: "It was a deliberate placeholder with a reason. Five cars, one out of service on a typical morning, and I wanted at least one car free to serve mid floors while the rest cycle the lobby. The arithmetic says the lobby cannot be served fully at the busiest five minutes anyway: about 11 people per trip, a two-minute round trip, five cars, is roughly 140 people in five minutes against 190 arriving. So the question is how much of the shortfall lands in the lobby versus on floor 9. That is a policy choice, so I made it a knob with a defensible starting value rather than pretend the algorithm can make it disappear."

M2: "Same, and I would reframe: the property manager cannot fix the peak with dispatch; only staggered start times or more cars fix it. What dispatch controls is who waits. I would show two numbers side by side, lobby queue length and worst mid-floor wait, for LOBBY_MAX of 2, 3, and 4, from simulation on the turnstile log, and let them choose. The second-order effect of a low LOBBY_MAX is that mid-floor down calls at 08:30 get served by cars that then arrive at the lobby with passengers to unload, which lengthens the lobby dwell."

## Q8. You detect peaks from the turnstile rather than the clock. What breaks if the turnstile feed is down? [breaks] (4.3; S3 classify; H10)

Weak: "Then I'd use the schedule."

M1: "Two things break. First, the up-peak state never enters, so cars park spread out and the lobby loop is not protected; the lobby queue gets long. Second, the exit condition never triggers if the feed dies while in up-peak, so the building stays in up-peak all day, which is the holiday-Monday failure. So the classifier has two sources: turnstile rate, and the lobby re-register gap, plus the clock as a fallback that only applies when the feed is absent. The trade-off is complexity against a single point of failure in a feed that the elevator vendor does not own."

M2: "I would also make the fallback visible: if the state was set by the clock rather than by demand, log it, because that is exactly the case where the old controller misbehaved. The knob is the hysteresis band. Too narrow and the pattern flaps every minute at 07:44; too wide and up-peak starts ten minutes late. The symptom to watch is the number of pattern transitions per day; it should be about six."

## Q9. A car stops for a car call at a floor whose hall call is assigned to another car. Your design clears the call. Defend that. (S4 DOORS_OPEN)

Weak: "The doors are open so the people can get in."

M1: "The people will board whether I clear the lamp or not; the door is open in their direction. If I leave the lamp on, car 1 arrives to an empty landing and wastes a stop. So I clear it and release car 1. The assumption is that the car has room, which I check against the same full threshold. The alternative is to keep assignments strict and accept the wasted stop; I rejected it because the wasted stop is pure loss and the lamp would be lying."

M2: "The edge case is a car with room for one when six are waiting. Five people are left with a dark lamp. They press again, a new call registers, and it is assigned fresh, which is correct behavior and costs them one button press. I would not try to detect it, because I cannot count people. If it became a complaint I would re-register the call automatically when the car departs at or above the full threshold from a floor where it just cleared a hall call."

## Q10. So when the full car passes floor 4, the lamp goes out and the passengers press again, right? [wrong-premise] (S4 APPROACH bypass branch; H2)

Weak: "Yes, they press again and it gets reassigned."

M1: "No. That is the current controller's behavior and it is the 08:41 incident. In my design the full car never stops at 4, the lamp stays lit because the call is released and reassigned rather than cleared, and the people at floor 4 see the lamp still on and wait for car 5. Clearing is tied to a non-full car opening in that direction, not to a car passing or opening."

M2: "And I would add that this is the one place where the lamp is the user interface of the algorithm. A lamp that goes out with nobody boarding trains people to press repeatedly, which under the old controller was also how they got a stale call re-evaluated. Under mine, repeated presses are idempotent, so the lamp has to be honest or people lose trust in it. If I wanted a richer interface, a 'car full, next car coming' indicator is the cheap version of a destination display."

## Q11. Out of service outranks fire recall in your precedence. Isn't fire the highest priority in the building? (4.1 rows M1 and M2; H7)

Weak: "Fire should override everything, I'd swap them."

M1: "The ordering is about what the controller can do, not what matters most. A faulted car cannot move; a car with the maintenance key turned and no one aboard is the technician's, and may be mechanically isolated. Sending it a recall command does nothing or, worse, moves a car a technician is standing under. A car whose key is on but which still has passengers is DRAINING, which sits below fire recall, so it does get recalled. The panelist confirmed this ordering matches the fire plan. The alternative is to recall everything and let the drive refuse; I rejected it because the controller would then believe cars are at the lobby that are not."

M2: "The second-order effect is on the fire department's expectation: they want to know which cars are at the lobby and which are not. So out-of-service cars should be reported to the panel as 'not recalled, out of service at floor 14' rather than silently ignored. And I would put an audit on it: any car that is out of service during an alarm gets logged with its position and load so nobody discovers later that a technician had two passengers aboard."

## Q12. Why does a maintenance-keyed car finish delivering passengers instead of stopping now? What if the technician needs it now? (4.1 row M3; S7; walkthrough 7.3)

Weak: "It would be rude to strand people."

M1: "The key is an intent signal, and I asked: the technician expects an empty car. Stopping now reproduces 08:20, where two people were left at floor 9 and three calls were stranded. DRAINING means no new hall work, finish the car calls, then go out of service where the car empties. Hall calls are released the instant the key turns, which is the part that actually fixes 08:20. If the technician needs the car this second, that is the fault path: the emergency stop is a different input and takes effect immediately."

M2: "I would bound DRAINING. A car with a car call for 18 from floor 2 spends 40 seconds draining; that is fine. A car whose passengers keep pressing buttons is not draining. So DRAINING accepts no new car calls after the key turns, and it has a ceiling, perhaps 90 seconds, after which it stops at the next floor, opens, and goes out of service with an alarm. The knob is the ceiling; the symptom is technicians complaining they waited, or passengers complaining they were dumped."

## Q13. You said a loaded car never reverses. Then under fire recall it does. Which is it? (4.2 direction rule; S9; walkthrough 7.5)

Weak: "Fire is an exception."

M1: "It is a different state with a different rule, and the rule is the fire plan's, not mine: return to the lobby without stopping. The direction rule belongs to NORMAL, DRAINING and EXECUTIVE, all of which are moving passengers to destinations they chose. FIRE_RECALL is moving them to the one safe destination. Putting it in the mode table rather than as an exception inside the direction rule means the direction rule has no special cases and the mode table has one line that says 'reverse without opening.' That is the simplification."

M2: "I would add what the passengers experience: their car calls are cancelled, the car stops at the next floor without opening, reverses, and runs to the lobby. That is alarming without an announcement, so the recall command should trigger the in-car annunciator. It is outside my inputs and outputs list, which is exactly the kind of boundary I would raise with the client rather than pretend the algorithm covers it."

## Q14. Your recall always goes to floor 1, so if the fire is in the lobby you deliver everyone to the smoke. [wrong-premise if H8 was asked; fair if not] (S9; H8)

Weak: "The lobby is the recall floor."

M1 (asked H8): "No, the recall floor is a parameter of the fire event: the panel reports the zone, and if the zone is the lobby the alternate floor is 2. The 'moving away from the recall floor' test uses that value. I put it on the event rather than in a constant precisely so the same code handles both."

M1 (did not ask): "That's a fair hit; I assumed a constant. It should be a parameter of the alarm event, and the alarm panel almost certainly reports a zone. I would make the recall floor an input and default it to 1."

M2: "And I would test it: the state table row for fire recall should be exercised with recall floor 2 in the drill, because car 4 does not stop at 2 in an ordinary sense and car 5 does; the served set must include the alternate recall floor for every car, or the plan has a car with nowhere to go."

## Q15. Why no dedicated executive car? And what is the effect on the morning peak of taking a car for 60 seconds? (S8; H3; walkthrough 7.4)

Weak: "A dedicated car would be wasted most of the day."

M1: "Three to five calls a day against 1,450 people in the morning; a dedicated car would cut fleet capacity by 20% on floors 12 to 18 for a service used a few minutes a day. Instead the executive call picks the car with the shortest time including unloading, which at 08:50 is an empty car eight floors away, not the loaded car at the lobby. The effect on the peak is one car out of the loop for about a minute, roughly one lobby trip lost. The lease says priority; the panelist defined it as 60 seconds and no hall stops; the design meets that without a dedicated car."

M2: "The second-order effect is that the empty car heading down at 08:50 was about to serve mid-floor calls; pulling it means those calls go back to the pool and might escalate. So executive calls should show up in the same escalation counter, and if the tenant's usage grows, the numbers will show the cost. I would also expose the eligible set as a policy: whether car 4 alone should be preferred because it makes no low-rise stops, which is a cheap partial dedication during up-peak only."

## Q16. The lease says priority. Your design delivers 11 strangers first. Defend that to the tenant. (S8 exec_eta; H3)

Weak: "The passengers were there first."

M1: "Priority cannot mean carrying people past their floors; that is not a service the building can sell. So the design chooses the car that reaches the executive soonest counting the time to deliver whoever is aboard, and it never sends a car with 11 aboard when an empty car is 16 seconds away. At 08:50 the tenant waited 130 seconds because the old controller chose the nearest car; mine would have served them in 18. The definition of priority I am implementing is the one the property manager gave me: within 60 seconds, no hall stops en route, direct trip once boarded."

M2: "If the tenant pushes, the honest answer is that the only stronger guarantee is a dedicated car, and it costs the rest of the building capacity. I would put both options in front of the property manager with the numbers. And I would log executive wait times so the conversation is about data in a month, not about a lease clause."

## Q17. Car 5 is in independent service and opens at floor 7 where the up lamp is lit. What happens to the lamp, and how do cars 1 to 3 know? (S4 DOORS_OPEN mode check; H9)

Weak: "The lamp clears because a car opened."

M1: "The lamp stays on. Clearing is done by the controller, not by the door, and the door-open handler checks the mode: only a NORMAL non-full car clears a hall call. Cars 1 to 3 do not need to know anything; the call is still pending and still assigned to whichever of them had it. Car 5 was removed from every candidate set when the attendant's key turned, because cost() returns infinity for any non-normal mode."

M2: "The consequence is that floors 3 to 11 run on three eligible cars for two hours a day, and that is the band where 71% of the standard misses already are. I would surface the eligible-car count per floor band as a live number, and I would suggest the deliveries move to before 07:30, because the dispatcher cannot manufacture a fourth car."

## Q18. Car 3 is in maintenance and car 5 is doing a delivery. What is your capacity on floors 3 to 11 and what does the dispatcher do about it? (requirement 1; S2 served set)

Weak: "Cars 1 and 2. It does its best."

M1: "Two cars, 1 and 2, for nine floors, during the morning peak. The dispatcher does nothing special; the cost function already only sees eligible cars. What changes is that escalations will fire more, and that is the correct behavior: the algorithm should degrade visibly, not hide it. The pattern here is that the building's service standard silently depends on staffing decisions nobody thinks of as elevator decisions."

M2: "That is a systems archetype, eroding goals: the standard is missed, the reason is a maintenance schedule and a delivery window, and each is reasonable on its own. I would have the dispatcher emit a capacity warning when the eligible set for any band drops below three during a peak pattern, and give the property manager a rule: no scheduled maintenance and no independent service between 07:45 and 09:15."

## Q19. Car 4 passes floors 3 to 11 without stopping. In your ETA is it nearer or farther for a floor 14 call from the lobby? Was that deliberate? [conscious] (S2 eta; requirement 1; H14)

Weak: "It's the same distance as the others."

M1: "It is usually the fastest, because it cannot make low-rise stops, so its path from the lobby to 14 is 26 seconds of pure travel while car 1 might have three stops in between. I did not do anything special for it; the served set removes floors 3 to 11 from its possible stops and the ETA falls out. That was deliberate in the sense that I chose to model coverage as a served set rather than as a special case, and this is one of the things that decision buys."

M2: "The second-order effect is that during up-peak car 4 becomes the high-rise workhorse and the cost function will keep choosing it for 12 to 18 calls, which is what you want. The risk is the other direction: car 4 is also the only car that can be at floor 12 in 22 seconds from the lobby, so if it goes out of service, the top floors lose their fast car and the standard there will slip first. I would watch the standard by band, not overall."

## Q20. LOAD_W is 10 seconds. What does it represent? [conscious] (S0; S2 cost; assumption A4)

Weak: "Heavier cars should be a bit less preferred."

M1: "Two things, and I am aware it conflates them. A loaded car spends longer at each stop because more people move through the door, and a loaded car is more likely to become full before it arrives, which would force a reassignment later. Ten seconds at full load is roughly one extra stop. The alternative was to model those effects separately; I chose a single term because I have no data to fit two. It is a knob, and I would drop it to zero first when tuning to see whether it is doing anything."

M2: "The honest version is that this is the least defended constant in the design. I would replace it with two things I can measure: door hold time as a function of load from the logs, and the probability that a car at load x becomes full within its next two stops. Until then, 10 seconds is a placeholder with a stated purpose, which is the most I can claim."

## Q21. Why park at the lobby during up-peak but spread out during down-peak? What actually causes bunching? (S6; 4.3 parking)

Weak: "That's where the people are."

M1: "Up-peak demand is one floor, so idle cars should be there. Down-peak demand is every floor with a bias to the top, and cars fill from the top and bypass the lower down calls, so parking spread high means the first car to a top call is close and the cars behind it are not. Bunching is a reinforcing loop: a leading car absorbs all the calls ahead of it and slows down, the trailing car finds nothing to stop for and catches up, and now two cars arrive together. Single assignment breaks the loop at the source, because the trailing car never stops for calls the leading car owns; parking spread just makes the starting positions better."

M2: "I would add a weak repulsion term in the parking choice: an idle car parks at the assigned floor for its pattern, but if another idle car is within two floors it goes one zone further. And I would measure bunching directly as the fraction of hall stops where a second car opened at the same floor within 30 seconds; the 12:10 incident is that metric at its worst."

## Q22. A passenger presses the hall button twenty times. What does your handler do? (S1)

Weak: "It registers twenty calls, but they'd be handled together."

M1: "One call. The handler is idempotent: if a pending call already exists for that floor and direction it returns. That matters because repeated presses were the workaround people used with the old controller, and I do not want a stale press to re-trigger assignment. The registered time is the first press, which is also what the service standard should be measured against."

M2: "The second-order point is that idempotence only holds if my clearing rule is honest, because otherwise a call that was falsely cleared has to be re-registered and its wait time restarts from zero, which makes the reported standard look better than reality. That is a real risk with the old data: the 6.2% figure probably undercounts, because re-pressed calls at 08:41 counted as new calls."

## Q23. Suppose the sensor reports a count, not a weight, or it is 10% off. What breaks? [breaks] (S0 FULL, EMPTY; S5; H6)

Weak: "I'd change the threshold to a number of people."

M1: "If it were a count, the thresholds become 11 people and 0 people and everything else stays, because the design uses the sensor in only two comparisons. If it is a weight and 10% high, cars are treated as full early: they bypass calls they could have taken, and the lobby loop runs shorter trips. Ten percent low: 08:41 comes back for the heaviest loads. The EMPTY threshold is protected by the car-call rule, so an offset does not cause reversals with passengers unless someone boards and does not press a button."

M2: "I would calibrate against known events: an empty car at the end of a run should read near zero, and drift in that reading is the diagnostic. I would also prefer erring on the side of a slightly high reading, because the wasted-stop failure is visible and the bypass-when-there-was-room failure is not, and the whole point of the lamp design is that visible failures are the ones people can act on."

## Q24. Door holds at peak average 25 seconds, not 12. What symptom would you see and what would you tune? [breaks] (S0 T_STOP; S3 tick; section 9)

Weak: "The ETAs would be a bit wrong."

M1: "Every ETA with stops in it is understated by 13 seconds per stop, so the dispatcher systematically prefers cars with stops over idle cars far away; it drifts toward the nearest-car behavior I designed against. The symptom is the tick moving calls from the assigned car to another car after the fact, more often at peak. The tune is T_STOP by pattern, and better, a rolling measured average. The assignment rule does not change; only its constants do."

M2: "It also changes the trade-off at the lobby: if a stop costs 25 seconds, a mid-floor pickup on the way down costs the lobby loop twice what I estimated, so LOBBY_MAX and the escalation threshold interact with T_STOP. That is why I would tune from a simulation on the real log rather than one constant at a time."

## Q25. Show me the state table row for car 5 when the alarm fires during independent service, and then for a car whose maintenance key is on with passengers aboard. (4.1 rows M2, M3, M4; walkthrough 7.5)

Weak: "Independent service ignores everything, so it stays. Maintenance cars are disabled."

M1: "Car 5: independent is row M4, fire is row M2, M2 is checked first, so the mode is FIRE_RECALL; its car calls are cleared and it returns to the lobby. That is the drill failure fixed. The maintenance car with passengers is DRAINING, row M3, also below M2, so it is recalled too and goes out of service when it empties at the lobby. Only a car that is already OUT_OF_SERVICE, row M1, is untouched. The precedence is a single ordered list, so the answer to any 'two modes at once' question is to read the list top to bottom."

M2: "And on reset, every car recomputes from its inputs, so car 5 goes back to independent if the attendant's key is still on, which is what the attendant expects, and the draining car finishes going out of service. The design property I would name is that mode is a pure function of inputs plus one latched value, the executive assignment; there is no flag that can be left set by a path nobody tested."

## Q26. You have 60 seconds with the property manager. What is the design in one sentence, and what is the one decision they have to make? (Effective Writing)

Weak: "It's a smart dispatcher that uses estimated time and handles all the modes."

M1: "Every hall call goes to the car that will actually get there first, counting stops and not just floors, and a car that is full or on a special duty is never that car; the one decision you own is how many cars to dedicate to the lobby loop in the morning, because that number decides whether the lobby queue or the mid-floor wait gets longer."

M2: "Same sentence, and then: the morning peak exceeds what five cars can carry in the busiest ten minutes, so I will show you the lobby queue and the worst mid-floor wait for three settings and you pick; everything else in the design is a constant I will tune from the first month of logs, and the numbers I will report weekly are escalations per peak and standard misses by floor band."
