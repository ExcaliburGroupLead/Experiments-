# Reference solution: Route 12 at Foundry Street

## 1. Requirements extracted from the packet

Each requirement is followed by the packet sentence it comes from.

- R1. Three normal phases A (Route 12 through), B (Route 12 lefts), C (Foundry Street), with per-phase minimum and maximum greens: B 5/15, C 8/30, A 30/none. "Minimum and maximum greens: phase B 5 and 15 seconds; phase C 8 and 30 seconds. Phase A has a 30-second minimum green and no maximum."
- R2. Phase A rests in green with no calls and ends once it has been green 30 s and a call has waited 10 s. "it rests in green while no other phase has a call, and ends once it has been green at least 30 seconds and a call has been waiting at least 10 seconds."
- R3. Every green ends with its yellow (4 s Route 12, 3 s Foundry) and 2 s all-red before a conflicting green. "Yellow is 4 seconds on Route 12 and 3 seconds on Foundry Street, followed in every case by 2 seconds of all-red. A green ends with its yellow and the all-red before any conflicting movement receives green." This applies to preemption entry and exit as much as to normal phase changes; the 19 May incident is what happens when it does not.
- R4. B and C are actuated: served only on a call, extended while a vehicle was seen within 3 s, capped at maximum. "Phases B and C are served only when a detector or push button has placed a call since the phase last ended. Once green, each continues past its minimum while its detector has reported a vehicle within the last 3 seconds, and ends at its maximum regardless."
- R5. Detectors fail two ways: open (flagged) and shorted (constant occupancy, not flagged). The controller must not let a failed detector starve a phase. "The detector amplifier raises a fault flag when a loop circuit is open. A loop with a shorted wire reports constant occupancy..." plus the 14 March incident.
- R6. Two pedestrian crossings, each tied to a phase, with WALK then flashing DON'T WALK (7+10 with A, 7+18 with C); the flashing interval is the time a pedestrian needs, so a phase with an active pedestrian interval cannot end before it. "The flashing interval is the time a pedestrian needs to reach the far curb."
- R7. A push button places a call on the phase, which means a pedestrian call on C makes C's effective minimum 25 s. "A push button places a call on the associated phase."
- R8. Rail: on the circuit signal (about 50 s before the train) the controller must get the southbound queue off the tracks before the gates are horizontal (33 s after the signal), which needs a southbound green of about 20 s. "The 60 m between crossing and stop line holds eight queued vehicles; a queue of eight takes about 20 seconds to clear after a green begins." plus the 2 April incident.
- R9. While the train passes, movements heading into the crossing must not be sent green; the circuit clearing ends the rail condition. "the signal clears once the train has passed."
- R10. Emergency: on the emitter signal, give the eastbound truck a green within 20 to 30 s; the truck may go straight or turn left; the receiver reports presence only. "reach the intersection 20 to 30 seconds after leaving the apron, and either continue east or turn left onto Foundry Street northbound ... reports presence only."
- R11. Emergency preemption ends when the emitter is lost. "holds it until the signal is lost."
- R12. Two preemption inputs can overlap and both must be honored in some order. The 3 June incident and "accepts one preemption input at a time and discards a second."
- R13. Flashing operation 23:00 to 05:00, with a safe entry and exit. "changes to flashing operation at 23:00 ... and returns to normal operation at 05:00."
- R14. The controller decides on events and timers, not on a fixed cycle: the inputs are detectors, buttons, circuit, emitter, clock. The Task paragraph.

Noise: 18,400 vehicles per day, repaving date, Halden heads, $31,000 cabinet.

## 2. Assumptions (stated to the panel)

- A1. Rail preemption outranks emergency preemption, which outranks normal operation (hidden fact 1). A lower request is held, never discarded.
- A2. Only rail may truncate a pedestrian clearance (hidden facts 2 and 3).
- A3. Track clearance green is southbound Foundry Street only; during the train, northbound Foundry and the eastbound left are red and Route 12 through runs (hidden fact 5).
- A4. The emergency phase is eastbound through plus eastbound left (hidden fact 4).
- A5. A failed detector, either mode, puts its phase on recall to maximum plus an alarm; a loop occupied continuously for 10 minutes is failed (hidden facts 6 and 7).
- A6. After any preemption the controller resumes at the first of C, B, A with a call (hidden fact 8).
- A7. The emergency request is held 2 s after signal loss (hidden fact 9).
- A8. Flash is not interrupted by preemption; entry waits for an active preemption to end (hidden fact 11).
- A9. A vehicle movement stays green until the pedestrian interval that runs parallel to it has ended; yellow does not overlap flashing DON'T WALK.
- A10. A pedestrian call that arrives while its phase is resting (A with no conflicting call) starts WALK immediately; otherwise it waits for the next service.
- A11. Tick rate 100 ms; all timers are compared against the clock, not decremented.
- A12. A WALK interval may be cut to flashing DON'T WALK at once by any preemption request (a pedestrian still on the curb simply does not start); the flashing interval itself is what A2 protects.

