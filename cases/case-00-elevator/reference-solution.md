# Reference solution: Halvorsen Tower elevator dispatch

One strong solution. Not the only one. The point is that every choice below has a stated reason, a named alternative, and a knob.

## 1. Requirements extracted from the packet

Each requirement cites the packet sentence it comes from.

1. Five cars with different coverage: cars 1 to 3 serve 1 to 18; car 4 serves {1, 2, 12 to 18}; car 5 serves {1 to 11}. ("Cars 1, 2 and 3 serve all floors. Car 4 serves floors 1, 2 and 12 through 18... Car 5 serves floors 1 through 11.") Consequence: the candidate set for a hall call depends on the floor; floors 3 to 11 have four eligible cars, floors 12 to 18 have four, floors 1 and 2 have five.
2. Capacity is a weight, per car, with different rated loads; the controller must decide what "full" means because the current one only handles overload. ("rated at 1,100 kg... car 5 at 1,600 kg... uses it only to hold the doors open above 110% of rated load.")
3. Calls are per floor and per direction (hall) and per car (car calls). ("Floors 2 through 17 have up and down buttons, floor 1 up only, floor 18 down only. Each car has one button per floor it serves.")
4. A hall call is satisfied only by a car opening in the requested direction; the controller owns the lamps. ("A hall call stays registered until a car opens its doors at that floor traveling in the requested direction." "The controller can clear hall lamps.")
5. Time is dominated by stops, not distance: 2 s per floor passed, 12 s nominal per stop, up to 30 s of door hold. ("A car passes one floor every 2 seconds... A stop adds 12 seconds... up to 30 in total.") The 10:20 incident shows the consequence: car 1 from floor 11 with two stops took 42 s; car 2 idle at the lobby would have taken 14 s.
6. Idle placement is a decision; leaving cars where they stop produces the 12:10 pile-up. ("Cars with no calls remain where they last stopped." "cars 1, 2 and 3 all opened at floor 2 within 20 seconds for one down call.")
7. Three demand patterns with a wait standard of 45 s off-peak and 90 s in peak; the failure is concentrated on mid floors in the morning. ("Between 07:45 and 09:15, 1,450 people enter... 71% of those were on floors 3 through 11 between 08:00 and 09:00.")
8. The current up-peak rule, express return to the lobby, starves mid-floor down calls. ("the current controller returns each car nonstop to the lobby once its last car call is served." "At 08:35 the down call at floor 9 stayed registered for 3 minutes 10 seconds.")
9. A full car must not stop for a hall call and must not clear it. ("At 08:41 car 2 left the lobby at 84% load... stopped at floor 4 for the up call... departed at the same load. The stop cleared the hall call.")
10. A maintenance key must not strand passengers or calls; assigned calls must be released. ("It stopped at floor 10, opened its doors and remained there. The three hall calls stayed registered until pressed again.")
11. Executive calls have a service level that a loaded car making four stops does not meet. ("Car 4 was dispatched from the lobby with 11 passengers aboard, stopped at 12, 14, 15 and 16, and reached floor 18 after 2 minutes 10 seconds... served with priority.")
12. One car per hall call. (12:10 incident.)
13. A loaded car does not reverse. ("At floor 10 it reversed to answer the down call at floor 12... 48 seconds later than the direct trip.")
14. Fire recall: nonstop to the recall floor, doors open, remain; overrides independent service and does not wait for car calls. ("every car to return to the lobby without stopping, open its doors and remain... car 5 was in independent service... did not return. Car 1... continued to floor 9.")
15. Four modes with an undefined precedence that the design must define. ("They do not state which applies when more than one is active.")
16. System boundary: the effectors are lamps, next stop and direction, doors; the inputs are the list given. ("The controller can clear hall lamps, command each car's next stop and direction, and command the doors... Inputs: ...")
17. Lobby demand at the morning peak exceeds what five cars can carry, so up-peak is a throughput trade-off, not a dispatch puzzle. (190 entries in five minutes; see section 9 for the arithmetic.)

Noise: 1987, 11 tenants, the $340,000 budget, the $212,000 contract, the cafeteria on floor 2 except as a demand generator.

## 2. Explicit assumptions

