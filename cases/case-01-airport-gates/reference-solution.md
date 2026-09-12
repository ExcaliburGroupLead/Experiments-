# Reference solution: Cedar Ridge Regional Airport, Gate Assignment

This is one strong M1 answer, not the only one. The panel scores the reasoning behind each choice, and this document names that reasoning so a panelist can tell a matching argument from a matching guess.

## 1. Requirements extracted from the packet

Each requirement is mapped to the packet sentence it came from.

1. Gate compatibility by aircraft size is a hard constraint. "Gates 1 through 4 accept regional and narrow-body aircraft. Gates 5, 6, and 7 accept all three sizes... gate 9 accepts regional and narrow-body aircraft." The 2 September incident shows what happens when it is not enforced.
2. International arrivals must be gated at 8 or 9. "International arrivals are processed only there." Whether international departures also need those gates, and whether domestic flights may use them, is not stated (hidden H5, H6).
3. Gates can be out of service. "Gate 7 was out of service for jet-bridge repair from 1 to 12 September." How much notice the system gets is not stated (hidden H15).
4. The unit of work is a turn, not a flight: an arrival and its paired departure use the same gate unless towed. "Each arriving aircraft departs again as a later flight after a turnaround; the inbound-to-outbound pairing is fixed the night before."
5. Gate occupancy has a minimum length by size: 35 / 45 / 90 minutes. "Scheduled turnaround times are 35 minutes for regional aircraft, 45 minutes for narrow-body, and 90 minutes for wide-body." Actual occupancy is max(turnaround, time to scheduled departure), and departure delays extend it.
6. Long-stay aircraft may be towed off and back; the trigger and window are undefined. "Aircraft that remain on the ground for extended periods are towed to a remote stand and towed back before departure; the duty controller decides which." (hidden H3)
7. Tows take 20 minutes and there are two crews. Tow time is a real cost in the timeline; crew count is a limitation to state, not to model.
8. A gate needs a clear gap after pushback, 10 minutes nominal, longer after a wide-body at gates 5 through 8. "Ground crews require a gate to be clear for 10 minutes between one aircraft's pushback and the next aircraft's arrival... The jet bridges at gates 5 through 8 are longer and take additional time to reposition after a wide-body departs." (hidden H1)
9. Gate assignments are published to passengers from check-in (3 hours before departure) and changes have a cost; there is an implied hard cutoff at boarding. "Gate numbers appear on boarding passes at check-in... Gate changes are announced... Airline station managers have objected to gate changes announced after boarding has begun." (hidden H2)
10. The system receives events, not a batch: ETA updates every ~2 minutes, landing, pushback, departure delay messages (median 38 minutes' warning), equipment swaps, cancellations, jet bridge docked/undocked. "Available events: ..." The design must be event-driven.
11. Passenger count and connecting count are available 2 hours before arrival and are the only data that can justify one aircraft outranking another. "...the passenger count and the number of passengers connecting to a departure within 60 minutes."
12. Taxiway holds are the top-level failure metric. "Taxiway holds... are reported to the airport board monthly; the target is zero."
13. Remote stands are a legitimate but costly fallback: 25 minutes unloading versus 10, buses, and (from the 901 incident) a late departure. "Passengers at a remote stand are bused; unloading there takes approximately 25 minutes against 10 at a gate."
14. A departure delay must propagate to the gate timeline and to every later reservation on that gate. 9 September: the 16:32 delay message was the trigger nobody acted on.
15. Assignments must have a single source of truth with an overlap check. 14 August: radio reassignment plus printed plan produced two aircraft for gate 2.
16. Equipment swaps must re-validate compatibility. 2 September.
17. When two aircraft contend for one gate, arrival order is the wrong tie-break. 27 August: 118 (31 connecting) lost to 126 (3 connecting) and 19 passengers missed their connection.
18. A gate held all afternoon by a long-stay aircraft is a resource the design must be able to recover. 27 August: gate 2 occupied 13:20 to 19:10.

Noise, deliberately excluded: 210,000 square feet, opened 1987, 2,400 parking spaces, 1.9 million annual passengers, $4.1 million concession revenue, "61 changes in August" (a baseline to beat, not a rule), 38-minute median (a calibration fact for how much warning to expect, not a design input).

## 2. Assumptions (stated to the panel before the pseudocode)

A1. Buffer is 10 minutes, except 15 after a wide-body departs gates 5 through 8 (H1).
A2. The algorithm may change a gate until boarding starts (STD minus 40 for regional and narrow-body, minus 60 for wide-body). After that the turn is locked and only a human can move it (H2).
A3. An aircraft with scheduled ground time over 120 minutes is tow-eligible. Tow-off needs deplaning first (15 minutes, 30 for wide-body) plus 20 minutes of tow; tow-back must be complete 45 minutes before STD (H3). Tows are performed on demand, when a placement needs the window, not by rule. Reason: a tow costs two ramp movements and tug time, and most days the window is not needed. The alternative (tow every eligible aircraft) is simpler to explain and is a legitimate choice; it is noted in section 9.
A4. A landed aircraft may hold on the taxiway at most 15 minutes; after that it goes to a remote stand (H4).
A5. Only international arrivals need a customs gate. A domestic flight may use gate 8 or 9 when free, at a cost (H5, H6).
A6. Re-plan on conflict, not on every ETA tick; ETA movements under 5 minutes that create no overlap are absorbed (H7).
A7. Gate release happens at pushback; the jet-bridge undock event is confirmation of physical state, not the release trigger (H9).
A8. Taxi-in from landing to gate takes 5 minutes; it is a constant here and would be per-runway in a real system.
A9. Weights in the cost function are configuration, with defaults given in section 6. They are the operator's knobs.

## 3. Data structures

```
Gate       : id, sizes_allowed {regional, narrow, wide}, customs (bool), status {IN_SERVICE, OUT_OF_SERVICE},
             timeline : sorted list of Interval by start
Stand      : id, timeline (same shape; stands have no size limit and no buffer)
Interval   : turn_id, start, end, release        // release = end + buffer(gate, turn.size)
             phase {FULL, ARRIVAL, DEPARTURE}     // ARRIVAL/DEPARTURE only when a turn is split by a tow
Turn       : id, inbound_flight, outbound_flight, size, intl_arrival (bool),
             eta, std, pax, connecting,
             state (see section 4), gate_id, stand_id, hold_since,
             announced (bool, true once boarding passes carry the gate), locked (bool)
Event      : type, time, payload  (see section 5)
Config     : TURN[size], BUFFER(gate,size), BOARD_LOCK[size], HOLD_LIMIT, TOW_ELIGIBLE,
             TOWBACK_BY, TOW, DEPLANE[size], REPLAN_THRESHOLD, TAXI, weights W
```

The gate timeline is the single source of truth. The printed plan, the whiteboard, and the display boards are views of it. A manual reassignment is an event applied to the timeline, subject to the same overlap check as any other placement (requirement 15).

## 4. State model

### Turn lifecycle

| From | Event | To | Notes |
|---|---|---|---|
| SCHEDULED | nightly plan built | PLANNED | has a gate interval; not yet announced |
| PLANNED | check-in opens (STD minus 180) | ANNOUNCED | gate is on boarding passes; changes now cost |
| ANNOUNCED | boarding starts (STD minus BOARD_LOCK) | LOCKED | algorithm may not move it |
| any pre-landing | ETA_UPDATE / DEP_DELAY / EQUIP_SWAP | same state, interval revised | may trigger re-placement of this or other turns |
| PLANNED / ANNOUNCED | GATE_OOS on its gate, or displaced | UNPLACED | must be placed again; alert if no gate found |
| PLANNED / ANNOUNCED / LOCKED | LANDED, gate free by now + TAXI | TAXIING_TO_GATE | assignment committed |
| PLANNED / ANNOUNCED / UNPLACED | LANDED, no gate free by now + TAXI | HOLDING | hold_since = now; timer set for HOLD_LIMIT |
| HOLDING | gate becomes free (PUSHBACK on a compatible gate) | TAXIING_TO_GATE | first in priority order wins |
| HOLDING | HOLD_TIMER fires | TAXIING_TO_STAND | remote stand; passengers bused |
| TAXIING_TO_GATE | DOCKED | AT_GATE | jet bridge docked confirms physical presence |
| AT_GATE | tow-off scheduled and deplaned | TOWED_OFF (at stand) | gate interval split; gate free between phases |
| TOWED_OFF | tow-back complete (STD minus TOWBACK_BY at latest) | AT_GATE | departure phase |
| AT_GATE | PUSHBACK | DEPARTED | gate goes to BUFFER for BUFFER(gate,size) minutes |
| any | CANCEL | CANCELLED | both legs; interval removed |

### Gate state (derived from the timeline at time t, not stored separately)

| State | Definition |
|---|---|
| OUT_OF_SERVICE | status flag set; no intervals valid after the out-of-service time |
| OCCUPIED | an interval with start <= t < end whose turn is AT_GATE or TAXIING_TO_GATE |
| BUFFER | an interval with end <= t < release (aircraft has pushed back, gate not yet clear) |
| RESERVED | next interval starts after t; gate is physically empty but promised |
| FREE | no interval covers t and none starts before t + the length of the interval being considered |

Deriving gate state from the timeline, instead of storing a flag, is the decision that prevents 14 August: there is no way to write "gate 2 is free" without checking what is already on gate 2.

## 5. Decision points: when the algorithm runs and what triggers it

| Trigger | Time | Decision |
|---|---|---|
| Nightly build | 21:00 | Place every turn on a gate timeline, most constrained first (fewest compatible gates, then earliest ETA). |
| DEP_DELAY message | when received (median STD minus 38) | Extend the interval; if it now overlaps the next reservation on that gate, re-place the next reservation (never the delayed aircraft, which is physically at the gate). This is the 9 September trigger. |
| ETA_UPDATE | every ~2 minutes | Absorb if movement < REPLAN_THRESHOLD and no overlap. Otherwise revise the interval and resolve any overlap. |
| EQUIP_SWAP | when received | Re-validate size compatibility; if the gate no longer fits, unplace and re-place. If it still fits, recompute the release time (a narrow-to-wide swap lengthens the turnaround and the buffer). |
| CANCEL | when received | Remove the turn's interval; retry any HOLDING or UNPLACED turns. |
| GATE_OOS | when received | Evict every interval from the out-of-service time; re-place evicted turns in priority order. |
| GATE_RTS (return to service) | when received | Retry HOLDING, UNPLACED, and stand-assigned turns. |
| LANDED | from tracking feed | Commit the assignment if the gate will be free by now + TAXI; otherwise place with deadline now + HOLD_LIMIT; if nothing is feasible, hold if a gate frees within the limit, else go to a stand now. |
| HOLD_TIMER | hold_since + HOLD_LIMIT | Send to stand. |
| PUSHBACK | from tracking feed | Set interval end = now, release = now + buffer; retry HOLDING turns in priority order. |
| MANUAL_REASSIGN | controller action | Same feasibility check as any placement. Reject with the conflicting turn named, or apply atomically with the displaced turn re-placed. |
| Placement fails | inside place() | Try displacement: tow off a tow-eligible aircraft whose window works, or move an unlocked, un-landed reservation to another gate (one level deep, no chains). |

Two things to notice. First, nothing runs on a clock except the nightly build and the hold timer. Second, the algorithm never moves a turn that is LOCKED or physically at a gate; conflicts are resolved by moving the party that can still be moved. That is the rule that decides who yields in every conflict, and it is worth stating out loud.

## 6. Pseudocode

```
CONFIG
  TURN         = {regional: 35, narrow: 45, wide: 90}
  BUFFER(g, s) = 15 if s == wide and g.id in {5,6,7,8} else 10
  BOARD_LOCK   = {regional: 40, narrow: 40, wide: 60}
  HOLD_LIMIT = 15; TOW_ELIGIBLE = 120; TOWBACK_BY = 45; TOW = 20
  DEPLANE      = {regional: 15, narrow: 15, wide: 30}
  REPLAN_THRESHOLD = 5; TAXI = 5
  W = {wait: 10 per min, change: 200, change_ramp: 4 per min inside 90 of STD,
       oversize: 60 per size class, customs_misuse: 150, stand: 3 per pax, tow: 100}

MAIN
  at 21:00:            build_plan()
  on each event e:     handle(e)

build_plan():
  for t in turns sorted by (count_compatible_gates(t) asc, t.eta asc):   // most constrained first
    place(t, deadline = none)

handle(e):
  t = e.turn
  case ETA_UPDATE(t, eta_new):
    if |eta_new - t.eta| < REPLAN_THRESHOLD and not overlaps(t.gate, revised_interval(t, eta_new)):
      t.eta = eta_new; return                              // absorb jitter, keep the gate
    t.eta = eta_new; revise_interval(t)
    if overlaps(t.gate, t.interval): resolve(t.gate)
  case DEP_DELAY(t, std_new):
    t.std = std_new; revise_interval(t)                    // end = max(start + TURN, std), release = end + BUFFER
    if overlaps(t.gate, t.interval): resolve(t.gate)       // the delayed aircraft stays; later reservations move
  case EQUIP_SWAP(t, size_new):
    t.size = size_new
    if not fits(gate_of(t), t): unplace(t); place(t)
    else: revise_interval(t); if overlaps(t.gate, t.interval): resolve(t.gate)
  case CANCEL(t):
    remove_interval(t); t.state = CANCELLED; retry_waiting()
  case GATE_OOS(g, from_time):
    g.status = OUT_OF_SERVICE
    evicted = [i.turn for i in g.timeline if i.release > from_time and i.turn.state not in {AT_GATE}]
    for t in evicted: unplace(t)
    for t in priority_order(evicted): place(t)
    // an aircraft physically AT_GATE on a failed jet bridge is a manual case: alert the controller
  case GATE_RTS(g): g.status = IN_SERVICE; retry_waiting()
  case LANDED(t):
    if t.gate != none and earliest_free(t.gate, now + TAXI) <= now + TAXI: commit(t); return
    place(t, deadline = now + HOLD_LIMIT)
  case HOLD_TIMER(t):
    if t.state == HOLDING: send_to_stand(t)
  case PUSHBACK(t):
    t.interval.end = now; t.interval.release = now + BUFFER(gate_of(t), t.size)
    t.state = DEPARTED; retry_waiting()
  case DOCKED(g, t): t.state = AT_GATE
  case MANUAL_REASSIGN(t, g):
    if feasible(g, t): move(t, g)
    else if displaceable(g, t): move(t, g) and place(displaced turn)
    else: reject(showing the conflicting interval)         // 14 August

place(t, deadline):
  best = none
  for g in gates + (stands if t.state == LANDED):
    if feasible(g, t): c = cost(g, t); if best == none or c < best.cost: best = (g, c)
  if best != none: assign(t, best.g); return
  if try_displace(t): return
  if t.state == LANDED:
    if some gate g fits t and earliest_free(g, now) <= deadline: t.state = HOLDING; start_timer(t)
    else: send_to_stand(t)
  else: t.state = UNPLACED; alert(controller, t)

feasible(g, t):
  if g.status != IN_SERVICE: return false
  if t.size not in g.sizes_allowed: return false
  if t.intl_arrival and not g.customs and t.state not in {AT_GATE, TOWED_OFF}: return false  // customs only on arrival
  if t.locked and g != t.gate: return false
  start = max(t.eta + TAXI, earliest_free(g, t.eta + TAXI))
  end = max(start + TURN[t.size], t.std)
  return not overlaps(g, [start, end + BUFFER(g, t.size)])

cost(g, t):
  start = max(t.eta + TAXI, earliest_free(g, t.eta + TAXI))
  wait = start - (t.eta + TAXI)
  c  = W.wait * wait * (1 + t.connecting / max(t.pax, 1))     // waiting hurts more when connections are aboard
  if t.announced and g != t.gate:
    c += W.change + W.change_ramp * max(0, 90 - (t.std - now))
  c += W.oversize * (max_size(g) - t.size)                    // keep big gates for big aircraft
  if g.customs and not t.intl_arrival: c += W.customs_misuse  // keep 8 and 9 for international arrivals
  if g is a stand: c += W.stand * t.pax
  return c

resolve(g):
  movable = [i.turn for i in overlapping_intervals(g) if i.turn.state not in {AT_GATE, LOCKED, TAXIING_TO_GATE}]
  for t in priority_order(movable): unplace(t); place(t, deadline = t.eta + TAXI + HOLD_LIMIT)

priority_order(turns):
  sort by: HOLDING first (oldest hold_since first), then connecting desc, then count_compatible_gates asc, then eta asc

try_displace(t):
  for g in gates where size and customs fit:
    b = blocking_interval(g, t)
    if b.turn.state == AT_GATE and tow_eligible(b.turn) and tow_window_covers(b.turn, t.interval):
      schedule_tow_off(b.turn); split_interval(b.turn); assign(t, g); return true       // 27 August, gate 2
    if b.turn.state in {PLANNED, ANNOUNCED} and not b.turn.locked:
      unplace(b.turn); if place_without_displacing(b.turn): assign(t, g); return true
      else: restore(b.turn)                                                              // one level only
  return false

tow_eligible(t):  (t.std - t.arrival_time) >= TOW_ELIGIBLE
tow_window_covers(b, iv):  max(now, b.arrival + DEPLANE[b.size]) + TOW + BUFFER <= iv.start
                           and iv.release <= b.std - TOWBACK_BY - BUFFER

retry_waiting():
  for t in priority_order(turns where state in {HOLDING, UNPLACED} or (at stand and not yet unloaded)): place(t)
```

About 110 lines. The shape to present: one placement function, one feasibility function (all hard constraints), one cost function (all soft preferences), one priority order (who goes first), one displacement routine (what to do when nothing fits). Everything else is event plumbing.

## 7. Worked walkthrough on the packet's incidents

### 9 September (the taxiway hold)

Nightly plan at 21:00 on 8 September, relevant gates (facts from packet plus hidden-info consistency notes):

| Gate | Intervals (start to release) |
|---|---|
| 1 | 301 until pushback 16:55, release 17:05; 440 from 18:20 |
| 2 | occupied until 18:10, release 18:20 |
| 3 | 388 until STD 16:40, release 16:50; 412/417 17:05 to 17:55, release 18:05; 455 from 18:10 |
| 4 | 377 until 17:45, release 17:55; 466 from 18:00 |
| 5 | free from 16:45; 901 (wide) 17:30 to 19:15, release 19:30 |
| 6 | 880 (wide) until 18:15, release 18:30 |
| 7 | OUT_OF_SERVICE |
| 8 | 950 (intl narrow) 17:15 to 18:40 |
| 9 | 960 (intl regional) until 17:30, release 17:40; 965 (intl) from 18:10 |

412 has ETA 17:00, so with TAXI its gate start is 17:05; its outbound 417 has STD 17:55. Check-in for 417 opened at 14:55, so 412 is ANNOUNCED on gate 3. Boarding lock for 417 is 17:15.

16:32, DEP_DELAY(388, 17:35). The 388 interval on gate 3 becomes end 17:35, release 17:45. overlaps(gate 3, 388) is true against 412's interval [17:05, 18:05]. resolve(gate 3): 388 is AT_GATE and stays; 412 is ANNOUNCED, not locked (43 minutes before its lock), so it is unplaced and placed again.

place(412): feasible check on every gate.
- Gate 1: earliest_free at 17:05 is 17:05. start 17:05, end max(17:50, 17:55) = 17:55, release 18:05. Next interval 440 at 18:20. Feasible. cost = wait 0 + change (200 + 4 * max(0, 90 - 83) = 228) + oversize 0 = 228.
- Gate 2: earliest_free 18:20. Release 19:20 overlaps nothing but wait is 75 minutes; also 417's STD passes. Feasible in the strict sense, cost = 10 * 75 * (1 + connecting share) + 228, well over 900. It loses.
- Gate 3: earliest_free 17:45, end 18:30, release 18:40, overlaps 455 at 18:10. Infeasible.
- Gate 4: earliest_free 17:55, release 18:50, overlaps 466 at 18:00. Infeasible.
- Gate 5: earliest_free 17:05, but [17:05, 18:05] overlaps 901 at 17:30. Infeasible. This is the check the controller did not have at 17:19.
- Gate 6: earliest_free 18:30. Feasible, wait 85 minutes, cost over 1,000. Loses.
- Gate 7: out of service.
- Gate 8: 950 arrives 17:15; [17:05, 18:05] overlaps. Infeasible.
- Gate 9: earliest_free 17:40, release 18:35, overlaps 965 at 18:10. Infeasible.

Result at 16:32: 412 to gate 1, cost 228. One gate change announced for 417, 83 minutes before departure and 43 minutes before boarding. Gate 3's timeline now reads 388 until 17:45, then 455 at 18:10, no overlap.

17:05, LANDED(412). Gate 1 earliest_free at 17:10 is 17:10 (301 released at 17:05). Commit. 412 docks at about 17:10, no hold.

17:25, LANDED(901). Gate 5 is free (nothing was placed on it because the 901 reservation made it infeasible for 412). Commit. 901 docks at about 17:30, no hold, no remote stand, departs 19:15 on time.

17:55, PUSHBACK(417) from gate 1; release 18:05. 440 arrives 18:20 as planned.

Outcome against the packet: zero taxiway holds instead of two (19 and 24 minutes), zero remote stands instead of one, zero departure delay for 901 instead of 41 minutes, one gate change announced before boarding. The same placement is reached even if the system had only run at LANDED(412) at 17:05, because gate 5 is infeasible against the 901 reservation at that moment too; the difference is 5 minutes of hold and a gate change announced 50 minutes before departure instead of 83.

### 27 August (tie-break and the long-stay aircraft)

Assume both planned gates became unavailable at 16:40 (GATE_OOS or a delay, the mechanism does not matter). Gate 4 releases at 17:10. 118: regional, ETA 17:12, 31 of 44 connecting. 126: regional, ETA 17:08, 3 of 70 connecting. Gate 2 holds an aircraft that arrived 13:20 with STD 19:10, ground time 350 minutes, tow-eligible.

priority_order([118, 126]): neither is holding; connecting 31 > 3, so 118 first.

place(118): gate 4 start max(17:17, 17:10) = 17:17, wait 0, feasible. Assigned.
place(126): gate 4 now infeasible for the window. No other gate feasible (assumption for the incident). try_displace(126): gate 2's occupant is AT_GATE, tow-eligible, already deplaned; tow window: 16:40 + 20 + 10 = 17:10 <= 17:13 start, and release 17:58 <= 19:10 - 45 - 10 = 18:15. Schedule tow-off; gate 2's interval is split; 126 assigned to gate 2, cost includes W.tow.

Outcome: 118 docks at 17:17 with 28 minutes to its 17:45 connection; 126 docks at 17:13. Nobody at a remote stand, one tow. The packet's outcome (19 missed connections) came from arrival order as the tie-break and from treating the long-stay aircraft as immovable.

### 2 September (equipment swap)

EQUIP_SWAP(520, wide) 40 minutes before ETA. fits(gate 3, wide) is false, so unplace and place. Feasible by size: 5, 6, 8 (7 is out of service). Assume 5 occupied through the window, 6 reserved for a wide-body arriving 60 minutes after 520's ETA, 8 free until an international arrival 2 hours later. 520 needs 90 + 15 = 105 minutes, so gate 6 overlaps its later reservation; gate 8 is feasible with cost customs_misuse 150 plus change (520's outbound was announced). Gate 8 wins. try_displace is never reached. Outcome: no marshaller stop, no remote stand. If gate 8 had not been free, try_displace would have tested moving the later wide-body reservation off gate 6 to gate 5 or 8; the packet's outcome (later arrival to a remote stand) is what happens when the displaced turn is dropped instead of re-placed.