## 3. Data structures

- Movements M = {EB_T, WB_T, EB_L, WB_L, NB, SB}. Each has state in {GREEN, YELLOW, RED}, a timer, and a yellow time (4, 4, 4, 4, 3, 3).
- Crossings X = {PX_F (crosses Foundry, parallel to EB_T/WB_T), PX_R (crosses Route 12, parallel to NB/SB)}. Each has state in {WALK, FDW, DONT_WALK}, a timer, walk 7, fdw (10, 18), and a pedcall flag. A crossing conflicts with every movement outside its own phase's green set.
- Phase table (section 4.2): for each phase, greens (a set of movements), peds (a set of crossings allowed to WALK), min, max, and the layer that may request it.
- Detectors D = {NB, SB, EBL, WBL}, each with prev, occ_since, last_seen, failed, alarmed, and the phase it calls.
- Calls: call[P], call_time[P] for P in {B, C}; pedcall per crossing.
- Layer state: rail {active, stage in {CLEAR, DWELL}, tc_green_since}; emerg {active, last_seen}; flash {active, exit_until}; ring {current}; served (the last phase that became fully green); green_since[P]; last_red (time the most recent movement turned red).
- SEQUENCE = [C, B, A] (leading left; a configuration value).

## 4. State model

### 4.1 Per-movement and per-crossing states

Movement: GREEN --(target excludes m and its parallel crossing is DONT_WALK)--> YELLOW --(yellow timer)--> RED --(target includes m, no movement YELLOW, 2 s since last_red, no conflicting crossing in WALK/FDW)--> GREEN.

Crossing: DONT_WALK --(its phase becomes fully green with a pedcall, or its phase is resting and a pedcall arrives)--> WALK --(walk timer, or target excludes the crossing)--> FDW --(fdw timer, or rail truncation)--> DONT_WALK.

### 4.2 Phase table

| Row | Phase | Greens | Peds allowed | Min | Max | Requested by |
|---|---|---|---|---|---|---|
| A | Route 12 through | EB_T, WB_T | PX_F | 30 | none (rests) | ring |
| B | Route 12 lefts | EB_L, WB_L | none | 5 | 15 | ring, on EBL/WBL call |
| C | Foundry Street | NB, SB | PX_R | 8 (25 with ped) | 30 | ring, on NB/SB/button call |
| TC | track clearance | SB | none | 20 fixed | 20 | rail layer, stage CLEAR |
| DWELL | train passing | EB_T, WB_T | PX_F | until circuit clears | none | rail layer, stage DWELL |
| E | fire truck | EB_T, EB_L | none | until emitter lost + 2 s | none | emergency layer |
| FLASH | night | EB_T, WB_T flashing yellow; others flashing red | none | 23:00 to 05:00 | | clock |

### 4.3 Controller-level transitions (targets, not instantaneous signal states; every one passes through the safe transition in P7)

| Row | From | To | Event |
|---|---|---|---|
| T1 | normal phase P | next called phase | should_end(P) true (P6) |
| T2 | any non-flash state | TC | circuit signal rises: rail.active, stage CLEAR |
| T3 | TC | DWELL | TC fully green for 20 s |
| T4 | DWELL | TC | circuit signal rises again (stopped train restarts) |
| T5 | TC or DWELL | E | circuit clears while emitter present |
| T6 | TC or DWELL | resume phase (C, B, A first with call) | circuit clears, no emitter |
| T7 | normal phase | E | emitter rises, rail not active |
| T8 | E | TC | circuit rises during E (rail outranks) |
| T9 | E | resume phase | emitter absent for 2 s, rail not active |
| T10 | normal phase | FLASH | clock reaches 23:00 and no preemption active (else deferred until it ends) |
| T11 | FLASH | A | clock reaches 05:00, via 6 s all-red; a preemption active at 05:00 takes over through P3 |

## 5. Decision points

