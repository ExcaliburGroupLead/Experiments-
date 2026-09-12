# Reference solution: Route 12 at Foundry Street

Two designs are given. Section 6a is the M1-sufficient design: atomic phases, about 55 lines, reachable by a strong A2 in about 50 minutes of design time. Section 6 is the M2 reference: per-movement transitions plus three refinements (a stuck-on detector timer, an emitter hold, and pedestrian intervals that may continue through a rail phase). Everything in section 6 beyond section 6a is marked "M2 refinement". Both designs produce the same timelines on the packet's four incidents.

## 1. Requirements extracted from the packet

Each requirement is followed by the packet sentence it comes from.

- R1. Three normal phases A (Route 12 through), B (Route 12 lefts), C (Foundry Street), with per-phase minimum and maximum greens: B 5/15, C 8/30, A 30/none. "Minimum and maximum greens: phase B 5 and 15 seconds; phase C 8 and 30 seconds. Phase A has a 30-second minimum green and no maximum."
- R2. Phase A rests in green with no calls and ends once it has been green 30 s and a call has waited 10 s. "it rests in green while no other phase has a call, and ends once it has been green at least 30 seconds and a call has been waiting at least 10 seconds."
- R3. Every green ends with its yellow (4 s Route 12, 3 s Foundry) and 2 s all-red before a conflicting green. "Yellow is 4 seconds on Route 12 and 3 seconds on Foundry Street, followed in every case by 2 seconds of all-red. A green ends with its yellow and the all-red before any conflicting movement receives green." This binds preemption entry and exit as much as normal phase changes; the 19 May incident is what happens when it does not.
- R4. B and C are actuated: served only on a call, extended while a vehicle was seen within 3 s, capped at maximum. "Phases B and C are served only when a detector or push button has placed a call since the phase last ended. Once green, each continues past its minimum while its detector has reported a vehicle within the last 3 seconds, and ends at its maximum regardless."
- R5. Detectors fail two ways: open (flagged) and shorted (constant occupancy, not flagged). A failed detector must not starve a phase. "The detector amplifier raises a fault flag when a loop circuit is open. A loop with a shorted wire reports constant occupancy..." plus the 14 March incident.
- R6. Two pedestrian crossings tied to phases, WALK then flashing DON'T WALK (7+10 with A, 7+18 with C); the flashing interval is the time a pedestrian needs, so a phase cannot end before it. "The flashing interval is the time a pedestrian needs to reach the far curb."
- R7. A push button places a call on the phase, so a pedestrian call on C makes C's effective minimum 25 s. "A push button places a call on the associated phase."
- R8. Rail: on the circuit signal (about 50 s before the train) the southbound queue must be off the tracks before the gates are horizontal (25 + 8 = 33 s after the signal), which needs a southbound green of about 20 s. "The 60 m between crossing and stop line holds eight queued vehicles; a queue of eight takes about 20 seconds to clear after a green begins." plus the 2 April incident.
- R9. While the train passes, no movement leading onto the crossing may be green; the circuit clearing ends the rail condition, and a platoon then arrives southbound. "clears once the train has passed. When the gates rise, the vehicles held north of the crossing arrive at the stop line together."
- R10. Emergency: on the emitter signal, give the eastbound truck a green within 20 to 30 s; the truck may go straight or turn left; the receiver reports presence only. "reach the intersection 20 to 30 seconds after leaving the apron, and either continue east or turn left onto Foundry Street northbound ... reports presence only."
- R11. Emergency preemption ends when the emitter is lost. "holds it until the signal is lost."
- R12. Two preemption inputs can overlap and both must be honored in some order. The 3 June incident: emitter, circuit 14 s later, phase A held until the emitter was lost, a vehicle on the crossing.
- R13. A phase is any set of movements; the left-turn heads are red outside B. "The cabinet drives each through head, left-turn head, and crossing independently." and "during phases A and C the left-turn heads show red."
- R14. The controller decides on events and timers, not on a fixed cycle: the inputs are detectors, buttons, circuit, emitter. The Task paragraph.

Noise: 18,400 vehicles per day, repaving date, Halden heads, $31,000 cabinet.

## 2. Assumptions and design decisions (stated to the panel)

