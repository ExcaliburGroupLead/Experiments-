# Elevator case — candidate's recollection and reconstruction notes

## What the candidate remembers (from Parth, September 2026)

- The case was "write an algorithm for this elevator."
- The packet contained many variables, descriptions, and requirements written as plain English facts, not as a requirements list and not as code.
- The candidate had to figure out which facts were important, which belonged in the pseudocode, and what type of solution to aim for.
- The panel grilled every design choice: "Why did you make this design choice? Was it conscious? Was it subconscious? Did it just sound right, or do you have deeper logical reasoning behind it?"
- Candidate did not pass last year on this case. Expected failure modes, by the candidate's own account: choices made on gut feel rather than stated reasoning; not extracting the important facts from the prose.
- It is likely, though not certain, that the same case will be reused on Monday.

## What the packet almost certainly contained (typical Pariveda-style elevator case)

Derived from the ED reference packet's style and from the mechanics an elevator-control case needs in order to support a 90-minute panel grill:

- A building with a stated number of floors and a stated number of elevator cars, some of which may not serve every floor.
- Hall call buttons (up / down per floor) and car call buttons (destination per car).
- Car capacity as a weight limit or passenger count, with an overload sensor that prevents door close.
- Door open / close timing, travel time per floor, and acceleration facts that make "nearest car" not the same as "fastest car."
- Peak periods: morning up-peak (lobby to upper floors), lunch two-way, evening down-peak.
- Service modes: fire service / emergency recall to the lobby, maintenance or out-of-service cars, a freight or VIP / executive floor mode, and independent service.
- Observed incidents that encode requirements: passengers waiting too long on a mid floor during morning peak; a car reversing direction with passengers on board; a car arriving full and skipping a floor; all cars bunching together.
- Noise: building age, tenant list, construction cost, number of employees, lobby square footage.
- Underspecified facts: whether a car may change direction with passengers aboard; how a hall call is cleared when a full car arrives; what "priority" means for the executive floor; what happens to pending calls when a car goes out of service.
- The task line: design the dispatching and car-control logic, present as pseudocode with a walkthrough, and be ready to defend every decision.

## Reconstruction instructions for the case-00 designer

Build the most plausible Pariveda-style version using the facts above. Make it the hardest of the six: multiple cars, mixed floor coverage, capacity, at least three service modes with a precedence order that the packet leaves ambiguous, peak-time behavior, and at least two incidents that a naive "nearest car" or "pure SCAN" design would reproduce.