The algorithm runs every 100 ms tick. Within the tick, decisions are triggered by: a detector or button changing (calls, failure detection, P2); the circuit or emitter input changing (layer state, P4/P5); the clock crossing 23:00 or 05:00 (P8); a phase timer expiring (should_end, P6); a yellow, walk, flashing, or all-red timer expiring (P7). The priority layer (P3) picks a target every tick from layer state; the safe transition (P7) moves the signals toward it. Because P3 is recomputed every tick, a higher-priority request arriving mid-transition simply changes the target; nothing in progress is cut short except through the one rail truncation rule.

## 6. Pseudocode

```
// P1: main loop, every 100 ms
tick(now):
    update_detectors(now)                         // P2
    update_rail(now)                              // P4
    update_emergency(now)                         // P5
    update_flash(now)                             // P8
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
        if d.occ_since != none and now - d.occ_since >= 600 s: d.failed = true
        if d.failed and not d.alarmed: raise_alarm(d); d.alarmed = true
        if occ or d.failed:                       // failed = constant occupancy = recall to max
            d.last_seen = now
            place_call(phase_of(d), now)
        d.prev = occ
    for x in X:
        if pressed(x) and x.state == DONT_WALK:
            x.pedcall = true; place_call(phase_of(x), now)

place_call(P, now):
    if not call[P]: call[P] = true; call_time[P] = now

// P3: priority layer. Order of the lines is the precedence table.
choose_target(now):
    if flash.active:  return FLASH
    if rail.active:   return TC if rail.stage == CLEAR else DWELL
    if emerg.active:  return E
    return ring_target(now)

// P4: rail layer
update_rail(now):
    if circuit_signal():
        if not rail.active:
            rail.active = true; rail.stage = CLEAR; rail.tc_green_since = none
        else if rail.stage == DWELL and circuit_rose_this_tick():
            rail.stage = CLEAR; rail.tc_green_since = none          // T4
    else if rail.active:
        rail.active = false; ring_resume()                          // T5/T6 via P3
    if rail.active and rail.stage == CLEAR and all_green(TC):
        if rail.tc_green_since == none: rail.tc_green_since = now
        if now - rail.tc_green_since >= 20 s: rail.stage = DWELL     // T3

// P5: emergency layer
update_emergency(now):
    if emitter_signal():
        emerg.last_seen = now; emerg.active = true
    else if emerg.active and now - emerg.last_seen >= 2 s:
        emerg.active = false
        if not rail.active: ring_resume()                           // T9

// P6: normal ring
ring_target(now):
    P = ring.current
    if not all_green(P): return P                 // transition still in progress
    if not should_end(P, now): return P
    call[P] = false                               // call consumed; vehicles still on the loop re-place it
    ring.current = next_called(P); return ring.current              // T1

should_end(P, now):
    g = now - green_since[P]
    if g < min[P]: return false
    if ped_of(P).state in {WALK, FDW}: return false
    if P == A: return exists Q in {B, C}: call[Q] and now - call_time[Q] >= 10 s
    if g >= max[P]: return true
    return no detector of P has last_seen within 3 s               // gap out

next_called(P): walk SEQUENCE after P; return first Q with call[Q] or Q == A
ring_resume(): ring.current = first Q in [C, B, A] with call[Q] or Q == A

// P7: safe transition. Never shortens a yellow. Never greens a movement against a WALK/FDW.
drive_signals(target, now):
    if target == FLASH: drive_flash(now); return
    if now < flash.exit_until: hold all RED; return                // T11 exit interval
    truncate_ok = target in {TC, DWELL}                             // the single exception: rail
    for x in X:
        if x.state in {WALK, FDW} and x not in peds[target]:
            if x.state == WALK: x.state = FDW; x.timer = now + fdw[x]
            else if truncate_ok: x.state = DONT_WALK
        if x.state == FDW and now >= x.timer: x.state = DONT_WALK
    for m in M:
        if m.state == GREEN and m not in greens[target] and parallel_crossing(m).state == DONT_WALK:
            m.state = YELLOW; m.timer = now + yellow[m]
        if m.state == YELLOW and now >= m.timer:
            m.state = RED; last_red = now
    clear = (no m in M is YELLOW) and (now - last_red >= 2 s)
            and (no x in X in {WALK, FDW} conflicts with greens[target])
    if clear:
        for m in greens[target] with m.state == RED: m.state = GREEN
        if all_green(target) and served != target:
            served = target; green_since[target] = now
            for x in peds[target] with x.pedcall: start_walk(x)
        if served == A and not any call[B], call[C] and PX_F.pedcall and PX_F.state == DONT_WALK:
            start_walk(PX_F)                                        // resting phase serves a walk at once
    for x in X: if x.state == WALK and now >= x.timer: x.state = FDW; x.timer = now + fdw[x]

start_walk(x): x.state = WALK; x.timer = now + 7 s; x.pedcall = false

// P8: flash layer
update_flash(now):
    if in_window(now, 23:00, 05:00) and not flash.active and not rail.active and not emerg.active:
        flash.active = true                                          // T10
    if not in_window(now, 23:00, 05:00) and flash.active:
        flash.active = false; flash.exit_until = now + 6 s; ring.current = A   // T11
drive_flash(now): every GREEN -> YELLOW -> RED as in P7, then after 2 s all-red: EB_T, WB_T flash yellow, others flash red
```