- A1. Rail preemption outranks emergency preemption, which outranks normal operation (hidden fact 1). A lower request is held, never discarded (hidden fact 16).
- A2. Only the track clearance target may truncate a pedestrian clearance (hidden facts 2 and 3); the dwell target has no time budget behind it and waits for a pedestrian like any other phase.
- A3. Design decision, deduced from the geometry and hidden fact 5's prohibition: track clearance green is southbound Foundry Street only; during the train, northbound Foundry and the eastbound left are red and Route 12 through runs. The westbound right turn, which shares the through head and heads into the gate, is tolerated because the 60 m storage holds eight and the gate stops it. Named simplification; the alternative (westbound through red for the whole train) is in section 9.
- A4. The emergency phase is eastbound through plus eastbound left (hidden fact 4).
- A5. Design decision: a failed detector, either mode, puts its phase on recall to maximum plus an alarm (hidden fact 6 leaves the length open). A loop occupied continuously for 10 minutes is failed (M2 refinement; hidden fact 7 gives no threshold).
- A6. Design decision: after any preemption the controller resumes at the first of C, B, A with a call (hidden fact 8 gives no rule).
- A7. The emergency request is held 2 s after signal loss (M2 refinement; hidden fact 9 is panel-introduced).
- A8. A vehicle movement stays green until the pedestrian interval that runs parallel to it has ended; yellow does not overlap flashing DON'T WALK.
- A9. A pedestrian call that arrives while its phase is resting (A with no conflicting call, or DWELL at any time) starts WALK immediately; otherwise it waits for the next service, and a waiting pedestrian call keeps its phase called (hidden fact 8a leaves this open).
- A10. Tick rate 100 ms; all timers are compared against the clock, not decremented.
- A11. A WALK interval may be cut to flashing DON'T WALK at once by any preemption request (a pedestrian still on the curb simply does not start); the flashing interval itself is what A2 protects. Protecting WALK as well is equally acceptable (hidden fact 2); it costs the truck 7 s.
- A12. A preemption may end a green before its minimum has run (hidden fact 11). Minimum, extension, and maximum bind only the normal termination rule; a target change from the preemption layer honors only yellow, all-red, and pedestrian clearance.

## 3. Data structures

- Movements M = {EB_T, WB_T, EB_L, WB_L, NB, SB}. Each has state in {GREEN, YELLOW, RED}, a timer, and a yellow time (4, 4, 4, 4, 3, 3).
- Crossings X = {PX_F (crosses Foundry, parallel to EB_T/WB_T), PX_R (crosses Route 12, parallel to NB/SB)}. Each has state in {WALK, FDW, DONT_WALK}, a timer, walk 7, fdw (10, 18), and a pedcall flag. A crossing conflicts with every movement outside its own phase's green set.
- parallel_crossing(m): PX_F for EB_T and WB_T; PX_R for NB and SB; none for EB_L and WB_L, and none counts as DONT_WALK.
- Phase table (section 4.2): for each phase, greens (a set of movements), continue (crossings that may keep an interval running), start (crossings that may begin WALK), min, max, and the layer that may request it.
- Detectors D = {NB, SB, EBL, WBL}, each with prev, occ_since, last_seen, failed, alarmed, and the phase it calls.
- Calls: call[P], call_time[P] for P in {B, C}; pedcall per crossing.
- Layer state: rail {active, stage in {CLEAR, DWELL}, tc_green_since}; emerg {active, last_seen}; ring {current}; served (the last phase that became fully green); green_since[P]; last_red (time the most recent movement turned red).
- SEQUENCE = [C, B, A] (leading left; a configuration value).

## 4. State model

### 4.1 Per-movement and per-crossing states

Movement: GREEN --(target excludes m and its parallel crossing is DONT_WALK)--> YELLOW --(yellow timer)--> RED --(target includes m, every movement outside the target is RED, no movement YELLOW, 2 s since last_red, no conflicting crossing in WALK/FDW)--> GREEN.

Crossing: DONT_WALK --(its phase becomes fully green with a pedcall, or its phase is resting and a pedcall arrives)--> WALK --(walk timer, or target excludes the crossing)--> FDW --(fdw timer, or truncation of a crossing that conflicts with the track clearance green)--> DONT_WALK.

