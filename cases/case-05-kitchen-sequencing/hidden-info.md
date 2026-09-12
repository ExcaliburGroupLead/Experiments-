# Hidden information: Fulton Row Kitchen, Order Sequencing

Facts the packet does not state. The panelist gives each one only when asked a question close enough to the one listed. Tags: DESIGN-CHANGING (the design must differ once this is known) or DISTRACTOR (a candidate may ask, the answer does not change the design).

## The facts

### H1. Starting before a courier is assigned
- Question: "Am I allowed to start cooking before the app assigns a courier? One app says 'begin preparation' on dispatch; is that an instruction?"
- Tag: DESIGN-CHANGING
- Answer: The text is advisory. No app penalizes or prevents starting earlier. Nothing about the order changes at dispatch except that an ETA becomes visible.
- Effect: The plan must have two phases. Before dispatch the order is planned against the quoted time (receipt + 20 or 45); at dispatch the target is replaced by the courier ETA and the plan is redone. A design that waits for dispatch makes every chicken thigh order late (dispatch at minute 12 plus 8 cook plus 2 pack is 22, past the 20-minute quote). A design that ignores the ETA reproduces the 14-minute courier wait.
- If never asked: the panelist waits until the walkthrough, then asks "your 18:42 order has no courier until 18:44; what did your system do between 18:42 and 18:44, and why?" A candidate whose design does nothing until dispatch is then walked into the thigh arithmetic.

### H2. What the apps measure
- Question: "When the courier ETA is later than the quoted ready time, which one should I cook toward? What does the app penalize?"
- Tag: DESIGN-CHANGING
- Answer: Each app tracks two kitchen metrics: an order is "late" if the ready button is pressed more than 5 minutes after the quoted time, and a "courier wait" is recorded if the courier waits more than 5 minutes after arrival. Kitchens with poor metrics are ranked lower in the app. No app measures food temperature; that shows up only as customer ratings and refunds.
- Effect: The target ready time becomes min(courier ETA, quoted + 5). When the ETA is far past the quote, the design must choose between the late metric and fries age, and should expose that choice as a knob rather than bury it.
- If never asked: the panelist asks in the grill "the courier ETA is 12 minutes after the quoted time; when is your order ready and how old are the fries at handoff?" and scores whether the candidate can see the conflict at all.

### H3. Rejecting or delaying orders
- Question: "Can the kitchen refuse an order or push its quoted time back? What does the busy toggle do?"
- Tag: DESIGN-CHANGING
- Answer: The busy toggle adds 10 minutes to the quoted time on all new orders from all three apps for the next 30 minutes. It does not touch orders already received. An individual order can be rejected within 2 minutes of receipt; each rejection counts against the kitchen's ranking. Orders cannot be rejected after 2 minutes.
- Effect: There is an admission-control knob. The design should project lateness for open orders and recommend or trigger busy mode when projected lateness crosses a threshold, and the threshold is a decision the candidate must defend. Without this fact the candidate has no lever except sequencing.
- If never asked: the panelist asks "at 18:30 you have 30 open orders and the grill is projected 9 minutes behind; what does your system do?" A candidate with no lever says "they will be late", which is scored as missing a boundary of the system.

### H4. Remake policy and what "ready" means
- Question: "When one item is remade at packing, what happens to the order's other items? Are they resent if they go past hold?"
- Tag: DESIGN-CHANGING
- Answer: Policy is that an order is ready only when every item is present and within its hold limit. If the remake pushes a companion item past its hold limit, that item is also remade. Fries almost always are (3 minutes of remake time on a 5-minute hold leaves no room). Burgers usually are not.
- Effect: The remake branch is a re-plan, not a restart: the new finish time is now plus the remade item's cook time, and the hold guard is run backward over the items already at the pass to decide which companions to refire. "Ready" is a derived state, not a button.
- If never asked: the panelist asks "a burger fails at pack; its fries have been at the pass 3 minutes; walk me through your states for the next 5 minutes." A design where the order simply goes back to in-progress with no hold check is scored as incomplete.

### H5. How a chicken thigh counts on the grill
- Question: "The grill holds 6 patties and a thigh is larger. How many patty positions does a thigh take?"
- Tag: DESIGN-CHANGING
- Answer: A thigh takes 2 patty positions. A double burger is two patties cooked as two items.
- Effect: Station capacity has to be counted in units, not items, and a thigh cannot start until 2 adjacent units are free. In the 17:40 incident, a grill with one free position could not take the thigh, which is part of why it waited 6 minutes.
- If never asked: the panelist asks "your grill has one free position and the next item by your rule is a thigh; what happens?" A design that counts items rather than units either overloads the grill or has no answer.

### H6. Mixing item types in a fryer basket
- Question: "Can one basket hold fries from two different orders? Can fries and tenders share a basket?"
- Tag: DESIGN-CHANGING
- Answer: A basket may hold fries from any orders up to 3 portions; the basket comes out when the fries are done. Fries and tenders never share a basket because the cook times differ.
- Effect: The fryer dispatch is a batching decision per basket: pick the item type by earliest deadline, then fill the basket with same-type items whose start window is open, in deadline order. A second order's fries riding along in a basket may come out earlier than their own window, so the design must check that they will still be within hold at their own pack time, or leave them out.
- If never asked: the panelist asks "two orders each need one fries, one due in 4 minutes and one in 9; does your fryer make one basket or two, and how did it decide?"

