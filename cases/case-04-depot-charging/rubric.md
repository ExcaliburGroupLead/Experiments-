# Rubric: Harrow Street Depot overnight charging

Scored against EF 4.0 M1 expectations (see reference/ef-expectations.md). Weights sum to 100. The pass line and hard-fail list are at the bottom. A panelist scores each dimension 1 (Below A2), 2 (A2), 3 (M1), 4 (M2) and multiplies by the weight; a dimension scored 3 earns full M1 credit for it.

Throughout, "the incidents" means: 12 March (536 kW at 18:00), 14 April (vans 17, 23, 31 unplugged and short), 3 May (van 08 holding F3 at 100 percent, van 41 never charged), 19 May (van 26 target not raised after the 05:30 route change).

---

## 1. Requirements extraction (weight 15)

- Below A2: reads the packet as a story. Lists plug counts and prices but does not state that the van must reach route plus 12 kWh by departure, or that 300 kW is a limit the system must enforce. Treats the $54,000 van price or the 61 drivers as inputs.
- A2: produces a list of facts and constraints. Includes the departure rule, the two plug rates, the knee at 64 kWh, the tariff windows and the demand charge. Misses that the number of plugs (28) is smaller than the fleet (48) is itself a requirement to move vans, or lists it without drawing the consequence. Does not connect the 1,700 kWh figure to feasibility.
- M1: separates facts, constraints, objectives and open questions explicitly. States the objective order (departure first, then demand charge, then tariff) as something to confirm. Notices the contradiction between "maximum demand 300 kW" and "536 kW recorded" and flags it as a question, not a typo. Computes 1,700 kWh against the cheap window and says whether a normal night fits. Names the noise and sets it aside.
- M2: also notices that the fast plugs installed on 2 March precede the 12 March spike and names the causal link; reads the pilot's 19 May failure as a missing state transition rather than an attendant error; identifies that two of the four incidents are plug-assignment failures, not power failures, and says so before designing.

Indicators a panelist writes down:
- "Wrote 'route + 12 by departure' as R1 and cited the sentence" / "never wrote the departure rule down."
- "Said 536 vs 300 is a question" / "did not notice."
- "Computed 1,700 kWh / 9 h = 189 kW" / "never used the 1,700 figure."

## 2. Quality of clarifying questions (weight 15)

- Below A2: asks for numbers already in the packet (battery size, plug count) or asks nothing. Asks "what should the system do" rather than "what is true."
- A2: asks about missing numbers: when routes are published, how long a move takes. Gets useful answers but does not ask the causality questions. Does not ask whether 300 kW is physical or contractual.
- M1: asks at least three of the five first-two-minute questions in hidden-info.md (H1 through H5), and asks them as tests of an assumption ("if the attendant cannot move vans, my design changes completely, so: can he?"). Asks what a missed departure costs against the demand charge so the objective order is grounded. Asks what "does not depart below" means when it cannot be met for everyone.
- M2: also asks questions that reframe: "the dispatcher's 04:30 review and my scheduler are deciding the same thing; which one is the decision-maker for a short van?" or "is the fix here software, or is it 20 more plugs, and what does a plug cost?" Asks whether departures can slip (H6) and whether every van resumes after a pause (H7) without being prompted.

Indicators:
- "Asked H1 (breaker vs contract) in the first two minutes" / "assumed breaker."
- "Asked H2 (who moves vans) before designing plug logic" / "assumed one plug per van."
- "Asked H5 (cost of missed route vs demand charge)" / "ordered objectives by feel."

## 3. State and data modeling (weight 15)