- A1. FULL threshold: 75% of rated weight per car (825 kg for cars 1 to 4, 1,200 kg for car 5). Knob. Reason: people stop boarding a visibly crowded car before the rated load; the 08:41 car at 84% had 12 people, so 75% is roughly 11 people, which is where a car stops taking hall passengers.
- A2. EMPTY threshold: 40 kg. Below this a car is treated as carrying nobody and may reverse. Knob. Sensor noise is under 20 kg.
- A3. Per-stop time for ETA: nominal 12 s. Door hold variance is accepted as ETA error; if the building logs stops, replace with a rolling average per floor.
- A4. Load penalty: 10 s times the load fraction, representing slower boarding and the higher chance that a loaded car becomes full before it arrives.
- A5. Reassignment only when another car is at least 8 s faster, to prevent ping-pong between cars.
- A6. Executive target: 60 s (hidden info H3).
- A7. The service standard (45 s or 90 s) is the aging knee: beyond it a call may pull a car out of the lobby loop.
- A8. Peak detection uses the turnstile rate with the clock as fallback (H10).

## 3. Data structures

```
Car {
  id; served: set of floors; rated_kg
  floor: int (last floor passed or current floor); dir: UP | DOWN | NONE
  doors: OPEN | CLOSED; hold_remaining: seconds
  load_kg
  car_calls: set of floors
  hall_assigned: set of HallCall refs
  mode: NORMAL | EXECUTIVE | INDEPENDENT | DRAINING | FIRE_RECALL | OUT_OF_SERVICE
  inputs: maint_key, indep_key, fault (booleans, latched from the switches)
  exec: (floor, dir) or NONE
  lobby_committed: bool     // UP_PEAK only: this car is in the lobby loop
}

HallCall { floor; dir; t_registered; assigned: Car or NONE; escalated: bool }

Group {
  pending: map (floor, dir) -> HallCall
  pattern: OFF_PEAK | UP_PEAK | TWO_WAY | DOWN_PEAK
  fire: { active: bool, recall_floor: 1 or 2 }
  exec_queue: list of (floor, dir)
  turnstile_rate: entries per minute, 3 minute window
}
```

## 4. State model

### 4.1 Car mode (one precedence function, not six flags)

Mode is recomputed from inputs whenever any input changes, in this order, first match wins:

| Row | Condition | Mode |
|---|---|---|
| M1 | fault, or (maint_key and load < EMPTY and car_calls empty) | OUT_OF_SERVICE |
| M2 | fire.active | FIRE_RECALL |
| M3 | maint_key (car still has passengers or car calls) | DRAINING |
| M4 | indep_key | INDEPENDENT |
| M5 | exec != NONE | EXECUTIVE |
| M6 | otherwise | NORMAL |

Transitions and what happens on each:

| From | Event | To | Side effects |
|---|---|---|---|
| NORMAL | maint_key on, car not empty | DRAINING | release all hall_assigned; keep car_calls; refuse new hall calls |
| NORMAL | maint_key on, car empty | OUT_OF_SERVICE | release hall_assigned; close doors; remove from candidate sets |
| any but OOS | fault | OUT_OF_SERVICE | stop at nearest floor, open doors if possible, alarm "passengers aboard" if load > EMPTY; release hall_assigned; if exec, requeue exec call |
| DRAINING | last car call served, load < EMPTY | OUT_OF_SERVICE | close doors, stay |
| OUT_OF_SERVICE | maint_key off and fault clear | NORMAL | car enters as idle; parking rule applies |
| NORMAL | indep_key on | INDEPENDENT | release hall_assigned; lamps not affected by this car's doors |
| INDEPENDENT | indep_key off | NORMAL | idle |
| NORMAL | chosen for exec call | EXECUTIVE | release hall_assigned; no hall stops from now |
| EXECUTIVE | executive's car call served (doors open at destination) | NORMAL | exec = NONE; idle |
| EXECUTIVE | maint_key on | DRAINING | exec call requeued to group |
| any but OOS | fire alarm | FIRE_RECALL | clear car_calls; pending hall calls all cleared and lamps off; if moving away from recall floor, stop at next floor without opening and reverse (the only reversal with passengers) |
| FIRE_RECALL | panel reset | recompute M1..M6 | keys still on keep their mode; passengers have left |