### 14 August (double assignment)

MANUAL_REASSIGN(221, gate 2). feasible(gate 2, 221) finds the 233 reservation at 14:50 overlapping. displaceable: 233 is PLANNED, not locked, not landed; place_without_displacing(233) finds gate 4 (which 221 is leaving) feasible. The move is applied atomically: 221 to 2, 233 to 4, both timelines consistent, the display boards update from the timeline. No aircraft is directed to an occupied gate because there is no second record to disagree with the first.

## 8. Complexity

G = 9 gates + 3 stands, N = 58 turns per day, k = about 7 intervals per gate per day. overlaps and earliest_free on a sorted timeline are O(log k) with binary search, O(k) with a scan; either is fine. feasible and cost are O(k). place is O(G * k), about 100 operations. build_plan is O(N * G * k), under 10,000 operations. An event re-places one turn, or the set evicted by a gate failure (at most k), so worst case O(k * G * k). try_displace is O(G * (G * k)) because it tries one re-placement per candidate gate, still trivial. Nothing here needs to be fast; what matters is that every decision is explainable, which is why the cost terms are additive and named.

## 9. Known limitations

- Greedy placement with one-level displacement can miss a solution that needs a two-step swap. At 9 gates that is rare; a bounded search (depth 2) is the first upgrade if UNPLACED alerts become frequent.
- Weights are hand-set. The observable symptoms of mis-tuning: too many announced gate changes (W.change too low), aircraft holding while a slightly worse gate was free (W.change too high), domestic aircraft on 8 and 9 while an international arrival holds (W.customs_misuse too low).
- Tug and bus capacity are not modeled. Two crews and two buses are enough at this volume; the design should alert if two tows are scheduled to overlap rather than schedule around it.
- The nightly build is most-constrained-first greedy, not an optimization. It could leave the day with no slack on gate 5. The alternative in section 10 addresses this.
- Taxi time is a constant. A real system would use runway and gate position.
- The design trusts airline messages. A departure delay that is never sent (the aircraft just sits) is detected only when the next arrival lands and the gate is occupied; the jet-bridge docked sensor gives a way to detect "still here at STD plus 5" and synthesize a DEP_DELAY. That is a worthwhile addition and a good thing to say unprompted.
- Tow-on-demand means the 27 August tow is triggered at 16:40 with the aircraft having sat since 13:20. Tow-by-rule would have moved it at 14:00 and had gate 2 free all afternoon for anything, at the cost of tows that are sometimes unnecessary.