Design notes on the pseudocode. The order of lines in P3 is the whole precedence policy; changing the policy means reordering lines, not editing branches. P7 is the only place that changes a signal output, so R3 is enforced in exactly one function. A failed detector is not a special branch anywhere downstream: P2 makes it look like a permanently occupied loop, and the ring logic already knows what to do with that. Rail truncation is one boolean in P7.

## 7. Walkthroughs

### 7.1 The 2 April rail incident (packet: seven queued, phase A 12 s in, circuit signals at t=0; train at t=50; gates start down t=25, horizontal t=33)

| t (s) | Event | Signals | Southbound queue |
|---|---|---|---|
| 0 | circuit rises: rail.active, stage CLEAR; target TC (P3 line 2) | EB_T, WB_T green, PX_F DONT_WALK, so both go YELLOW | 7 |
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

Present controller: phase A held from t=0 through the train; queue grew to 10; two on the crossing at t=33. Reference: nothing on the crossing at t=33, because the queue was emptied before the gate closed and the gate then caps what can arrive.

### 7.2 The 3 June overlapping preemption (emitter at t=0 during phase A resting; circuit at t=14, train at t=64, gates start t=39, horizontal t=47; truck reaches the intersection at about t=25)

| t (s) | Event | Signals |
|---|---|---|
| 0 | emitter rises: emerg.active; target E = {EB_T, EB_L} (P3 line 3) | WB_T YELLOW; EB_T stays GREEN (it is in the target) |
| 4 | WB_T RED, last_red=4 | |
| 6 | clear | EB_L GREEN; E fully green |
| 14 | circuit rises: rail.active, stage CLEAR; target TC (P3 line 2 outranks line 3; emerg.active stays true) | EB_T, EB_L YELLOW |
| 18 | RED, last_red=18 | |
| 20 | clear | SB GREEN; TC runs to 40 |
| 25 | truck arrives, sees red, stops per department procedure | |
| 40 | stage DWELL; target DWELL | SB YELLOW 3, RED at 43 |
| 45 | clear | EB_T, WB_T GREEN; truck proceeds east (if turning north it must wait for the train regardless) |
| 47 | gates horizontal | at most 2 vehicles in the 60 m storage; none on the tracks |
| about 52 | emitter lost 2 s (truck through): emerg.active false; rail still active, so no resume yet | DWELL holds |
| about 154 | circuit clears; ring_resume picks C | via yellow and all-red to C |

Present controller: phase A held from 0 to 41; nine queued, the ninth on the crossing at t=47. Reference: tracks clear at t=47; the truck loses about 20 s. The reverse precedence (emergency over rail) would hold E until t=43, enter TC at t=49, and still be clearing at t=64 when the train arrives; that is the number the candidate should be able to produce when asked why rail wins.

### 7.3 The 19 May pedestrian clearance (emitter at t=0, phase C green, PX_R in FDW with 9 s remaining)

t=0: target E. PX_R is not in peds[E] and is in FDW; truncate_ok is false, so it continues. NB and SB cannot go yellow while their parallel crossing is in FDW. t=9: PX_R DONT_WALK; NB, SB YELLOW. t=12: RED. t=14: EB_T, EB_L GREEN. The truck, due at t=20 to 30, finds green. The pedestrian was on the far curb at t=9, before any Route 12 movement received green. Worst case for the truck (request at the start of WALK, which is cut to flashing at once under A12): 18 + 3 + 2 = 23 s, accepted under hidden fact 2. Had WALK been protected as well it would be 30 s, which is the number a candidate who protects both should be able to produce.