### 4.2 Car motion (per car, collective LOOK)

| State | Meaning | Leaves when |
|---|---|---|
| IDLE | no targets, doors closed | a target is assigned or the parking rule moves it |
| MOVING dir | committed to dir | approaching a floor where stop_decision says stop |
| STOPPED_OPEN | doors open at a floor | hold expires (12 s nominal, up to 30) |
| STOPPED_CLOSED | doors closed, load read | choose_next picks a direction or IDLE |

Direction rule (requirement 13): while load >= EMPTY the car keeps dir until no car call remains in dir. Reversal is allowed only when load < EMPTY, or in FIRE_RECALL.

### 4.3 Group traffic pattern

| Pattern | Enter when | Exit when | Parameters |
|---|---|---|---|
| UP_PEAK | turnstile rate >= 25/min for 3 min, or (clock fallback 07:30 to 09:30 and lobby up call re-registers within 15 s of clearing five times in a row) | rate < 10/min for 5 min and lobby re-register gap > 30 s | STD 90 s; park at lobby; LOBBY_MAX = 3 |
| DOWN_PEAK | >= 70% of hall calls in last 10 min are down and >= 30 calls | < 50% down for 10 min | STD 90 s; park spread high: car 4 at 15, car 1 at 12, car 2 at 8, car 5 at 5, car 3 at 1 |
| TWO_WAY | >= 40 calls in last 10 min and neither of the above | < 20 calls for 10 min | STD 90 s; one car parked at 1, one at 2 |
| OFF_PEAK | otherwise | | STD 45 s; one car at 1, others stay |

Hysteresis prevents flapping at the boundaries. The pattern changes parking and lobby policy only; it never changes the assignment rule.

## 5. Decision points (when the algorithm runs)

| Trigger | Decision |
|---|---|
| D1 hall call registered | choose the car with the lowest cost (section 6, S2) |
| D2 car approaching a floor | stop or pass (S4) |
| D3 doors closed, load read | release calls the car can no longer serve; choose next direction (S5) |
| D4 car becomes idle | take a pending call or park (S6) |
| D5 mode input changed | recompute mode; release assignments (S7) |
| D6 executive call | pick the exec car by time-to-arrive including unloading (S8) |
| D7 fire alarm / reset | recall or restore (S9) |
| D8 tick every 1 s | aging, escalation, reassignment; every 60 s, traffic pattern (S3) |

## 6. Pseudocode