## 10. Alternative design: optimized nightly plan with slack, plus a manual override queue

Build the nightly plan as an optimization (assignment with a slack target: aim for 20-minute gaps on gates 5 through 8 during banks, and never put two turns on the same gate closer than the buffer plus the airline's 80th-percentile delay). During the day the plan is fixed; the controller handles disruption through an override queue whose only automation is the overlap and compatibility check from section 6 (the 14 August and 2 September fixes) plus a hold timer (the 901 fix). No automatic re-placement on delay messages.

| | Event-driven re-placement (reference) | Slack-optimized plan plus override queue |
|---|---|---|
| Handles 9 September | Yes, automatically at 16:32 | Only if the slack absorbed 55 minutes of delay on gate 3; otherwise the controller must act, but the tool tells them gate 5 is infeasible |
| Gate changes announced | More, but each is justified and pre-boarding | Fewer; the plan is the promise |
| Controller trust | Lower at first; the system moves things | Higher; the system only says no |
| Complexity to build | Cost function, priority order, displacement, event plumbing | Overlap check, hold timer, and a planning run |
| Failure mode | Churn if thresholds are wrong; surprising moves | Cascades on bad days; controller overloaded during banks |
| When to prefer | Delay messages arrive with warning (median 38 minutes here) | Delays are reported late or not at all |

An M1 candidate can pick either. The reference picks event-driven because the packet's own data (38 minutes of median warning, 2-minute ETA updates) says the information exists in time to use it, and because the target metric is taxiway holds, which slack alone cannot guarantee on a 7-gate day. A candidate who picks the alternative and says "because the airlines' objection to changes is the binding constraint and I would rather absorb delay in slack than in announcements" is also giving an M1 answer.

## 11. What an A2 typically produces on this case and why it falls short

- First-fit at landing: "when the aircraft lands, scan gates 1 to 9 and take the first free one that fits." This is exactly what the controller did at 17:19 on 9 September and it puts 412 on gate 5. It fails because "free now" is not "free for the whole interval"; the design must check the reservation timeline, not the current occupancy.
- Static nightly plan with no re-plan trigger: the plan is built well, but the 16:32 delay message changes nothing until 412 lands. The A2 answer treats the day as a batch and the incidents as bad luck.
- Buffer as a constant, customs as a gate attribute meaning "international only," gate 7 as "always out." Each is one flag where the design needs a function of (gate, aircraft, time). The tell is a design with no way to represent "gate 4 fails at 17:10."
- One if-branch per incident: a special case for wide-bodies, a special case for international, a special case for tows, a special case for manual reassignments. M1 collapses these into feasible(), cost(), and priority_order(). The panel asks "what happens when two of your special cases apply at once," and the A2 design has no answer.
- Tie-break by arrival order, or by passenger count. Both reproduce 27 August. The A2 candidate rarely asks what the airport is measured on and so has no basis for the order.
- Re-plan on every ETA update with no threshold and no change penalty, producing gate changes for jitter. Or the opposite: no re-plan at all.
- No lock state. The design happily moves a flight that is boarding, and the candidate has not asked when a change stops being allowed.
- Walkthrough on a made-up example rather than the packet's own 9 September timeline, so the panel cannot see the incident being prevented.

## Designer notes

- The 9 September incident was constructed so that gate 1 is the unique feasible gate at both 16:32 and 17:05, and gate 5 is infeasible only because of the 901 reservation. The consistency notes in hidden-info.md give the panelist the gate 2, 4 and 9 facts that make this true; they are not in the packet because they would over-specify the candidate's work.
- Tow policy (on demand versus by rule) is left as a candidate decision; both are accepted at M1 if argued. The reference chooses on demand and says why.
- The cost weights are illustrative. The rubric does not score the numbers, only that the candidate separated hard constraints (feasible) from preferences (cost) from precedence (priority_order) and can say what each knob does.
- Tug capacity, bus capacity, and taxi routing are deliberately out of scope; hidden-info tags them as distractors so the panelist can redirect a candidate who starts building a tug scheduler.
- The packet says "the target is zero" for taxiway holds but leaves the relative cost of gate changes and misconnects to a question (H13). A candidate who assumes departure delay is the objective is calibrated to the airline's view, not the airport's; that is a Points of View discussion, not a fail.