- Below A2: no state model; vans have a "charging" boolean. Plugs are not modeled. No representation of a van that is present but unplugged.
- A2: a state list for vans (on route, plugged, charging, done, departed) with events, but no explicit state for an unplugged present van, or plug states copied from the packet's four words without deciding which the system owns. Waiting and paused are separate states with separate code, or a single state without a reason. Route change is not an event in the model.
- M1: a state table with events on every transition. Has an UNPLUGGED (present, no plug) state because the 14 April vans need one. Has the TARGET_REACHED to needs-charge transition on route change because of 19 May. Decides consciously whether waiting and paused are one state and can say why. Models the plug as a resource with a queue or equivalent, not just a status. Replan is idempotent and driven by the data, not by flags.
- M2: also derives state from data ("TARGET_REACHED means need is zero now") rather than recording history, and identifies the one place history is needed (no_pause vans that were charging). Models the attendant as a resource with a service time. Uses stock and flow language for the night: energy needed is a stock drained by the budget flow, with the attendant's move latency as a delay.

Indicators:
- "State table has an unplugged-present state" / "vans are either on route or on a plug."
- "Route change is an event that can move a done van back to needing charge" / "route change handled by a flag or not at all."
- "Merged waiting and paused with reasoning" / "two states, two code paths, could not say why."

## 4. Algorithm correctness (weight 15)

Tested against the incidents. The candidate's design does not need to match the reference; it needs to produce a better outcome on each incident and the candidate must be able to trace it.

- Below A2: the design charges every plugged van at full rate on plug-in, or has a cap with no ordering (first come first served under the cap). On 12 March it draws 536 kW, or on 14 April it never charges van 17. Cannot trace the arithmetic.
- A2: enforces a cap and orders vans by departure time or by deficit. 12 March is fixed by a hard "no charging before 21:00" or by the cap alone. 14 April is fixed only if the candidate assumed moves and built a rule for them; often not. Traces one incident with numbers, with errors in the knee or the rates.
- M1: computes need and time-to-finish per van using both plug rates and the knee. Orders by something that accounts for both deadline and charge time (slack, latest start, or equivalent) and can say why not pure deadline and why not pure deficit. Uses the cheap window by a rule, not a hard-coded hour, and the rule works in the morning too. Issues move requests when a van reaches target and another waits. Re-runs on route change. Traces 12 March and 14 April with whole numbers and gets a better result on both; traces 19 May and shows what the system says at 05:31.
- M2: also gives the demand cap a soft behavior with a stated escalation order (tariff before demand charge before missed departure) and the monthly ratchet. Handles the infeasible night with a deliberate victim rule tied to the dispatcher's preference. Scores plugs by the chain behind them or otherwise makes plug assignment and power allocation one decision. Points out where the greedy rule is weak (bunching at the end of the window) and what the secondary rule would be.

Indicators:
- "12 March walkthrough: 10 kW at 18:00, 240 at 21:00, arithmetic correct" / "still 536, or no numbers."
- "14 April: van 17 gets a plug by a stated mechanism at a stated time" / "van 17 never gets a plug."
- "19 May: target rises, state changes, alert with options at 05:31" / "no path from done back to charging."
- "Ordering key includes charge time" / "pure departure order."

## 5. Edge-case handling (weight 10)

- Below A2: no edge cases considered, or edge cases handled by adding a flag each time the panel names one.
- A2: handles plug fault and route change when prompted, each with a special branch. Does not consider what happens when the night is infeasible, or answers "raise the cap."
- M1: unprompted, addresses at least three of: the infeasible night (who goes short and who is told), plug fault, the no_pause vans, a van that arrives after 21:00, the provisional target before routes are published, the departure that slips. Each is handled by the general mechanism where possible and the candidate says which ones needed a special rule and why.
- M2: also names the second-order cases: churn between queues, request backlog when many vans finish at once, the first night of the billing month, a driver who unplugs early. Says which ones are real risks and which are theoretical, and how they would detect each in the logs.

Indicators:
- "Infeasible night: named a victim rule and a report time" / "said 'raise the cap' and stopped."
- "Plug fault: van re-enters the seeker set" / "not handled."
- "Provisional target before 20:00: stated" / "assumed routes known at arrival."

## 6. Ability to defend decisions (weight 20)

The heaviest dimension. Scored on the grill, not on the design.