```
// S0 constants (all knobs)
T_FLOOR = 2; T_STOP = 12; FULL = 0.75; EMPTY_KG = 40; LOAD_W = 10
REASSIGN_GAIN = 8; LOBBY_MAX = 3; EXEC_TARGET = 60
STD = {OFF_PEAK: 45, UP_PEAK: 90, TWO_WAY: 90, DOWN_PEAK: 90}

// S1 registration (idempotent: a button held or pressed twenty times is one call)
on HALL_CALL(f, d):
  if fire.active: return                       // lamps stay off during recall
  if pending[f,d] exists: return
  c = HallCall(f, d, now, assigned = NONE)
  pending[f,d] = c; lamp_on(f, d)
  assign(c)

// S2 assignment: lowest estimated time, with exclusions and penalties
assign(c):
  best = argmin over k in cars of cost(k, c)
  if cost(best, c) == INF: c.assigned = NONE   // retried on every tick
  else: c.assigned = best; best.hall_assigned.add(c)

cost(k, c):
  if c.floor not in k.served: return INF
  if k.mode != NORMAL: return INF
  if k.load_kg >= FULL * k.rated_kg and no car call of k is served before c.floor on path(k, c): return INF
  if pattern == UP_PEAK and k.lobby_committed and c.floor != 1 and not c.escalated: return INF
  return eta(k, c) + LOAD_W * (k.load_kg / k.rated_kg)

eta(k, c):
  // LOOK path: keep k.dir to the farthest committed stop, reverse only if empty there,
  // then travel to c.floor so that k arrives moving in c.dir
  p = path(k, c)                               // floors passed and stops made before doors open at c
  return k.hold_remaining + T_FLOOR * p.floors_passed + T_STOP * p.stops

// S3 tick
every 1 s:
  for c in pending:
    wait = now - c.t_registered
    if wait > STD[pattern]: c.escalated = true // may now pull a lobby-committed car
    if c.assigned == NONE: assign(c)
    else:
      k2 = argmin cost; if cost(k2, c) + REASSIGN_GAIN < eta(c.assigned, c): move c to k2
every 60 s: pattern = classify(turnstile_rate, down_share_10min, calls_10min, clock)   // table 4.3

// S4 stop decision, evaluated one floor before f while k moves in direction d
on APPROACH(k, f):
  switch k.mode:
    FIRE_RECALL:  stop iff f == fire.recall_floor
    INDEPENDENT:  stop iff f in k.car_calls           // attendant's calls only
    DRAINING:     stop iff f in k.car_calls           // deliver, then go out of service
    EXECUTIVE:    stop iff f in k.car_calls or f == k.exec.floor
    NORMAL:
      hc = pending[f, d]
      if f in k.car_calls: stop
      elif hc and hc.assigned == k:
        if k.load_kg >= FULL * k.rated_kg: bypass; release(hc); assign(hc)   // lamp stays on
        else stop
      else pass

on DOORS_OPEN(k, f, d):
  k.car_calls.remove(f)
  hc = pending[f, d]
  if k.mode == NORMAL and hc and k.load_kg < FULL * k.rated_kg:
    clear(hc); lamp_off(f, d)                  // even if hc was assigned to another car: people will board this one
    if hc.assigned != k: hc.assigned.hall_assigned.remove(hc)
  // in any other mode, or when full, the lamp is untouched

// S5 doors closed: read load, drop what this car can no longer do, pick a direction
on DOORS_CLOSED(k):
  k.load_kg = sensor(k)
  if k.load_kg >= FULL * k.rated_kg:
    for hc in k.hall_assigned where no car call before hc.floor on path: release(hc); assign(hc)
  choose_next(k)

choose_next(k):
  if k.mode == FIRE_RECALL: go(fire.recall_floor); return
  if k.mode == EXECUTIVE and k.car_calls empty: go(k.exec.floor); return
  ahead  = targets(k) in k.dir; behind = targets(k) opposite   // car calls plus assigned hall floors
  if ahead nonempty: continue k.dir
  elif k.load_kg >= EMPTY_KG: continue k.dir                    // cannot reverse loaded; a car call must exist
  elif behind nonempty: k.dir = opposite; continue
  else: k.dir = NONE; emit IDLE(k)

// S6 idle
on IDLE(k):
  c = argmin over pending of cost(k, c) among calls with cost(k,c) + REASSIGN_GAIN < eta(c.assigned, c) or unassigned
  if c: move c to k
  else park(k, pattern)                                // table 4.3; UP_PEAK: lobby unless LOBBY_MAX reached

// S7 mode inputs (key switches, fault)
on MODE_INPUT(k):
  old = k.mode; k.mode = derive_mode(k)                 // table 4.1, rows M1..M6
  if old == NORMAL and k.mode != NORMAL: for hc in k.hall_assigned: release(hc); assign(hc)
  if k.mode == OUT_OF_SERVICE: stop_at_nearest_floor(k); if k.load_kg >= EMPTY_KG: open_doors(k); alarm(k)
  if old == EXECUTIVE and k.mode != EXECUTIVE: exec_queue.push(k.exec); k.exec = NONE

// S8 executive
on EXEC_CALL(f, d):                                     // (18, DOWN) from the key switch; (1, UP) from the desk
  elig = cars with mode == NORMAL and f in served and 18 in served
  k = argmin over elig of exec_eta(k, f)               // deliver car calls only (no hall stops), then travel to f
  if none: exec_queue.push((f, d)); return
  for hc in k.hall_assigned: release(hc); assign(hc)
  k.exec = (f, d); k.mode = EXECUTIVE                   // choose_next and APPROACH now ignore hall calls
  // on DOORS_OPEN at f the executive's car call is served nonstop; DOORS_OPEN at that call sets exec = NONE

// S9 fire
on FIRE_ALARM(zone):
  fire.active = true; fire.recall_floor = (zone == LOBBY) ? 2 : 1
  for c in pending: clear(c); lamp_off(c)
  for k in cars where k.mode != OUT_OF_SERVICE:
    k.car_calls = {}; k.mode = FIRE_RECALL
    if k moving away from recall_floor: stop at next floor without opening; reverse
    go(fire.recall_floor)                               // open on arrival, remain
on FIRE_RESET: fire.active = false; for k in cars: k.mode = derive_mode(k)
```

