# Rubric: Fulton Row Kitchen, Order Sequencing

Scored against EF 4.0 M1 expectations (ef-expectations.md). Each dimension is scored Below-A2 / A2 / M1 / M2 using the descriptions below, then converted to points: Below-A2 = 0, A2 = 50%, M1 = 75%, M2 = 100% of the dimension weight. Articulated reasoning is rewarded over correctness alone, subject to the hard-fail list, which is applied first.

## Hard fails (fail the case regardless of the rest)

1. The design starts items when the order is received (tickets at receipt) with no per-item timing. This reproduces the 17:40 cold-fries incident and the 18:42 courier wait.
2. The design has no mechanism that ties items of one order to a common finish time (no target, no window, no anchor). Fries and thigh are sequenced independently.
3. The design lets the 12:10 20-item order occupy the full grill or both fryer baskets ahead of small orders with nearer deadlines, or splits it without addressing the burger hold limit when asked.
4. The candidate cannot say when the algorithm runs (what event triggers a decision). A design presented only as "loop over stations every second" with no event model.
5. The candidate cannot trace their own design on the 17:40 order when asked to, or the trace produces fries more than 5 minutes old at packing.
6. The candidate never asks whether cooking may start before the courier is assigned, or which of quoted time and ETA governs, and the design silently assumes one without stating it as an assumption.

## Dimensions

### D1. Requirements extraction (weight 15)

- Below-A2: Lists the stations and cook times, misses that hold limits are constraints, treats the incidents as color. Includes rent, followers, or ticket value as inputs, or proposes prioritizing Smashline because of its following.
- A2: Extracts stations, capacities, cook times, hold limits, quotes, and ETA visibility. Reads the incidents as requirements only partially: gets "fries must not be early" from 17:40 but misses that 12:10 shows wasted slack (ready 24 minutes early) rather than just blocking.
- M1: Maps every incident to a requirement, including pack FIFO as a second cause of the 12:10 lateness, the cabinet as a second buffer, the unmarked fries cups as an identity requirement, and the "cook chooses" sentence about the filter as a scheduling gap. Explicitly names the noise and sets it aside.
- M2: Everything at M1, plus notices that the apps' tablet buttons (accept, busy, ready) are the only levers the kitchen has and asks what each does before designing. Frames the 18:42 and 17:40 incidents as the same cause (start at receipt) seen from two sides.
- Indicators a panelist writes down: (a) did the candidate write "hold limit" as a constraint per item before drawing anything; (b) did they say why 24 minutes early matters; (c) did they list the noise facts by name.

### D2. Quality of clarifying questions (weight 15)

- Below-A2: Asks for numbers already in the packet, or asks nothing about starting before dispatch, thigh size, or the busy toggle.
- A2: Asks about starting before the courier is assigned (H1) and about thigh size (H5). Does not ask about the apps' metrics (H2), the busy toggle (H3), or wave packing (H9). Questions are about missing numbers, not about causality.
- M1: Asks H1, H2, H3, H5, H6, and at least one of H4, H7, H9 in the first ten minutes, and asks them as design questions ("if the ETA is later than the quote, what is the kitchen penalized for?"). Recognizes at least one distractor as a distractor when told.
- M2: Asks the questions that test causality in the incidents: "was the 18:42 wait caused by the grill being full or by those seven orders having been started too early?" Asks about the boundary of the system: what the kitchen can push back to the app (H3), and whether ETAs can be trusted per app (H8).
- Indicators: (a) count of DESIGN-CHANGING facts surfaced by question (M1 needs at least 6 of 9); (b) did any question mention what the app measures; (c) did the candidate state what they would assume if a question was not answered.

### D3. State and data modeling (weight 15)

- Below-A2: Order-level states only (received, cooking, done). No item state, so "fries done, thigh cooking" is not representable and the mix-up incident cannot be prevented.
- A2: Item states exist (queued, cooking, done, packed) and an order state derived from them. Remake handled as "back to cooking" with no hold check on companions. Station capacity counted in items, not units, so the thigh is wrong.
- M1: Item states with a holding state that carries done time; order states with a remake branch (S8) that re-enters in-progress rather than restarting; station capacity in units with the thigh at 2; a pass-slot identity on every item. Can say which event causes each transition. "Ready" is a derived state (all items holding and within hold), not a button.
- M2: Everything at M1, plus the station-down state as a first-class job with a deadline (the filter cycle), the cabinet as a second hold resource with its own clock, and the observation that the remake path and the ETA-jump path are the same transition (anchor moved later). Names the pattern (single source of truth for item identity; event-driven transitions).
- Indicators: (a) is there a state table with events on the rows; (b) is there a done_at timestamp on items; (c) can the candidate answer "what state is the order in when the burger fails at pack and the fries are at the pass" in one sentence.

### D4. Algorithm correctness (weight 20)