- Below A2: "it felt right," "that's the usual way," restates the decision as its own justification. Changes the design when challenged without saying why the new version is better. Accepts a wrong premise (Q5, Q15, Q24 in grill-questions.md) and starts fixing a problem the design does not have.
- A2: gives a local reason for each decision ("slack is more accurate than deadline") but cannot name the alternative or the trade-off. Handles anticipated follow-ups only. Pushes back on a wrong premise only when it is obvious.
- M1: for each major decision (ordering key, deferral rule, demand cap behavior, state merge, move requests) names the alternative rejected, the trade-off accepted and the assumption it rests on. Answers at least two "what breaks if" questions with a specific consequence rather than "I'd adjust it." Pushes back on at least one wrong premise with the actual rule. Uses systems language at least once where it fits (the fast plugs as a fix that fails; the ratchet as a feedback loop; the attendant as a delay).
- M2: also reframes at least one question (Q9: the problem is plug count, not scheduling; Q17: victims versus matching), names the knob and the symptom of mis-tuning for at least two decisions, and says "I would change this if X, and here is how I would find out X" at least once.

Indicators:
- "Named alternative and trade-off for the ordering key" / "'slack is better' with no alternative."
- "Pushed back on Q15 with the actual key" / "accepted the premise and added a fix."
- "Said what breaks if 300 kW is a breaker" / "'nothing, I never exceed it.'"
- "Used fixes-that-fail or equivalent for the March fast plugs" / "no systems vocabulary."

## 7. Communication (weight 10)

- Below A2: reads the pseudocode top to bottom. No walkthrough, or a walkthrough with no numbers. Cannot say in one sentence what the system decides.
- A2: presents pseudocode then a walkthrough. Numbers present but the panel has to ask what the walkthrough proves. Open questions are not stated.
- M1: leads with the decision model in three sentences (what runs, when, on what key), then the state table, then the pseudocode, then a walkthrough on the packet's own incidents with whole-number arithmetic, then the open questions and assumptions. Can explain the design to the attendant in two sentences (Q25). Says what is out of scope and why.
- M2: also tailors the same design to the three audiences (attendant, dispatcher, the person who owns the utility contract) with a different lead sentence each, and closes with what the monthly page would show.

Indicators:
- "Led with the decision model" / "started with line 1 of the pseudocode."
- "Walkthrough used the packet's own vans and numbers" / "invented a toy example."
- "Two-sentence attendant explanation was usable" / "could not."

---

## Pass line for M1

Weighted score of 70 or more, with:
- Algorithm correctness (dimension 4) at 3 or above: the design must produce a better outcome on 12 March and 14 April and the candidate must trace both.
- Ability to defend (dimension 6) at 3 or above: at least two alternatives named, at least one wrong premise pushed back on, at least one "what breaks if" answered with a specific consequence.
- No hard fail.

A candidate with a design different from the reference (for example, a static departure-order design with derated plugs) can pass if the walkthrough shows it fixes the incidents and the candidate states the trade-off against a slack-based design without prompting. A candidate with the reference design who cannot say why slack rather than deadline does not pass dimension 6.

## Hard fails

Any one of these fails the case regardless of the rest:

1. The design draws more than 300 kW on the packet's own 12 March evening (for example, charges every plugged van at full rate on plug-in, or has no cap on total draw).
2. The design has no mechanism by which van 41 (present, unplugged, 46 kWh route, 06:00 departure) ever gets a plug while van 08 sits at target on F3, and the candidate, when asked, says this is out of scope without proposing where the decision would live.
3. The design has no path from a van that has reached its target back to charging when its route changes, so 19 May recurs, and the candidate does not fix it when the panel walks through the 05:30 event.
4. The candidate cannot do the charge-time arithmetic for one van on one plug (need, rate, knee) when asked, so no walkthrough is possible.
5. The candidate treats the 300 kW limit as hardware-enforced without asking and, when told it is contractual, does not add enforcement to the design.
6. Every design decision under grilling is justified by "it seemed reasonable" or by restating the decision. This is the failure mode the case exists to catch; a correct design with no articulated reasoning fails.