## 7. Worked walkthroughs on the packet's incidents

### 7.1 Morning peak, 08:35, down call at floor 9 (requirement 8)

Pattern is UP_PEAK. State at 08:35:00, consistent with the packet:

- Car 1: floor 14, doors just closed after its last drop, 0 kg, no calls.
- Car 2: lobby, doors open, 770 kg (70%), car calls {5, 8, 12}, hold remaining 5 s.
- Car 3: OUT_OF_SERVICE.
- Car 4: floor 16 moving up, 660 kg, car calls {17, 18}.
- Car 5: floor 11, doors just closed after its last drop, 0 kg, no calls.

Under the current controller, cars 1 and 5 return nonstop to the lobby. Nobody has a reason to stop at 9. The call waits until the peak ends: 3 min 10 s.

Under S1/S2: HALL_CALL(9, DOWN). cost():
- Car 1: serves 9, NORMAL, empty so it may reverse at once. Path 14 to 9: 5 floors, 0 stops: 10 s. Load penalty 0. Cost 10.
- Car 2: must run up to its farthest car call (12) before it can serve a down call at 9: 11 floors (22 s) plus three stops (36 s) plus 5 s hold, then 3 floors down (6 s): 69 s, plus 7 s load penalty: 76.
- Car 3: INF (mode). Car 4: INF (does not serve 9).
- Car 5: empty at 11, 2 floors: 4 s. Cost 4.

Assign car 5. It is not lobby_committed yet (it has only just emptied), so the UP_PEAK exclusion does not apply. Car 5 stops at 9 about 6 s after the call, the passenger boards and presses 1, car 5 continues to the lobby. Cost to the lobby loop: one 12 s stop on one car. Wait at floor 9: about 6 s instead of 190 s.

The trade-off is visible here: had all five cars been lobby_committed (LOBBY_MAX = 5), cost would have been INF for every car until the call escalated at 90 s. LOBBY_MAX is the knob that sets how much lobby throughput the building trades for mid-floor service.

### 7.2 Full car, 08:41, up call at floor 4 (requirement 9)

State at 08:40:30 when HALL_CALL(4, UP) registers:

- Car 1: floor 15 moving up, 935 kg (85%), car calls {16, 17, 18}.
- Car 2: lobby, doors open, 660 kg (60%), car calls {6, 9, 11, 14}, hold remaining 5 s.
- Car 3: OUT_OF_SERVICE. Car 4: lobby, does not serve 4.
- Car 5: floor 6 moving up, 1,120 kg (70% of 1,600), car calls {9, 11}.

Assignment: car 2: 5 s hold plus 3 floors (6 s), no stops: 11 s, plus 6 s load: 17. Car 5: loaded and the call is behind it, so it must finish its run: 5 floors and two stops (34 s), then it is empty (car 5 serves nothing above 11) and may reverse, 7 floors down (14 s): 48, plus 7: 55. Car 1: three floors and three stops (42 s) then 14 floors down (28 s): 70, plus 8.5: 78.5. Assign car 2. Lamp on.

08:41:00, DOORS_CLOSED(car 2): sensor reads 924 kg (84%), above 825 kg. S5 checks every hall call assigned to car 2: (4, UP) has no car call before it (first drop is 6). Release and reassign:
- Car 5 is now at floor 10 moving up, 800 kg after unloading at 9, car calls {11}: 1 floor (2 s) plus one stop (12 s), then empty and reversing 7 floors (14 s): 28, plus 5: 33.
- Car 1 at 17 with doors open, hold remaining 8 s, 200 kg, car calls {18}: 8 plus 2 plus 12, then 14 floors down (28 s): 50, plus 2: 52.
- Car 2: INF (full, nothing to unload before 4). Car 4: INF.