### 4.2 Phase table

| Row | Phase | Greens | Crossings: may continue / may start | Min | Max | Requested by |
|---|---|---|---|---|---|---|
| A | Route 12 through | EB_T, WB_T | PX_F / PX_F | 30 | none (rests) | ring |
| B | Route 12 lefts | EB_L, WB_L | none / none | 5 | 15 | ring, on EBL/WBL call |
| C | Foundry Street | NB, SB | PX_R / PX_R | 8 (25 with ped) | 30 | ring, on NB/SB/button call |
| TC | track clearance | SB | PX_R / none (M2; none / none in 6a) | 20 fixed | 20 | rail layer, stage CLEAR |
| DWELL | train passing | EB_T, WB_T | PX_F / PX_F | until circuit clears | none | rail layer, stage DWELL |
| E | fire truck | EB_T, EB_L | none / none | until emitter lost (+2 s in M2) | none | emergency layer |

### 4.3 Controller-level transitions (targets, not instantaneous signal states; every one passes through the safe transition)

| Row | From | To | Event |
|---|---|---|---|
| T1 | normal phase P | next called phase | should_end(P) true (normal termination) |
| T2 | any state | TC | circuit signal rises: rail.active, stage CLEAR |
| T3 | TC | DWELL | TC fully green for 20 s |
| T4 | DWELL | resume phase, then TC | circuit clears and rises again (stopped train restarts): handled as T6 followed by T2; in the per-movement design SB never leaves green if C was reached |
| T5 | TC or DWELL | E | circuit clears while emitter present |
| T6 | TC or DWELL | resume phase (first of C, B, A with a call) | circuit clears, no emitter |
| T7 | normal phase | E | emitter rises, rail not active |
| T8 | E | TC | circuit rises during E (rail outranks) |
| T9 | E | resume phase | emitter absent (for 2 s in M2), rail not active |

## 5. Decision points

The algorithm runs every 100 ms tick. Within the tick, decisions are triggered by: a detector or button changing (calls, failure detection); the circuit or emitter input changing (layer state); a phase timer expiring (normal termination); a yellow, walk, flashing, or all-red timer expiring (transition). The priority layer picks a target every tick from layer state; the transition logic moves the signals toward it. Because the target is recomputed every tick, a higher-priority request arriving mid-transition simply changes the target; nothing in progress is cut short except a pedestrian interval that conflicts with the track clearance target.

## 6a. M1-sufficient design: atomic phases

