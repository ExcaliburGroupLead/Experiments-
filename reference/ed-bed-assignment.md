# Reference packet: Northgate Regional Emergency Department — Bed Assignment

This is the target format for every practice packet. Neutral, factual, third person, present tense. Requirements are embedded in prose and never labeled. Noise, conflicts, and underspecified facts are present but unmarked.

---

## Northgate Regional Emergency Department: Bed Assignment

The emergency department operates 34 beds. Bed types: 22 general beds; 6 negative-pressure isolation rooms; 4 pediatric bays located in the east hall; 2 resuscitation bays adjacent to the ambulance entrance. Pediatric bays are used for adult patients during high-volume periods. No written policy governs this practice.

Patients arrive by two channels. Walk-in patients are triaged at the front desk and assigned an acuity score from 1 to 5, where 1 is the highest acuity. Ambulance patients are announced by radio 5 to 15 minutes before arrival with an estimated acuity score. Ambulance patients are expected to be assigned a bed at the time of arrival. In the most recent quarter, 11 ambulances were diverted to another facility because no bed was available. The stated target for diversions is zero.

Bed assignment is currently performed manually by the on-shift charge nurse using a whiteboard. Recorded incident: a patient triaged at acuity 2 (chest pain) waited 94 minutes for a bed while two patients with lower acuity who had arrived earlier were assigned beds that opened during that interval. The department's left-without-being-seen rate is 9%, concentrated among acuity 4 and 5 patients with waits exceeding three hours.

Bed turnover: when a patient is discharged from a bed, the bed system marks the bed as open immediately. Housekeeping requires approximately 20 minutes to clean a general bed and longer for an isolation room. Patients have been walked to beds that had not yet been cleaned.

Acuity is not static. A patient's acuity may change while waiting. The triage nurse reassesses waiting patients at approximately 30-minute intervals; this interval lengthens during high-volume periods.

Placement rules in effect: patients under 16 are placed in pediatric bays. Patients flagged as potentially infectious are placed only in negative-pressure rooms; if all negative-pressure rooms are occupied, the patient waits regardless of acuity. Patients already occupying a general bed are sometimes reclassified as infectious after laboratory results return and must be relocated to a negative-pressure room.

Available integrations: the arrival board (walk-in triage entries and ambulance radio calls) and the housekeeping application (cleaning start and completion events). Budget allocated for a software solution: $180,000. Average daily census: 140 patients. Peak arrival window: 16:00 to 22:00.

Task. Design the decision logic for bed assignment. Given the set of arriving and waiting patients, the state of each bed, and the events available from the integrations, specify what the system decides, when it decides it, and why. Present as pseudocode with a walkthrough. Be prepared to explain the reasoning behind each design decision and to address edge cases.

---

## Annotation of the reference (for designers, not for candidates)

What this packet does, and what every practice packet must do:

- **Noise**: the $180,000 budget, the 140 daily census, the whiteboard, the "east hall" location. None of these change the algorithm.
- **Underspecified / conflicting**: "approximately 20 minutes and longer for an isolation room" (how much longer?); pediatric bays used for adults "with no written policy" (is that allowed, and when?); "expected to be assigned a bed at time of arrival" versus "diverted because no bed was available" (is a reservation on radio call allowed?); acuity reassessment interval "lengthens" (is the system or the nurse the source of truth for acuity?).
- **State-transition problem**: bed lifecycle. Discharged → marked open immediately → actually dirty → cleaning → clean. The naive design assigns dirty beds.
- **Prioritization / tie-break**: acuity versus arrival time (the 94-minute incident), plus the LWBS problem among low-acuity patients (pure acuity ordering starves them).
- **Breaks the naive approach**: infectious reclassification of an already-placed patient forces a relocation, which means the algorithm must handle a patient who holds a bed and also needs one. Ambulance pre-announcement means the system must reason about future arrivals, not just present ones.
- **Framing**: "what the system decides, when it decides it, and why" — the answer is event-driven, not a batch loop.