- Below-A2: FIFO per station, or "fire fries last" as a fixed rule with no timing. Produces cold fries on 17:40 or a 14-minute wait on 18:42 when traced.
- A2: A target time per order exists and items are started relative to it, but the target is the quoted time only and does not update on ETA (courier wait on 18:42 shrinks but does not go away), or the fries rule is "start when the last other item has X minutes left" without a general window. Large order handled by a per-order cap with no waves and no answer for the burger hold. Filter cycle left to the cook.
- M1: Backward schedule per order from min(ETA, quoted plus tolerance), per-item latest start and earliest start derived from cook time and hold, EDF per station gated by earliest start and units, reanchor on late start, waves plus cabinet for large orders, re-plan on ETA movement with a hold check on items at the pass, and the filter as a scheduled window. Traces correctly on 17:40 (fries 4 minutes old), 18:42 (wait 0 to 2 minutes), and 12:10 (small orders on time).
- M2: Everything at M1, plus the dependency rule that a short-hold item's window opens only after the order's longer items have actually started, basket batching across orders with a rider hold check, the oven as boundary-rounded batch slots with the rounding direction justified, and admission control through projection and the busy toggle with the actuation lag named.
- Indicators: (a) the three walkthrough outcomes as numbers; (b) whether earliest_start exists and where its width comes from; (c) whether the algorithm is presented as event handlers.

### D5. Edge-case handling (weight 10)

- Below-A2: None considered, or every edge case is a new if-branch.
- A2: Handles courier arrived early (promote the order) and remake (recook the item). Misses ETA moving later after items are done, thigh needing two adjacent units, mixed baskets, cancellation, and the filter cycle.
- M1: Handles ETA later after items are done (refire fries, keep the thigh), thigh unit fit and starvation, basket riders and the hold check, remake with companion refire, station down, cancellation, courier before ready. Each handled by the same plan/reanchor/guard mechanism rather than a special case, and the candidate says so.
- M2: Everything at M1, plus identifies the cases the design still gets wrong (overload, cabinet capacity, cooks not tapping) and says how each would be detected in operation.
- Indicators: (a) does the ETA-later-after-done case get the hold check; (b) count of edge cases handled by the general mechanism versus by a special branch; (c) did the candidate volunteer a case the panel had not asked about.

### D6. Ability to defend decisions (weight 15)

- Below-A2: "It felt right", "that's standard", or restates the decision as its own justification. Cannot name an alternative for EDF, for backward scheduling, or for the idle-station rule.
- A2: Gives a local reason for each decision ("fries are quick so they go last") and handles follow-ups that were anticipated. Cannot say what the idle-station rule trades off or what assumption the target time rests on. Accepts at least one wrong-premise question (Q8, Q16) without pushing back.
- M1: For every questioned decision: names the alternative, the trade-off, and the assumption. Pushes back on both wrong-premise questions with reference to the pseudocode. Identifies at least one of their own knobs as a guess (LATE_ALERT, tie-break) and says what would tell them it is wrong. Uses systems vocabulary correctly at least once (stock of items at the pass, the ETA delay, the S12 reinforcing loop).
- M2: Reframes at least one question (the cook's "wasted capacity" objection as reserved capacity; the big order's quote as a contract problem; the busy toggle as a controller with lag). States a second-order effect for at least two decisions. Says "I would change the design if X, and here is how I would find out X" unprompted.
- Indicators: (a) tally of decisions defended with alternative plus trade-off plus assumption; (b) did the candidate push back on Q8 and Q16; (c) did the candidate name a knob and its mis-tuning symptom.

### D7. Communication (weight 10)

- Below-A2: Reads pseudocode top to bottom; walkthrough is skipped or done on an invented order rather than the packet's.
- A2: Presents the pseudocode then a walkthrough on the 17:40 order. Decision model is implied, not stated up front.
- M1: Leads with the model in two sentences (one finish time per order, one window per item, stations pick earliest deadline), then the state table, then the pseudocode, then walkthroughs on at least two packet incidents with times in a table, then open questions and knobs. Uses whole-minute arithmetic the panel can follow.
- M2: Everything at M1, adapted to the panel: anticipates the overload objection before it is raised, shows the alternative design and why it was not chosen, and closes with what to instrument in the first week.
- Indicators: (a) was the model stated before the code; (b) were walkthrough times in a table with events on the rows; (c) did the candidate end with knobs and open questions rather than with the last line of pseudocode.

## Scoring

| Dimension | Weight |
|---|---|
| D1 Requirements extraction | 15 |
| D2 Clarifying questions | 15 |
| D3 State and data modeling | 15 |
| D4 Algorithm correctness | 20 |
| D5 Edge-case handling | 10 |
| D6 Defense of decisions | 15 |
| D7 Communication | 10 |
| Total | 100 |

Points per dimension: Below-A2 0, A2 half weight, M1 three-quarters weight, M2 full weight.

## Pass line for M1

- No hard fail.
- Total of 68 or more.
- D4 and D6 both at M1 or above (an undefended correct design and a well-defended wrong design both fail).
- No dimension at Below-A2.

A candidate who scores M1 on D6 and A2 on D4 (for example, the target never updates on ETA but every decision is defended with alternative and trade-off) sits at the line and the panel decides on whether the D4 gap was a conscious simplification the candidate named, or an oversight.