One current phase, one target, one way to change. A phase change always runs the current phase's yellow, then 2 s all-red, then the target's green; the cost is a needless yellow on a movement shared by both phases (eastbound through when entering E from A and when leaving E for A; southbound when entering TC from C, where the Route 12 crossing is also shown DON'T WALK although only the parallel movement is green), and a full yellow, all-red and green on Route 12 when DWELL resumes to A, whose greens are identical. One line at the top of the GREEN branch of step() removes the last one: `if greens[target] == greens[current]: current = target; return`. It is left out here so that step() has one path. The table has six rows: A, B, C, TC, DWELL, E, each with greens, a crossing (PX_F for A and DWELL, PX_R for C, none otherwise), min, max, and yellow (4 s for A, B, DWELL, E; 3 s for C and TC).

```
state: current, stage in {GREEN, YELLOW, ALLRED}, t_stage, green_since, ring.current
       call[B], call[C], call_time[B], call_time[C]; for x in {PX_F, PX_R}: pedcall[x], x.state, x.t
       rail {active, stage in {CLEAR, DWELL}, tc_since}; emerg.active; failed[d], last_seen[d]

tick(now):
    read_inputs(now)
    target = choose_target(now)
    step(target, now)

read_inputs(now):
    for d in D:
        if fault_flag(d) and not failed[d]: failed[d] = true; alarm(d)
        if occupied(d) or failed[d]: last_seen[d] = now; place_call(phase_of(d), now)   // failed = always occupied
    for x in X:
        if pressed(x): pedcall[x] = true
        if pedcall[x]: place_call(phase_of(x), now)           // a waiting pedestrian is a standing call
    if circuit():
        if not rail.active: rail.active = true; rail.stage = CLEAR; rail.tc_since = none
    else if rail.active: rail.active = false; ring.current = resume()
    if emitter(): emerg.active = true
    else if emerg.active: emerg.active = false; if not rail.active: ring.current = resume()
    if rail.active and rail.stage == CLEAR and current == TC and stage == GREEN:
        if rail.tc_since == none: rail.tc_since = now
        if now - rail.tc_since >= 20 s: rail.stage = DWELL

choose_target(now):                                   // line order is the precedence table
    if rail.active:  return TC if rail.stage == CLEAR else DWELL
    if emerg.active: return E
    if stage == GREEN and current == ring.current and should_end(current, now):
        call[current] = false; ring.current = next_called(current)
    return ring.current

step(target, now):                                    // the only writer of signal outputs
    x = crossing_of(current)
    if stage == GREEN:
        if target == current:
            if current in {A, DWELL} and (current == DWELL or not (call[B] or call[C])) and pedcall[PX_F] and PX_F.state == DONT_WALK:
                start_walk(PX_F, now)                 // a resting A, or dwell, serves a walk at once
            run_ped_timers(now); return
        if x != none and x.state == WALK: x.state = FDW; x.t = now + fdw[x]      // WALK may be cut
        if x != none and x.state == FDW:
            if target == TC: x.state = DONT_WALK                               // only the clearance green may cut it
            else if now < x.t: return                                          // nothing else may
            else: x.state = DONT_WALK
        stage = YELLOW; t_stage = now + yellow[current]
    else if stage == YELLOW and now >= t_stage:
        stage = ALLRED; t_stage = now + 2 s
    else if stage == ALLRED and now >= t_stage:
        current = target; stage = GREEN; green_since = now    // target is re-read every tick: a request
        x = crossing_of(current)                              // arriving mid-transition changes where we land
        if x != none and pedcall[x]: start_walk(x, now)

should_end(P, now):                                   // normal termination only; preemption bypasses it (A12)
    g = now - green_since
    if g < min[P]: return false
    x = crossing_of(P); if x != none and x.state != DONT_WALK: return false
    if P == A: return exists Q in {B, C}: call[Q] and now - call_time[Q] >= 10 s
    if g >= max[P]: return true
    return no detector of P has last_seen within 3 s          // gap out

next_called(P):      first Q cyclically after P in SEQUENCE with call[Q] or Q == A
resume():            first Q in [C, B, A] with call[Q] or Q == A
place_call(P, now):  if P == A: return                    // a Foundry crossing press is a walk request only; A is always callable
                     if not call[P]: call[P] = true; call_time[P] = now
start_walk(x, now):  x.state = WALK; x.t = now + 7 s; pedcall[x] = false
run_ped_timers(now): for x in X: if x.state == WALK and now >= x.t: x.state = FDW; x.t = now + fdw[x]
                               if x.state == FDW and now >= x.t: x.state = DONT_WALK
```

What this design gets right: the three-line precedence; one function that owns every output change and always runs yellow then all-red; pedestrian clearance as a gate on leaving a phase with rail as the only exception; minimum green bypassed by preemption; a failed detector and a waiting pedestrian both expressed as standing calls; the rail layer's two stages; dwell serves the Foundry crossing on demand like a resting A; a named resume rule. What it leaves out, and should say so: per-movement transitions (a shared movement gets a needless yellow on entry and on exit, the Route 12 crossing is cut when entering clearance from C although nothing green conflicts with it, and on exit to a phase with identical greens the whole of Route 12 through goes yellow, all-red, and green), stuck-on detector detection (only the fault flag is handled), an emitter hold, and pedestrian intervals continuing through track clearance. On the four incidents it produces the same times as section 6.

## 6. M2 reference design: per-movement transitions

```
// P1: main loop, every 100 ms
tick(now):
    update_detectors(now)                         // P2
    update_rail(now)                              // P4
    update_emergency(now)                         // P5
    target = choose_target(now)                   // P3
    drive_signals(target, now)                    // P7
    log(now, target, states)

// P2: detectors, buttons, calls, failure detection
update_detectors(now):
    for d in D:
        occ = read(d)
        if amplifier_fault(d): d.failed = true
        if occ and not d.prev: d.occ_since = now
        if not occ: d.occ_since = none
        if d.occ_since != none and now - d.occ_since >= 600 s: d.failed = true   // M2 refinement: stuck-on loop
        if d.failed and not d.alarmed: raise_alarm(d); d.alarmed = true
        if occ or d.failed:                       // failed = constant occupancy = recall to max
            d.last_seen = now
            place_call(phase_of(d), now)
        d.prev = occ
    for x in X:
        if pressed(x) and x.state == DONT_WALK: x.pedcall = true
        if x.pedcall: place_call(phase_of(x), now)   // a waiting pedestrian is a standing call, same pattern as a failed detector

place_call(P, now):
    if P == A: return                             // a Foundry crossing press is a walk request only; A is always callable
    if not call[P]: call[P] = true; call_time[P] = now

// P3: priority layer. Order of the lines is the precedence table.
choose_target(now):
    if rail.active:   return TC if rail.stage == CLEAR else DWELL
    if emerg.active:  return E
    return ring_target(now)

// P4: rail layer
update_rail(now):
    if circuit_signal():
        if not rail.active:
            rail.active = true; rail.stage = CLEAR; rail.tc_green_since = none   // T2, T8, second half of T4
    else if rail.active:
        rail.active = false; ring_resume()                                     // T5/T6 via P3, first half of T4
    if rail.active and rail.stage == CLEAR and all_green(TC):
        if rail.tc_green_since == none: rail.tc_green_since = now
        if now - rail.tc_green_since >= 20 s: rail.stage = DWELL                // T3

// P5: emergency layer
update_emergency(now):
    if emitter_signal():
        emerg.last_seen = now; emerg.active = true
    else if emerg.active and now - emerg.last_seen >= 2 s:                     // M2 refinement: 2 s hold
        emerg.active = false
        if not rail.active: ring_resume()                                      // T9

// P6: normal ring
ring_target(now):
    P = ring.current
    if not all_green(P): return P                 // transition still in progress
    if not should_end(P, now): return P
    call[P] = false                               // call consumed; vehicles still on the loop, or a waiting pedestrian, re-place it
    ring.current = next_called(P); return ring.current                         // T1

should_end(P, now):                               // normal termination only; preemption bypasses it (A12)
    g = now - green_since[P]
    if g < min[P]: return false
    if ped_of(P) != none and ped_of(P).state in {WALK, FDW}: return false
    if P == A: return exists Q in {B, C}: call[Q] and now - call_time[Q] >= 10 s
    if g >= max[P]: return true
    return no detector of P has last_seen within 3 s                          // gap out

next_called(P): walk SEQUENCE cyclically after P; return first Q with call[Q] or Q == A
ring_resume(): ring.current = first Q in [C, B, A] with call[Q] or Q == A

// P7: safe transition, per movement (M2 refinement). Never shortens a yellow. Never greens a movement against a WALK/FDW.
drive_signals(target, now):
    truncate_ok = (target == TC)                                               // the single exception: the clearance green
    for x in X:
        if x.state in {WALK, FDW} and x not in continue[target]:
            if x.state == WALK: x.state = FDW; x.timer = now + fdw[x]
            else if truncate_ok and x conflicts with greens[target]: x.state = DONT_WALK
        if x.state == WALK and now >= x.timer: x.state = FDW; x.timer = now + fdw[x]
        if x.state == FDW and now >= x.timer: x.state = DONT_WALK
    for m in M:
        if m.state == GREEN and m not in greens[target] and parallel_crossing(m).state == DONT_WALK:
            m.state = YELLOW; m.timer = now + yellow[m]
        if m.state == YELLOW and now >= m.timer:
            m.state = RED; last_red = now
    clear = (every m not in greens[target] is RED) and (no m in M is YELLOW)
            and (now - last_red >= 2 s) and (no x in X in {WALK, FDW} conflicts with greens[target])
    if clear:
        for m in greens[target] with m.state == RED: m.state = GREEN
        if all_green(target) and served != target:
            served = target; green_since[target] = now
            for x in start[target] with x.pedcall: start_walk(x, now)
        if served in {A, DWELL} and PX_F.pedcall and PX_F.state == DONT_WALK and (served == DWELL or not (call[B] or call[C])):
            start_walk(PX_F, now)                                              // a resting A, or dwell, serves a walk at once

start_walk(x, now): x.state = WALK; x.timer = now + 7 s; x.pedcall = false
```

Design notes on the pseudocode. The order of lines in P3 is the whole precedence policy; changing the policy means reordering lines, not editing branches. P7 is the only place that changes a signal output, so R3 is enforced in exactly one function. A failed detector and a waiting pedestrian are not special branches anywhere downstream: P2 makes both look like a permanently occupied loop, and the ring logic already knows what to do with that. Truncation is one boolean in P7 and applies to the clearance target only. A circuit bounce (clear then rise) is T6 then T2 with no special case: the clear resumes toward C, and if the rise comes within the 6 s transition, southbound never leaves green.

## 7. Walkthroughs

### 7.1 The 2 April rail incident (packet: seven queued, phase A 12 s in, circuit signals at t=0; train at t=50; gates start down t=25, horizontal t=33)

| t (s) | Event | Signals | Southbound queue |
|---|---|---|---|
| 0 | circuit rises: rail.active, stage CLEAR; target TC (P3 line 1); A's 30 s minimum is bypassed (A12) | EB_T, WB_T green, PX_F DONT_WALK, so both go YELLOW | 7 |
| 4 | yellows expire | EB_T, WB_T RED, last_red=4 | 7 |
| 6 | clear (2 s all-red) | SB GREEN; TC fully green; tc_green_since=6 | 7, starting to move |
| 6 to 26 | TC runs 20 s | SB green, all else red | 7 plus about 1 arrival: 8 clear the stop line by 26 |
| 25 | gates begin to descend | | vehicles behind the gate stop north of the tracks |
| 26 | stage DWELL (T3); target DWELL | SB YELLOW | 0 to 2 vehicles (those that crossed between 24 and 27) |
| 29 | SB RED | | |
| 31 | clear | EB_T, WB_T GREEN (DWELL) | at most 2 in the 60 m storage; none on the tracks |
| 33 | gates horizontal | | none on the tracks |
| 50 to about 140 | train passes | DWELL holds; NB and SB detectors accumulate call[C] | |
| 140 | circuit clears: rail.active false; ring_resume picks C (T6) | EB_T, WB_T YELLOW 4, RED, 2 s all-red | |
| 146 | | NB, SB GREEN, runs to max 30 for the released platoon | |

Present controller: phase A held from t=0 through the train; queue grew to 10; two on the crossing at t=33. Reference (both designs; section 6a gives identical times because A and TC share no movement): nothing on the crossing at t=33, because the queue was emptied before the gate closed and the gate then caps what can arrive.

### 7.2 The 3 June overlapping preemption (emitter at t=0 during phase A resting; circuit at t=14, train at t=64, gates start t=39, horizontal t=47; truck reaches the intersection at about t=25, a panelist-script value inside the packet's 20 to 30 s)

| t (s) | Event | Signals (section 6; section 6a differs only in that EB_T also shows yellow and red from 0 to 6) |
|---|---|---|
| 0 | emitter rises: emerg.active; target E = {EB_T, EB_L} (P3 line 2) | WB_T YELLOW; EB_T stays GREEN (it is in the target) |
| 4 | WB_T RED, last_red=4 | |
| 6 | clear | EB_L GREEN; E fully green |
| 14 | circuit rises: rail.active, stage CLEAR; target TC (P3 line 1 outranks line 2; emerg.active stays true) | EB_T, EB_L YELLOW |
| 18 | RED, last_red=18 | |
| 20 | clear | SB GREEN; TC runs to 40 |
| 25 | truck arrives, sees red, stops per department procedure | |
| 40 | stage DWELL; target DWELL | SB YELLOW 3, RED at 43 |
| 45 | clear | EB_T, WB_T GREEN; truck proceeds east (if turning north it must wait for the train regardless) |
| 47 | gates horizontal | at most 2 vehicles in the 60 m storage; none on the tracks |
| about 61 | emitter lost (the packet's 41 s plus the 20 s the truck waited); with the 2 s hold emerg.active is false at 63; rail still active, so no resume yet | DWELL holds |
| about 154 | circuit clears; ring_resume picks C | via yellow and all-red to C |

Present controller: phase A held from 0 to 41; nine queued, the ninth on the crossing at t=47. Reference: tracks clear at t=47; the truck loses about 20 s. The reverse precedence (emergency over rail) would hold E until t=43, enter TC at t=49, and still be clearing at t=64 when the train arrives; that is the number the candidate should be able to produce when asked why rail wins.

### 7.3 The 19 May pedestrian clearance (emitter at t=0, phase C green, PX_R in FDW with 9 s remaining)

t=0: target E. PX_R is not in continue[E] and is in FDW; truncate_ok is false, so it continues. NB and SB cannot go yellow while their parallel crossing is in FDW. t=9: PX_R DONT_WALK; NB, SB YELLOW. t=12: RED. t=14: EB_T, EB_L GREEN. The truck, due at t=20 to 30, finds green. The pedestrian was on the far curb at t=9, before any Route 12 movement received green. Worst case for the truck (request at the start of WALK, which is cut to flashing at once under A11): 18 + 3 + 2 = 23 s. Protecting WALK as well gives 30 s; both fit the 30 s the department accepted (hidden fact 2); the difference is the 7 s.

### 7.4 The 14 March detector failure

07:41: amplifier_fault(SB) true, so SB.failed, alarm raised, call[C] placed every tick. Phase A, resting, sees a call; at 07:41:10 (10 s after the call, A already past its 30 s minimum) should_end(A) is true; yellow, all-red, C green by about 07:41:16 and running to its 30 s maximum because the failed detector counts as seen. Wait under the reference: about 16 s instead of 9 minutes, and maintenance knows.

## 8. Complexity

Per tick: O(|M| + |X| + |D|) = 12 objects, constant work each; memory is the phase table plus a few dozen scalars. There is no search and no queue. The interesting cost is latency, not computation: the worst-case time from a request to its target green is bounded by the longest pedestrian clearance plus yellow plus all-red (23 s for emergency, a full Route 12 crossing flashing interval plus Foundry yellow plus all-red, or 30 s if WALK is protected; 5 or 6 s for rail depending on which yellow is running, because of truncation), and those bounds are what the design should be judged on.

## 9. Known limitations

- Westbound right-turners share the through head and head north into the closed gate during DWELL; the 60 m storage absorbs them at these volumes. The alternative, westbound through red for the whole train, costs westbound Route 12 up to 3 minutes per train; a right-turn red arrow is the hardware fix. This is the design's named simplification.
- Track clearance is a fixed 20 s. It could end early on a southbound gap-out or run until t=25 if the detector still shows vehicles; the fixed value is simpler and fits the budget.
- Yellow does not overlap flashing DON'T WALK (A8), which costs the fire truck up to 5 s. Overlapping them is a knob some agencies use.
- A track circuit input stuck "on" leaves the intersection in DWELL indefinitely with Foundry Street red; an alarm after 5 minutes of rail.active (trains take at most 3) is the minimum mitigation.
- A pending pedestrian call is treated as constant occupancy on its phase, so a press that arrives after WALK was skipped brings the phase back without a vehicle; the pedestrian still waits through A's 30 s minimum.
- A failed detector recovers only by maintenance reset; a transient fault flag therefore costs a truck roll.
- The 10-minute stuck-on threshold (M2 refinement) is a policy number, not a measured one.
- In the atomic-phase design (6a), a circuit bounce longer than the 6 s transition gives northbound a green toward a lowered gate for a few seconds; the gate itself stops those vehicles.
- The rail truncation cuts the flashing interval to zero; a floor of 4 s (10 s agreement budget minus 6 s entry) is available and not used.
- A stuck push button is undetected and holds a 25 s C service every cycle; the stuck-on timer applies to loops only.
- start_walk consumes the pedestrian call, and a WALK cut to flashing by a preemption does not restore it; that pedestrian must press again. Restoring the call when WALK is cut is one line in the same loop.
- No coordination with neighboring signals; no time-of-day variation of phase A's minimum or the recall length.

## 10. Alternative design: fixed-time plans by time of day

Keep P3, P4, P5, P7 unchanged. Replace P2 and P6 with a plan table: AM (06:00 to 09:00) A 40 s, B 10 s, C 20 s; midday A 35, B 8, C 15; PM (15:00 to 18:00) A 40, B 12, C 25; detectors ignored. Pedestrian intervals still bind. Preemption still works because the layers above the ring are untouched.

| | Actuated (reference) | Fixed-time by time of day |
|---|---|---|
| Detector failure | Must be handled (P2); 14 March is the cost of not handling it | Irrelevant; detectors unused |
| Wasted green | Low; B and C skipped or gapped out when empty | High at off-peak; C runs 15 s to an empty street every cycle |
| Route 12 throughput | Highest, since A rests | Fixed share; A is cut every cycle |
| Tuning burden | Five timing values and a threshold | Re-timing every time volumes change |
| Preemption logic | Same | Same |
| Complexity | P2 and P6 (about 35 lines) | A lookup (about 8 lines) |
| Best fit | This intersection: heavy arterial, light minor street, a failure history to manage | An intersection with balanced volumes or unreliable detection |

## 11. What an A2 typically produces on this case and why it falls short

A single loop over a fixed sequence A, B, C with the timings as constants, and a special-case branch per input. `if train: hold A, Foundry red` reproduces 2 April, because the candidate reasoned "keep vehicles away from the tracks" without asking which vehicles are already on them. `if fire: set A green now` reproduces 19 May, because the phase change and the signal change are the same operation in their design; there is no separate function that owns yellow and all-red. A boolean `in_preemption` reproduces 3 June, because two requests cannot both be true in one flag, and the candidate never asked whether the second request on 3 June was lost or outranked. Detector failure is either unhandled (14 March again) or handled as `if fault: skip C`, which is 14 March by design. The typical A2 design also lets a pedestrian interval be a property of the phase's green time rather than a constraint on ending it, so any early termination cuts it, and applies the minimum green to preemption because it applies everywhere else. When grilled, the A2 defends each branch locally ("the train is more important") and cannot say what the design does when two branches are true at once, because the design has no answer.

The M1 design (section 6a) separates three things the A2 design fuses: what should be green (a precedence order), how to get there safely (one function that writes outputs), and what normal operation wants (the ring). Each incident is then a consequence of one missing piece, and each fix is one line in one place.

## 12. Designer notes

- Section 6a passes at M1. Per-movement transitions, the 10-minute stuck-on timer, the 2 s emitter hold, and pedestrian intervals continuing through track clearance are M2 refinements; the rubric is calibrated to 6a and the grill asks for the refinements only as follow-ups or panel-introduced cases.
- The flash layer was cut in round 1: it tied to no incident and added a fourth layer.
- Track clearance is southbound only and dwell is Route 12 through only, with both left turns red. Hidden fact 5 gives only the prohibition; the candidate deduces the movements from the geometry. The westbound right turn is the deliberate simplification a candidate should be able to name.
- Phase A has no maximum by construction; this is what makes the 14 March incident possible and what makes the failed-detector rule necessary.
- The 50 s circuit warning, 25 s gate descent, 8 s to horizontal, 8-vehicle storage, and 20 s clearance are chosen so the reference sequence fits with margin (clearance ends at t=26 against gates horizontal at t=33), the un-truncated pedestrian case does not (t=36), and a design that honors A's 30 s minimum under rail does not (t=54 against a train at t=50).
- The fire truck's 20 to 30 s and the department's accepted 30 s are chosen so that both WALK policies (23 s and 30 s worst case) fit and the choice is defended on cost, not compliance.
- Truncation applies to the clearance target only (round 2): the dwell target has no time budget, so it waits for pedestrians like any phase. Dwell serves the Foundry crossing on demand, since nothing green conflicts with it.
- Hidden facts settle precedence, both truncation policies, the truck's movements, the crossing agreement's prohibition, and the minimum-green bypass; recall length, clearance details, dwell movements, and the resume phase are the candidate's. A candidate who assumes the opposite on a settled point and says so is not failed for it unless the design then reproduces an incident.