Assign car 5, expected arrival about 33 s later. At 08:41:04 car 2 approaches floor 4: S4 finds no car call at 4 and the hall call is assigned to car 5, so car 2 passes. Its 12 passengers are spared the 14 s hold and the 12 s stop. The lamp stays lit until car 5 opens at 4 at about 08:41:35. Total wait at floor 4: about 65 s, inside the 90 s peak standard, instead of roughly 3 min 20 s. Nobody at floor 4 had to press the button twice.

### 7.3 Maintenance key, 08:20 (requirement 10)

MODE_INPUT(car 3) at floor 9 moving up, 150 kg, car calls {14}, hall_assigned {(5,UP), (7,UP), (11,UP)}. derive_mode: not faulted, not empty, so M3: DRAINING. S7 releases the three hall calls. Car 5 at the lobby (30%) gets (5, UP) at 19 s. Car 1 at floor 12, empty and heading down, gets (7, UP) at 10 s (it reverses at 7 because it is empty) and then (11, UP) at 30 s. Car 3 continues up; at floor 11 S4 sees a lit up lamp but DRAINING stops only for car calls, so it passes. It opens at 14, the two passengers leave, load reads 0, and on DOORS_CLOSED derive_mode gives M1: OUT_OF_SERVICE. The car stays at 14 with doors closed and the technician finds an empty car. Floor 5 is served in under 30 s instead of 4 min 20 s.

### 7.4 Executive call, 08:50 (requirement 11)

EXEC_CALL(18, DOWN). Eligible NORMAL cars serving 18: cars 1, 2, 4. exec_eta:
- Car 4 at the lobby with 11 aboard and car calls {12, 14, 15, 16}: 5 s hold plus 17 floors (34 s) plus four stops (48 s): 87 s.
- Car 1 at floor 10 moving down, empty, no calls: may reverse, 8 floors: 16 s.
- Car 2 at 13 moving up, car calls {15}: 2 floors and a stop (16 s), then 3 floors (6 s): 22 s.

Car 1 is chosen (16 s), enters EXECUTIVE, runs nonstop to 18 past an up call at 14, opens at about 18 s. The executive presses 1; car 1 runs nonstop to the lobby past down calls at 12 and 6 (those were never assigned to car 1 because cost() returns INF for a non-NORMAL car). On DOORS_OPEN at 1, exec = NONE and the car is NORMAL and idle. Executive wait: 18 s against the 60 s target. Had car 4 been the only eligible car, the design would still have delivered the 11 passengers first; "priority" does not mean carrying people past their floor.

### 7.5 Fire drill, 3 March (requirement 14)

FIRE_ALARM(zone 7): recall_floor = 1. Pending hall calls are cleared and lamps go off. Car 5, INDEPENDENT at 7 with doors open: derive_mode gives M2, FIRE_RECALL, which outranks M4. Car calls cleared, doors close after the hold, nonstop to 1 (12 s), doors open, remain. Car 1 at floor 4 moving up with a car call at 9: FIRE_RECALL; it is moving away from floor 1, so it stops at 5 without opening, reverses with passengers aboard (the single permitted case), and runs to 1. A car in OUT_OF_SERVICE is untouched. On FIRE_RESET each car's mode is recomputed from its key switches, so car 5 returns to INDEPENDENT if the attendant's key is still on.

## 8. Complexity

cost() walks one car's path: O(F) with F = 18. assign() is O(C times F) = 90 operations. The tick evaluates at most 34 pending hall calls (17 up, 17 down) against 5 cars: about 3,000 operations per second. Memory is a few hundred bytes. Any controller can run this; the cost is in tuning, not computing.

## 9. Known limitations

- ETA ignores future boarding. A car that stops at 5 may pick up someone for 17 and its path lengthens. Mitigation: reassignment on the tick with REASSIGN_GAIN.
- Door hold variance (12 to 30 s) is the largest error term. Mitigation: replace T_STOP with a measured average per floor and pattern.
- Lobby saturation. At 190 entries in five minutes, each car carrying about 11 people per trip on a two-minute round trip, five cars move about 140 people in five minutes. The lobby queue grows during the busiest ten minutes no matter how calls are dispatched. LOBBY_MAX decides how much of that shortfall lands on the lobby versus mid floors. The property manager owns that choice; the design exposes it.
- The full-car exclusion is binary. A car at 74% still stops. A smoother penalty would be better once data exist.
- Reassignment can move a call away from a car that is two floors from it. Mitigation: freeze assignment once the assigned car is within two floors and moving toward the call.
- The classifier thresholds (25/min, 70% down, 40 calls) are guesses to be tuned from the first month of logs.
- Executive calls are rare enough that no fairness rule for repeated calls is provided.