### 7.4 The 14 March detector failure

07:41: amplifier_fault(SB) true, so SB.failed, alarm raised, call[C] placed every tick. Phase A, resting, sees a call; at 07:41:10 (10 s after the call, A already past its 30 s minimum) should_end(A) is true; yellow, all-red, C green by about 07:41:16 and running to its 30 s maximum because the failed detector counts as seen. Wait under the reference: about 16 s instead of 9 minutes, and maintenance knows.

## 8. Complexity

Per tick: O(|M| + |X| + |D|) = 12 objects, constant work each; memory is the phase table plus a few dozen scalars. There is no search and no queue. The interesting cost is latency, not computation: the worst-case time from a request to its target green is bounded by the longest pedestrian clearance plus yellow plus all-red (23 s for emergency, a full Route 12 crossing flashing interval plus Foundry yellow plus all-red; 6 s for rail because of truncation), and those bounds are what the design should be judged on.

## 9. Known limitations

- Westbound right-turners head north into the closed gate during DWELL; the 60 m storage absorbs them at these volumes, but at higher volumes a right-turn red arrow during dwell would be needed.
- Track clearance is a fixed 20 s. It could end early on a southbound gap-out or run until t=25 if the detector still shows vehicles; the fixed value is simpler and fits the budget.
- Yellow does not overlap flashing DON'T WALK (A9), which costs the fire truck up to 5 s. Overlapping them is a knob some agencies use.
- A track circuit input stuck "on" leaves the intersection in DWELL indefinitely with Foundry Street red; an alarm after 5 minutes of rail.active (trains take at most 3) is the minimum mitigation.
- A failed detector recovers only by maintenance reset; a transient fault flag therefore costs a truck roll.
- The 10-minute stuck-on threshold is a policy number, not a measured one.
- No coordination with neighboring signals; no time-of-day variation of phase A's minimum.

## 10. Alternative design: fixed-time plans by time of day

Keep P3, P4, P5, P7, P8 unchanged. Replace P2 and P6 with a plan table: AM (06:00 to 09:00) A 40 s, B 10 s, C 20 s; midday A 35, B 8, C 15; PM (15:00 to 18:00) A 40, B 12, C 25; detectors ignored. Pedestrian intervals still bind. Preemption still works because the layers above the ring are untouched.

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

A single loop over a fixed sequence A, B, C with the timings as constants, and a special-case branch per input. `if train: hold A, Foundry red` reproduces 2 April, because the candidate reasoned "keep vehicles away from the tracks" without asking which vehicles are already on them. `if fire: set A green now` reproduces 19 May, because the phase change and the signal change are the same operation in their design; there is no separate function that owns yellow and all-red. A boolean `in_preemption` reproduces 3 June, because two requests cannot both be true in one flag. Detector failure is either unhandled (14 March again) or handled as `if fault: skip C`, which is 14 March by design. The typical A2 design also lets a pedestrian interval be a property of the phase's green time rather than a constraint on ending it, so any early termination cuts it. When grilled, the A2 defends each branch locally ("the train is more important") and cannot say what the design does when two branches are true at once, because the design has no answer.

The M1 design separates three things the A2 design fuses: what should be green (P3, a precedence order), how to get there safely (P7, the only writer of outputs), and what normal operation wants (P6). Each incident is then a consequence of one missing piece, and each fix is one line in one place.

## 12. Designer notes

- I chose a per-movement transition model (each movement has its own state) over an atomic-phase model. Atomic phases are acceptable at M1 but cost the fire truck a needless yellow on its own lane when entering E from A; the grill includes a question on this.
- Track clearance is southbound only and dwell is Route 12 through only, with both left turns red. The westbound left could run in dwell but conflicts with eastbound through anyway.
- Phase A has no maximum by construction; this is what makes the 14 March incident possible and what makes the failed-detector rule necessary.
- The 50 s circuit warning, 25 s gate descent, 8 s to horizontal, 8-vehicle storage, and 20 s clearance are chosen so the reference sequence fits with margin (clearance ends at t=26 against gates horizontal at t=33) and the un-truncated pedestrian case does not (t=36).
- The fire truck's 20 to 30 s and the worst-case 23 s emergency entry are chosen to make the non-truncation policy cost something real, so the candidate has to defend it rather than treat it as free.
- Hidden facts settle the four underspecified points; the case is meant to reward asking, and a candidate who assumes the opposite on any of them and says so is not failed for it unless the design then reproduces an incident.