### H7. When the fryer cleaning cycle may run
- Question: "Does the cleaning cycle have to happen at a fixed time? Can it be delayed? Can it be skipped?"
- Tag: DESIGN-CHANGING
- Answer: The cycle must start by 21:00 and cannot be skipped. It may be started any time after 14:00. Once started it runs 12 minutes and cannot be paused.
- Effect: The cycle becomes a schedulable job with a deadline that occupies the whole fryer. The design chooses the earliest 12-minute window before 21:00 in which no queued fryer item has a start window overlapping it, and re-plans if new orders make the chosen window infeasible. The cook stops choosing.
- If never asked: the panelist asks "it is 18:20, the cook wants to filter the oil, and you have 6 orders with fries due in the next 15 minutes; what does your system say?"

### H8. Courier reassignment
- Question: "How much can the ETA move in one update? Does the courier ever change?"
- Tag: DESIGN-CHANGING
- Answer: The ETA can move by up to 8 minutes in a single update. On 6% of orders the app reassigns to a different courier, and the new ETA is typically 8 to 15 minutes later than the old one. This can happen after the food is at the pass.
- Effect: Re-planning must handle a target that moves later after items are done: run the hold guard backward over items at the pass and refire what will not survive (fries), while holding what will (burgers, up to 10 minutes, then into the cabinet if packed). A design that only re-plans unstarted items leaves fries to die at the pass.
- If never asked: the panelist asks "the courier is reassigned at 17:53 with a new ETA of 18:06 and the thigh and fries are both at the pass; what do you do with each?"

### H9. Wave packing for large orders
- Question: "Can part of a big order be packed before the rest is cooked, and held in the cabinet?"
- Tag: DESIGN-CHANGING
- Answer: Yes. Orders of more than 12 items are packed in catering trays; a tray can be packed and placed in the cabinet as soon as its items are ready. The 25-minute cabinet limit runs per tray. Fries in a large order are still cooked last.
- Effect: A large order can be split into waves that each take a fraction of a station, with each wave packed into the cabinet. Without this fact, spreading 12 patties over 16 minutes breaks the 10-minute burger hold, and the candidate has to choose between blocking the grill and serving cold burgers.
- If never asked: the panelist asks "you spread the 12 patties over four waves; the first wave is 12 minutes old when the last comes off; is that within hold?" A candidate who has not thought about hold on the big order is caught here.

### H10. Event capture at the stations
- Question: "How does the system know when an item actually starts or comes off a station? Do the cooks tap something?"
- Tag: DISTRACTOR
- Answer: Each station has a screen. The cook taps "start" when placing an item; "done" is inferred from the cook time unless the cook taps it earlier or later. The packer taps "packed" or "fail" per item.
- Why it does not change the design: The event model is the same either way; it confirms that item-level start and done events exist, which the design should already assume. The only consequence is a tolerance on inferred done times.

### H11. Second packer
- Question: "Is there ever more than one packer?"
- Tag: DISTRACTOR
- Answer: A second packer works 18:00 to 21:00.
- Why it does not change the design: Pack is a station with a capacity parameter; capacity 2 in the evening is a number, not a structure.

### H12. Cancellations
- Question: "Can a customer cancel? What happens to items already cooking?"
- Tag: DISTRACTOR
- Answer: Customers can cancel within 3 minutes of receipt; about 1% of orders. Anything cooking is finished and discarded.
- Why it does not change the design: A cancel event drops queued items and marks the order cancelled. It adds a row to the state table, not a decision.

### H13. Ingredient sharing across brands
- Question: "Are the brands really one line? Does a Smashline patty differ from a Golden Cluck patty?"
- Tag: DISTRACTOR
- Answer: One line, one inventory. The brand only affects packaging.
- Why it does not change the design: Items are scheduled by station and cook time; brand is a label.

### H14. Rent, followers, ticket value, the delisted app
- Question: "Does the rent or the brand size matter to what I am designing?"
- Tag: DISTRACTOR
- Answer: No. They are context. The kitchen is not being asked to decide which brand to favor.
- Why it does not change the design: A candidate who proposes prioritizing Smashline orders because of its following has invented a requirement.

### H15. Oven cycle boundaries
- Question: "Are the oven cycles on fixed clock times, or does a cycle start when the first pizza goes in?"
- Tag: DISTRACTOR
- Answer: Fixed from open: cycles start on the hour and every 6 minutes after. The cook can stop and restart the oven, which resets the boundary, but this is rarely done.
- Why it does not change the design: The oven is a batch station with discrete start times either way. The design rounds a pizza's latest start down to a boundary; resetting is an operator action outside the algorithm.

## Questions a strong candidate asks in the first two minutes

1. "Can I start an order before the courier is assigned, and once the ETA shows, is it the courier or the quoted time I am cooking toward?" (H1, H2)
2. "How many grill positions does a chicken thigh take, and can a fryer basket mix orders or item types?" (H5, H6)
3. "What can the kitchen do to push back: does the busy toggle change quoted times, and can an order be refused?" (H3)
4. "When one item is remade, what happens to the others at the pass, and can a big order be packed in parts into the cabinet?" (H4, H9)
5. "Does the fryer cleaning have a deadline, and how far can a courier ETA move once it is shown?" (H7, H8)