## 10. A credible alternative: up-peak sectoring

At UP_PEAK, assign each car a sector of floors (car 5: 3 to 6; car 1: 7 to 11; car 2 and 3: 12 to 15 and 16 to 18; car 4: 12 to 18 express) and route lobby passengers by a lobby display. Mid-floor calls outside a car's sector wait for a sweep car.

| | ETA dispatch with LOOK cars (this solution) | Up-peak sectoring |
|---|---|---|
| Lobby throughput at peak | Good; cars stop at more floors per trip | Better; each car makes fewer stops per trip |
| Mid-floor calls at peak | Served by the first empty or non-full car; bounded by escalation | Wait for the sweep car; longer, less predictable |
| Coverage constraints (cars 4, 5) | Handled by the served set in cost() | Sectors must be drawn around them; a car out of service breaks a sector |
| Off-peak behavior | Same code, different parameters | Needs a second algorithm |
| Explainability to the panel | One cost function; every decision traceable | Simple rule but the sector boundaries are arbitrary |
| Data needed | None beyond inputs | Lobby signage and passenger compliance |

A second alternative, global re-optimization (solve the assignment of all pending calls to cars every tick to minimize the sum of waits plus the maximum wait), improves quality by a few percent at the cost of assignment churn and a design that is hard to defend line by line. Destination dispatch is excluded by hidden info H5.

## 11. What an A2 typically produces on this case, and why it falls short

- Nearest car by floor distance. Reproduces 10:20 (car 1 at 3 floors with two stops beats car 2 at 7 floors with none) and fails the "nearest is not fastest" test that the timing paragraph sets up.
- Broadcast: every car stops for every call in its direction. Reproduces 12:10.
- No load check before stopping; clears the lamp on any door open. Reproduces 08:41.
- Reversal to the nearest call. Reproduces 17:05.
- Up-peak as "send everything to the lobby." Reproduces 08:35.
- One boolean flag per mode, tested in whatever order they were written. Cannot say what happens when two are on; usually gets car 5 during the drill wrong.
- Maintenance key sets "disabled = true" and nothing else. Reproduces 08:20.
- Counts passengers ("if passengers >= 12") from a sensor that reports kilograms.
- Executive call: "send the nearest car." Sends car 4 with 11 aboard.

Each of these is a local rule that feels right. The M1 difference is one cost function with stated exclusions, one precedence list for modes, one direction rule, and the ability to name the knob and the symptom for each.

## Designer notes

- Packet length is about 950 words, roughly 5% over the 900 ceiling. The brief for this case mandates five cars, mixed coverage, weight capacity, timing constants, three peaks, four modes and at least four incident types; cutting further would have removed an incident the brief requires. Every sentence was trimmed twice; the remaining length is content.
- The packet states the current controller's up-peak rule (nonstop return to the lobby) as a fact so that the 08:35 starvation is attributable to a rule a candidate would plausibly write, not to a mystery.
- The packet says the current controller does not use the load sensor for dispatch, so the 08:41 stop-while-full is consistent with the 08:35 pass-while-empty. Earlier drafts had both a bypass rule and a full-car stop, which contradicted each other.
- "Full" is deliberately absent from the packet so that the candidate must ask H6 and choose a threshold; the 84% and "12 passengers" numbers are there to invite the count-versus-weight question.
- The 10:20 incident gives the counterfactual (car 2 idle at the lobby) as a fact, not as a conclusion; the candidate must compute 14 s versus 42 s.
- Executive priority was defined (H3) as time-bounded and non-interrupting because that is the definition a building operator can actually enforce; it also creates the tension the panel wants (the lease says priority; the design delivers 11 strangers first).
- The fire recall path is the only place a loaded car reverses. That is intentional so the panel can ask the "which is it" question (grill Q14).
