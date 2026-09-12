# Reference solution: Harlow County Paratransit Dispatch

Sections are numbered so grill-questions.md and rubric.md can cite them. Pseudocode sections are 6.1 through 6.9. State table rows are T1 through T13.

## 1. Requirements extracted from the packet

| # | Requirement | Packet sentence it comes from |
|---|---|---|
| R1 | Travel time between any two addresses is 2 minutes per mile of grid distance (east-west plus north-south). No routing engine. | "estimated as the east-west distance plus the north-south distance, at an average speed of 30 miles per hour" |
| R2 | Every stop has a service time: 2 minutes ambulatory, 5 minutes wheelchair, on both boarding and alighting. | "Boarding or alighting takes 2 minutes for an ambulatory rider and 5 minutes for a rider in a wheelchair" |
| R3 | Three vehicle types with fixed seat and wheelchair capacities; a wheelchair position is not a seat. | "9 lift-equipped vans with 6 seats and 2 wheelchair positions ... A wheelchair position cannot be used as a seat." |
| R4 | A wheelchair rider can only be served by a vehicle with a free wheelchair position. | Same sentence plus the van 4 incident. |
| R5 | Seat demand per trip is 1 or 2 (companion). | "A companion occupies a seat; 8% of trips include one." |
| R6 | Each route starts and ends at the garage (10, 8) inside an 8.5-hour shift with staggered starts, and contains a 30-minute break. | "Each driver works an 8.5-hour shift that begins and ends at the garage and includes a 30-minute break." |
| R7 | Booked trips have a 30-minute pickup window; the vehicle must arrive within it. | "Each booked trip receives a 30-minute pickup window." and "A pickup is on time when the vehicle arrives within the window." |
| R8 | Appointment trips must arrive at the dropoff at or before the appointment time. | "A dropoff is on time when the vehicle arrives at or before the appointment time." |
| R9 | Windows and appointments can be mutually infeasible as entered; the system must detect this. | "Bookings on file include a trip with a 08:00 to 08:30 window and a 08:45 appointment at a destination 26 minutes away" |
| R10 | Max ride time per rider: max(2 x direct, 30 minutes). Measurement basis is underspecified. | "may not be on board for longer than twice the direct travel time ... or 30 minutes, whichever is greater." |
| R11 | Overnight batch build at 18:00 for booked trips; incremental handling of about 35 same-day requests during the day. | "At 18:00 each day the vehicle schedules for the next day are built." and "35 are same-day requests" |
| R12 | Same-day acceptance depends on finding a vehicle; the acceptance test is the design's to define. | "Same-day requests are accepted when a vehicle can be found" |
| R13 | Cancellations arrive at any stage including after dispatch; no-shows consume a stop and a wait. | "a third of those cancellations arrive after the vehicle has left" and "Drivers wait at the pickup address" |
| R14 | Return trips are linked to outbound trips and have no appointment. | "most riders with an appointment also book a return trip, which has a pickup window and no appointment time" |
| R15 | Vehicles drop out mid-day; their remaining work must be reassigned with the wheelchair constraint intact. | "removed from service during the day about twice a week" and the van 9 incident. |
| R16 | Inserting a same-day trip must not push an existing rider past their appointment (the dialysis incident) or violate their ride-time limit. | The 07:53 incident: 09:10 dropoff for a 08:30 appointment; 76 minutes on board against a 40-minute limit. |
| R17 | Assignment should not spread vehicles thinly when trips can share; leaving a region uncovered has a cost. | The 13:10 incident. |
| R18 | Event sources are booking system, tablet stop events, and 30-second locations; the design is event-driven. | "Available integrations" paragraph and "when it decides it". |

Noise identified and set aside: county population, fleet purchase price, fuel cost, number of dispatchers, the year the fleet was bought.

## 2. Assumptions (each one is a hidden-info answer or an explicit choice)

- A1. Appointment governs over pickup window (H1). Latest pickup = min(window end, appointment minus direct travel minus boarding time).
- A2. No-show wait is 5 minutes starting at max(arrival, window start) (H2, H7). Forward propagation assumes zero wait for planning and the re-check assumes the actual wait once it is happening.
- A3. Same-day trips may consume slack but may not create a violation for any booked trip (H3).
- A4. Ride time is measured from actual boarding and uses the grid direct time (H4).
- A5. No-show on the outbound trip leaves the return scheduled and flagged (H5).
- A6. Break: 30 minutes, start between 11:00 and 13:30, vehicle empty, taken in place (H6).
- A7. A same-day rider is offered a window; the system treats the request as earliest = requested time, latest = requested time + 60 minutes, and tells the rider the window it found. If nothing fits, the rider is offered the best near-miss time or declined. (Designer choice; see section 12.)
- A8. Tablet events may be late, duplicated, or out of order; handlers are idempotent (H9).
- A9. When at-risk trips cannot all be saved, appointment trips are protected before return trips (H10).

## 3. Data structures

```
Trip:
  id, rider_id, linked_trip_id (return or outbound, may be null)
  pickup_xy, dropoff_xy
  seats (1 or 2), wheelchair (bool)
  win_start, win_end            # 30-minute pickup window
  appt                          # dropoff deadline or null
  kind: BOOKED | SAME_DAY
  direct = travel(pickup_xy, dropoff_xy)
  max_ride = max(2 * direct, 30)
  dwell = 5 if wheelchair else 2
  state (section 4), vehicle_id, boarded_at (actual, once known)

Stop:                            # one route entry
  trip_id (null for BREAK/GARAGE), kind: PICKUP | DROPOFF | BREAK | GARAGE_START | GARAGE_END
  xy (for BREAK: "wherever the vehicle is", travel = 0)
  earliest, latest               # for PICKUP: win_start, latest_pickup; for DROPOFF: 0, appt or +inf; BREAK: 11:00, 13:30; GARAGE_END: 0, shift_end
  service                        # dwell, 30 for BREAK, 0 for garage
  seat_delta, wc_delta           # +/- on pickup/dropoff, 0 otherwise
  planned_arrive, planned_start, planned_depart, slack   # outputs of 6.2
  status: PENDING | DONE

Vehicle:
  id, seats_cap, wc_cap, shift_start, shift_end
  route: ordered list of Stop (index 0 is GARAGE_START)
  next_index                     # first PENDING stop
  xy_now, t_now                  # from location feed and last event
  seats_used, wc_used, on_board: {trip_id -> boarded_at}
  state: OFF_SHIFT | IN_SERVICE | ON_BREAK | OUT_OF_SERVICE

Knobs (operator-tunable, defaults in brackets):
  NOSHOW_WAIT [5 min], SAMEDAY_LEAD [0 min], SAMEDAY_LATEST_OFFSET [60 min], SLACK_WEIGHT w [0.5],
  SLACK_BUFFER B [10 min], TRAVEL_PAD [0%], RECHECK_INTERVAL [2 min], RETURN_MAX_SLIP [60 min]
```

The route is the single source of truth for what a vehicle will do next. Trip state is derived from which of its two stops is DONE plus the events in section 4. There is one scoring function (6.4) and one feasibility function (6.3); every decision (overnight build, same-day request, reassignment after breakdown, dispatcher override) calls the same two.

## 4. State model

Trip states: REQUESTED (same-day only), BOOKED, SCHEDULED, DISPATCHED, ARRIVED, ON_BOARD, COMPLETED, NO_SHOW, CANCELLED, DENIED.

| Row | From | Event | To | Side effects |
|---|---|---|---|---|
| T1 | BOOKED | 18:00 build or reinsertion (6.6, 6.8) finds a vehicle | SCHEDULED | Pickup and dropoff stops added to vehicle route; planned times set |
| T2 | BOOKED | build finds no feasible vehicle | BOOKED (flag UNPLACED) | Dispatcher list; window may be renegotiated with rider (H1) |
| T3 | REQUESTED | 6.7 finds feasible insertion | SCHEDULED | Rider told the window; stops added |
| T4 | REQUESTED | 6.7 finds none | DENIED | Rider offered best near-miss window if any |
| T5 | SCHEDULED | vehicle departs the stop before this pickup (DEPART event at prior stop) | DISPATCHED | Tablet shows this stop as next |
| T6 | DISPATCHED | tablet ARRIVED at pickup | ARRIVED | noshow_deadline = max(arrival, win_start) + NOSHOW_WAIT; tablet shows countdown |
| T7 | ARRIVED | tablet BOARDED | ON_BOARD | boarded_at recorded; load updated; dropoff deadline = min(appt, boarded_at + max_ride) |
| T8 | ARRIVED | tablet NO_SHOW, accepted only when now >= noshow_deadline | NO_SHOW | Both stops removed from route; linked return flagged OUTBOUND_NOSHOW (not cancelled, A5); re-propagate route |
| T9 | ON_BOARD | tablet DROPPED | COMPLETED | Load updated; stop DONE |
| T10 | BOOKED, SCHEDULED, DISPATCHED, ARRIVED | rider cancels | CANCELLED | Stops removed; if DISPATCHED or later, recorded as late cancel and driver notified; re-propagate |
| T11 | SCHEDULED, DISPATCHED | vehicle OUT_OF_SERVICE | BOOKED | Reinserted by 6.8 with wheelchair trips first |
| T12 | ON_BOARD | vehicle OUT_OF_SERVICE | ON_BOARD (TRANSFER) | Transfer trip created: pickup = vehicle location, dropoff and deadline unchanged, ride clock keeps the original boarded_at; reinserted by 6.8 |
| T13 | SCHEDULED | re-check (6.9) moves trip to another vehicle, or dispatcher override | SCHEDULED | Stops moved; both routes re-propagated; drivers notified |

Idempotency rules (A8): an event for a transition that has already happened is ignored; BOARDED without ARRIVED implies ARRIVED at the same timestamp; DROPPED without BOARDED is rejected to the tablet for confirmation; NO_SHOW before the deadline is rejected with the remaining wait shown.

Vehicle states: OFF_SHIFT to IN_SERVICE at shift start; IN_SERVICE to ON_BREAK when the BREAK stop starts (allowed only when on_board is empty); ON_BREAK to IN_SERVICE after 30 minutes; any to OUT_OF_SERVICE on the dispatcher's entry; OUT_OF_SERVICE is terminal for the day.

## 5. Decision points (what the system decides and when)

| When | Trigger | Decision | Code |
|---|---|---|---|
| 18:00 daily | Booking cutoff | Full assignment of booked trips to 16 routes | 6.6 |
| Any time 06:00 to 15:00 | Same-day request entered | Accept or decline, and on which vehicle at which position | 6.7 |
| Any time | Stop event (ARRIVED, BOARDED, DROPPED, NO_SHOW) | Trip transition; route re-propagation | 6.8 |
| Any time | Cancellation | Remove stops; re-propagate | 6.8 |
| Any time | Vehicle out of service | Reinsert its remaining and on-board trips | 6.8 |
| Every RECHECK_INTERVAL and after every event | Timer or event | Which stops are at risk and whether any trip should move vehicles | 6.9 |
| Any time | Dispatcher override | Accept with the feasibility report shown | 6.3 with vehicle fixed |

There is no global re-optimization during the day. Routes change only by insertion, removal, or moving a single trip. This is a deliberate choice (section 9).

## 6. Pseudocode

### 6.1 Travel and window derivation

```
function travel(a, b):
    return 2 * (|a.x - b.x| + |a.y - b.y|) * (1 + TRAVEL_PAD)        # minutes

function derive_windows(trip):                                    # run at intake and at 18:00
    trip.direct   = travel(trip.pickup_xy, trip.dropoff_xy)
    trip.max_ride = max(2 * trip.direct, 30)
    latest_pickup = trip.win_end
    if trip.appt != null:
        latest_pickup = min(trip.win_end, trip.appt - trip.direct - trip.dwell)   # A1
    if latest_pickup < trip.win_start:
        flag(trip, "WINDOW_APPT_CONFLICT")     # packet's 08:00-08:30 / 08:45 case: latest = 08:17
        # dispatcher may move win_start earlier (H1); the trip is not schedulable until resolved
    trip.latest_pickup = latest_pickup
```

### 6.2 Forward propagation and backward slack (the core)

```
function propagate(vehicle, from_index, start_xy, start_t):
    # Returns (feasible, first_violation, route with planned times and slack filled in)
    t = start_t; xy = start_xy
    on_board = copy(vehicle.on_board)           # trip_id -> boarded_at
    seats = vehicle.seats_used; wc = vehicle.wc_used
    for i in from_index .. len(route)-1:
        s = route[i]
        arrive = t + (0 if s.kind == BREAK else travel(xy, s.xy))
        start  = max(arrive, s.earliest)        # A2/H7: wait if early, service cannot begin before window
        if s.kind == PICKUP:
            if start > trip(s).latest_pickup: return (false, s, ...)
            seats += trip(s).seats; wc += (1 if trip(s).wheelchair else 0)
            if seats > vehicle.seats_cap or wc > vehicle.wc_cap: return (false, s, ...)
            on_board[s.trip_id] = start + s.service          # planned boarding
        if s.kind == DROPOFF:
            deadline = min(trip(s).appt or +inf, on_board[s.trip_id] + trip(s).max_ride)   # A4: from boarding
            if arrive > deadline: return (false, s, ...)
            seats -= trip(s).seats; wc -= (1 if trip(s).wheelchair else 0)
            delete on_board[s.trip_id]
        if s.kind == BREAK:
            if len(on_board) > 0: return (false, s, ...)       # A6
            if start > s.latest: return (false, s, ...)
        if s.kind == GARAGE_END and arrive > vehicle.shift_end: return (false, s, ...)
        s.planned_arrive = arrive; s.planned_start = start; s.planned_depart = start + s.service
        t = s.planned_depart; xy = s.xy if s.kind != BREAK else xy
    backward_slack(vehicle)
    return (true, null, route)

function backward_slack(vehicle):
    # latest time each stop may start without any later stop being late
    LT[last] = route[last].latest_effective        # shift_end for GARAGE_END
    for i from last-1 down to 0:
        own = route[i].latest_effective            # latest_pickup, dropoff deadline, break latest
        LT[i] = min(own, LT[i+1] - travel(route[i].xy, route[i+1].xy) - route[i].service)
        route[i].slack = LT[i] - route[i].planned_start
```

Note on `latest_effective` for a DROPOFF: it uses the planned boarding time from the forward pass, so slack is consistent with A4. Note on BREAK: its latest is 13:30 and its own service time is 30, so a route whose stops before the break are delayed will show the break's slack shrinking, which is the intended behaviour.

### 6.3 Feasibility of one insertion

```
function feasible_insertion(vehicle, trip, i, j):
    # insert PICKUP after route[i] and DROPOFF after route[j], with j >= i (j == i means back-to-back)
    if trip.wheelchair and vehicle.wc_cap == 0: return false       # capability filter, R4, before any arithmetic
    if i < vehicle.next_index - 1: return false                     # cannot insert before the stop the driver is heading to
    candidate = copy(vehicle.route) with pickup_stop(trip) inserted at i+1 and dropoff_stop(trip) at j+2
    (ok, viol, _) = propagate(candidate_vehicle, vehicle.next_index, vehicle.xy_now, vehicle.t_now)
    return ok
```

Every downstream stop is checked, including the break, the shift end, and every on-board rider's ride clock. That single call is what makes the dialysis case impossible to reproduce.

### 6.4 Cost of a feasible insertion

```
function insertion_cost(vehicle, trip, i, j):
    before = vehicle.route (already propagated)
    after  = candidate route from 6.3 (already propagated)
    added_travel = total_travel(after) - total_travel(before)          # vehicle minutes, includes deadhead from wherever it is
    slack_consumed = 0
    for each stop s present in both:
        slack_consumed += max(0, min(before.slack[s], B) - min(after.slack[s], B))   # only count slack below the buffer B
    return added_travel + w * slack_consumed
```

Two terms. Added travel is the direct operating cost and it naturally punishes sending an idle vehicle across the county (the deadhead is counted). Slack consumed, capped at B minutes per stop, punishes insertions that leave a route with no margin for a no-show wait or a slow trip, without punishing the use of abundant slack. There is no separate "idle vehicle" term and no zone term; section 7.2 shows the two terms already produce sharing in the 13:10 case.

### 6.5 Cheapest insertion across the fleet

```
function insert_trip(trip, candidates = all vehicles IN_SERVICE or OFF_SHIFT with shift covering the window):
    best = null
    for v in candidates:
        if trip.wheelchair and v.wc_cap == 0: continue
        for i in v.next_index-1 .. len(v.route)-2:
            if route[i].planned_depart + travel(route[i].xy, trip.pickup_xy) > trip.latest_pickup: break   # prune: later i only gets later
            for j in i .. len(v.route)-2:
                if feasible_insertion(v, trip, i, j):
                    c = insertion_cost(v, trip, i, j)
                    if best == null or c < best.cost: best = (v, i, j, c)
    if best == null: return NONE
    apply best; propagate(best.v); trip.state = SCHEDULED; notify driver if best.i < v.next_index + 1
    return best
```

### 6.6 Overnight build (18:00)

```
function build_overnight(trips):
    for v in vehicles: v.route = [GARAGE_START(shift_start), BREAK(11:00..13:30), GARAGE_END(shift_end)]
    for t in trips: derive_windows(t)
    order = trips sorted by:
        (1) wheelchair trips first            # scarce resource: 9 vans x 2 positions
        (2) then trips with appt, by appt ascending
        (3) then the rest, by win_start
    for t in order:
        if flagged WINDOW_APPT_CONFLICT: send to dispatcher list; continue
        if insert_trip(t) == NONE: t.flag = UNPLACED; dispatcher list (T2)
    # optional improvement: for each UNPLACED trip, try removing one cheap trip from a full route and re-inserting both; skipped in v1
```

Ordering rationale: insert the most constrained trips while the routes are empty and options are plentiful. The hardest trips to place are wheelchair trips (9 of 16 vehicles) and appointment trips (hard deadline), in that order. Return trips have only a window and are the most flexible.

### 6.7 Same-day request

```
function on_same_day_request(req, now):
    trip = Trip(req); trip.kind = SAME_DAY
    trip.win_start = max(req.requested_time, now + SAMEDAY_LEAD)   # lead time knob, default 0
    trip.win_end   = trip.win_start + SAMEDAY_LATEST_OFFSET  # A7
    derive_windows(trip)
    result = insert_trip(trip)                               # same feasibility, same cost; booked riders' constraints are hard (A3)
    if result == NONE:
        alt = cheapest insertion with win_end relaxed to end of service    # near-miss offer
        trip.state = DENIED; return (DECLINED, alt.planned_pickup if alt else null)
    trip.state = SCHEDULED
    return (ACCEPTED, planned pickup window = [planned_start, planned_start + 30])
```

The same-day trip receives the window the insertion found, not the other way round. Booked riders are never re-timed to make room (A3); a dispatcher may override, and the override runs 6.3 and shows what it breaks.

### 6.8 Event handlers

```
on ARRIVED(vehicle, stop, ts):           # T6
    if stop.status == DONE or trip.state >= ARRIVED: return       # idempotent
    trip.state = ARRIVED; trip.noshow_deadline = max(ts, trip.win_start) + NOSHOW_WAIT
    vehicle.t_now = ts; vehicle.xy_now = stop.xy; recheck(vehicle)

on BOARDED(vehicle, stop, ts):           # T7
    if trip.state < ARRIVED: apply ARRIVED(ts) first
    if trip.state >= ON_BOARD: return
    trip.state = ON_BOARD; trip.boarded_at = ts; vehicle.on_board[trip] = ts; load += ...
    stop.status = DONE; advance next_index; recheck(vehicle)

on NO_SHOW(vehicle, stop, ts):           # T8
    if ts < trip.noshow_deadline: reject to tablet with remaining wait; return
    trip.state = NO_SHOW; remove both stops; flag linked return OUTBOUND_NOSHOW (do not cancel, A5)
    advance next_index; recheck(vehicle)

on DROPPED(vehicle, stop, ts):           # T9
    if trip.state != ON_BOARD: reject for confirmation; return
    trip.state = COMPLETED; remove from on_board; load -= ...; stop DONE; advance; recheck(vehicle)

on CANCEL(trip, ts):                     # T10
    if trip.state in {ON_BOARD, COMPLETED, NO_SHOW}: return
    late = trip.state in {DISPATCHED, ARRIVED}
    trip.state = CANCELLED; remove stops; if late: notify driver; recheck(vehicle)

on OUT_OF_SERVICE(vehicle, ts):          # T11, T12
    vehicle.state = OUT_OF_SERVICE
    batch = []
    for trip in vehicle.on_board: batch.add(transfer_trip(trip, pickup = vehicle.xy_now, keep dropoff, appt, boarded_at))
    for stop in pending pickups on route: batch.add(trip(stop)); trip.state = BOOKED
    sort batch: wheelchair first, then by latest_pickup / deadline ascending
    for t in batch: if insert_trip(t) == NONE: dispatcher alert(t, "UNPLACED")
```

### 6.9 Periodic re-check

```
function recheck(vehicle):               # also called every RECHECK_INTERVAL for every IN_SERVICE vehicle
    xy, t = latest location report, now
    if vehicle.state == ARRIVED at a pickup and now < noshow_deadline: t = noshow_deadline   # assume the full wait once waiting has begun
    (ok, viol, _) = propagate(vehicle, vehicle.next_index, xy, t)
    if ok: clear at_risk flags; return
    at_risk = pending stops with planned_start > latest_effective
    movable = trips in at_risk not yet ON_BOARD, ordered: return trips first, then appointment trips by appt descending
        # move the least protected trip first (A9); moving one trip often fixes the rest
    for trip in movable:
        r = insert_trip(trip, candidates = all other vehicles)
        if r != NONE: move trip (T13); (ok, ...) = propagate(vehicle); if ok: break
    if not ok:
        alert dispatcher with the list of stops and projected lateness, appointment stops highlighted
        # dispatcher may override; system does not silently drop anyone
```

## 7. Walkthrough on the packet's incidents

### 7.1 The dialysis rider (07:53, van 7)

State at 07:53. Van 7 (lift van, 6 seats, 2 wheelchair positions) is at (12, 6). R1 boarded at 07:52 (ARRIVED then BOARDED, rows T6, T7), boarded_at = 07:52, planned departure 07:54. R1 dropoff D1 at (16, 12): direct = 2 x (4 + 6) = 20 minutes, max_ride = max(40, 30) = 40, appt 08:30, so deadline = min(08:30, 07:54 + 40 = 08:34) = 08:30. Van 7's route after D1 (invented for the walkthrough, consistent with a full morning): P3, a wheelchair rider at (18, 14), window 08:15 to 08:45, appointment 09:00 at (14, 15).

Planned times without the same-day trip (6.2): D1 arrive 08:14, depart 08:16; P3 arrive 08:24, depart 08:29; D3 arrive 08:39 against a 09:00 appointment. Slack at D1 is 16 minutes, at P3 is 21 minutes.

Same-day request S at 07:53 (6.7): (15, 3) to (5, 10), ambulatory, requested pickup 08:00. With SAMEDAY_LEAD at its default of 0, win_start = max(08:00, 07:53) = 08:00 and win_end = 09:00 (A7). direct = 2 x (10 + 7) = 34, max_ride = 68.

What the naive rule did: nearest vehicle with a seat is van 7 (6 miles). Insert P2 next, D2 next. Propagate: P2 arrive 08:06, depart 08:08; D2 arrive 08:42, depart 08:44; D1 arrive 09:10. 09:10 > 08:30, and R1's ride would be 07:54 to 09:10 = 76 minutes against a limit of 40. Both hard constraints fail. The packet's 09:10 is exactly what the grid produces.

What 6.5 does: enumerate (i, j) on van 7.
- P2 after P1, D2 before D1: D1 at 09:10. Infeasible (appointment and ride time).
- P2 after P1, D2 after D1: P2 08:06, depart 08:08; D1 arrive 08:28, which is inside the deadline, R1 ride 34 minutes, fine; D2 arrive 08:56, S ride 48 minutes against 68, fine; then P3 arrive 08:56 + 2 + travel((5,10),(18,14)) = 34 = 09:32, which is past P3's 08:45 latest. Infeasible.
- P2 after P1, D2 after D3: D1 08:28, P3 depart 08:43, D3 08:53 (fine), D2 arrive 09:26, S ride 08:08 to 09:26 = 78 minutes against 68. Infeasible.
- P2 after D1 or later: P2 arrive after 08:36 and then D2 pushes P3 past 08:45 or S's ride past 68. Infeasible.
Van 7 has no feasible position. Under greedy nearest this is the point where the naive design has nothing to fall back on.

Other vehicles (two shown; the rest are pruned by the latest_pickup check or the wheelchair filter, which does not apply here).
- Standard van 3 at (14, 2), empty, next stop P5 at (9, 9), window 08:30 to 09:00, then D5 at (12, 14), appointment 09:30. Insert P2, D2 before P5: P2 arrive 07:57, wait to 08:00 (H7), depart 08:02; D2 arrive 08:36, S ride 34 minutes, depart 08:38; P5 arrive 08:48, inside window; D5 arrive 09:06 against 09:30. Feasible. Added travel: 24 minutes. Slack at P5 drops from 30 to 12 (18 consumed, of which only the part below B = 10 counts: min(30,10) - min(12,10) = 0). Cost = 24 + 0.5 x 0 = 24.
- Sedan 11 at (18, 6), empty, next P6 at (19, 10), window 08:40 to 09:10. P2 08:05, D2 08:41, P6 arrive 09:11. One minute past latest. Infeasible; the near-miss is recorded but not used.

Decision: van 3, cost 24. S is told the window 08:00 to 08:30, picked up 08:00, dropped 08:36. R1 is dropped at 08:14 for the 08:30 appointment. The dialysis session happens.

Why not just reject S: the design's first duty is to protect booked riders (A3); its second is to accept as many same-day requests as the slack allows. Rejection is only the outcome when every (vehicle, i, j) fails, which the walkthrough shows did not happen.

### 7.2 The two vehicles at (3, 14) and (3, 13) (13:10)

R7: (3, 14) to (7, 9), window 13:30 to 14:00, direct 18, max_ride 36. R8: (3, 13) to (8, 10), window 13:35 to 14:05, direct 16, max_ride 32. Two idle vehicles A and B at the garage (10, 8), both able to take ambulatory riders.

Overnight (6.6) R7 is inserted first (earlier window). Vehicle A: garage to P7 is 26 minutes, so A leaves 13:04 or waits at the door; P7 start 13:30, depart 13:32; D7 arrive 13:50. Now R8. Candidate 1, vehicle B alone: added travel = 24 (to P8) + 16 (to D8) + return to garage later; at least 40. Candidate 2, vehicle A with P8 after P7 and D8 after D7: P8 arrive 13:34, wait to 13:35, depart 13:37; D7 arrive 13:53, R7 ride 21 minutes against 36; D8 arrive 13:59, R8 ride 22 against 32. Added travel = 2 + 16 + 4 - 18 = 4 minutes. Slack at D7 is unlimited (no appointment), so slack_consumed = 0. Cost = 4 versus at least 40. Vehicle A takes both; vehicle B stays at the garage.

At 13:20 the same-day request at (17, 2): vehicle B at the garage is 13 miles away, 26 minutes. 6.7 inserts it on B with pickup at 13:46. Accepted. The 22-mile figure in the packet is what happens when "available" means "idle" and vehicles are assigned one trip at a time.

### 7.3 Lift van 9 (10:40)

OUT_OF_SERVICE (6.8, rows T11 and T12). Batch = van 9's on-board riders as transfer trips plus its pending pickups, wheelchair trips first. The (2, 3) rider, wheelchair, window 10:45 to 11:15: insert_trip skips vans 1, 3, 4, 5, 8 (standard) and the two sedans in the first line of 6.3 before any arithmetic. Among the 8 remaining lift vans, feasibility and cost decide. If none can reach (2, 3) by 11:15 with a free wheelchair position, the trip is UNPLACED and the dispatcher is told at 10:41, not at 10:58 when a van with no lift is standing at the door. Van 4 was never a candidate.

## 8. Complexity

Per insertion: candidates V = 16, positions (i, j) about n squared / 2 with n stops per route, each checked by a propagation of O(n). Overnight n grows to about 55 (26 trips, 52 stops, break, two garage stops), so one insertion costs at most 16 x 1500 x 55, about 1.3 million simple operations; 385 insertions is well under a minute on any machine. During the day the pruning in 6.5 (break when even the earliest pickup is too late) removes most positions; a same-day request is answered in under a second. The re-check is O(n) per vehicle per tick. No step is exponential; the price of that is that the overnight build is greedy and not optimal, which section 9 accepts.

## 9. Known limitations and the knobs that go with them

- Greedy insertion order can leave a trip UNPLACED that a different order would place. Mitigation is the dispatcher list and, if needed later, a one-swap improvement pass (6.6 comment). This is accepted because 385 trips on 16 vehicles is a lightly loaded instance.
- The travel estimate has no traffic. TRAVEL_PAD and SLACK_BUFFER B are the knobs; the observable symptom of a pad that is too small is a rising count of re-check alerts in the same hour every day; too large, falling same-day acceptance with no lateness.
- No-show planning assumes zero wait until the driver has arrived, then the full 5 minutes. Assuming 5 minutes at every pending pickup would cut same-day acceptance by roughly the number of pickups times 5 minutes per route; assuming zero means every actual no-show eats slack downstream. The re-check exists to catch the second case.
- The cost function has two hand-set weights (w, B). If w is too high the system refuses same-day trips that were fine; if too low it packs routes with no margin and the re-check fires constantly. The measurable symptom for each is stated, which is how an operator would find out.
- Moving a trip between vehicles in 6.9 changes a rider's vehicle after they were told one; the rider does not care which van, but the driver tablet must update.
- Dispatcher override can create an infeasible route on purpose; the system reports it and does not block it. Whether it should block is a policy question, not an algorithm question.

## 10. Alternatives

### 10.1 Zone-based assignment

Divide the county into four zones of 10 x 8 miles with four vehicles each (at least two lift vans per zone). A request goes to the cheapest feasible insertion among that zone's vehicles only, using the same 6.2 and 6.3; cross-zone trips belong to the pickup zone. This directly prevents the 13:10 coverage gap by construction and gives each dispatcher a zone to own.

### 10.2 Periodic batch re-optimization

Every 15 minutes, take all trips not yet DISPATCHED, clear them from routes, and rebuild with 6.6 from the vehicles' current positions. Same-day requests wait for the next batch.

| | Cheapest insertion, fleet-wide (reference) | Zone-based | 15-minute batch rebuild |
|---|---|---|---|
| Handles the dialysis incident | Yes, by 6.3 | Yes, same check | Yes, but the request waits up to 15 minutes for an answer |
| Handles the coverage gap | By cost, not by rule; can still drain a region if the numbers say so | By rule | By cost |
| Same-day answer time | Immediate | Immediate | Up to 15 minutes; dispatcher cannot confirm on the call |
| Vehicle utilization | Highest | Lower; cross-zone trips and uneven demand waste capacity | Highest, and can undo bad early choices |
| Stability of the plan riders and drivers see | Routes change only by insertion or one move | Same | Whole routes can change every 15 minutes; drivers dislike it |
| Complexity to explain and tune | Two weights | Two weights plus zone boundaries and a balancing rule | Same as reference plus a rebuild schedule |
| Failure mode | Over-consolidation when w and B are low | Wheelchair capacity per zone can run out while another zone has a free lift van | Riders told one vehicle, then another, repeatedly |

The reference picks fleet-wide insertion because the packet's coverage incident is a consequence of assigning trips one at a time to idle vehicles, which the cost function already fixes, and because zones add a balancing problem the packet gives no data for. Zones are the right answer if the county later says dispatchers must own geographic areas, or if wheelchair vans are stationed regionally.

## 11. What an A2 typically produces on this case and why it falls short

- Nearest-available-vehicle with a seat check and a wheelchair flag, plus a window check on the new trip only. It reproduces the dialysis incident exactly because it never looks past the new trip's own stops. When shown, the A2 adds "and check the next stop too," which is one stop of lookahead and still fails when the violation is two stops later (P3 in 7.1).
- Six separate if-branches (wheelchair, companion, appointment, return, no-show, break) instead of one propagation that treats every stop the same. The break is usually missing entirely.
- A static dropoff deadline computed overnight, so every delay produces phantom ride-time violations or, worse, none.
- No-show handled as "skip the stop" with no wait rule, no deadline, and the return trip either forgotten or cancelled automatically.
- Same-day requests treated as new bookings with a fixed window given by the rider, so the system either rejects most of them or breaks booked riders to fit them.
- On defense: "nearest is obviously best" and "I'd add an optimizer for the overnight build" without being able to say what the optimizer would optimize or what the greedy version gets wrong.

The M1 version is smaller, not bigger: one propagation function, one feasibility function, one cost with two named weights, one state table, and a walkthrough that lands the dialysis rider at 08:14.

## 12. Designer notes

- Geometry: grid distance at 2 minutes per mile was chosen so every number in the packet and walkthrough is mental arithmetic. All incident times in the packet were computed from it and reconcile exactly (09:10, 08:06, 08:42).
- Same-day window (A7): the packet gives no rule. The reference treats the request as a window of [requested time, requested time + 60] with an optional lead time knob (SAMEDAY_LEAD, default 0) so that the 07:53 request in the walkthrough has the window 08:00 to 09:00 and the packet's own timeline holds. A candidate may pick any window rule and should say why; the panelist should accept any defended choice with a latest offset between 30 and 90 minutes.
- Van 7's downstream stop P3 and the states of vans 3 and 11 are invented for the walkthrough. The panelist may supply them to a candidate who asks "what else was on van 7's route," and should, because the answer changes the outcome (without P3, van 7 could take S after D1).
- The ride-time floor of 30 minutes was included so that short trips can share; without it a 10-minute trip has a 20-minute limit and almost never shares.
- The brief's four underspecified points (window vs appointment, no-show wait, same-day displacement, ride-time basis) are all in the packet and all in hidden-info as H1, H2, H3, H4. Two extras (break rules H6, early arrival H7) were added because the propagation code cannot be written without them.
- Decided not to require a "will-call" return mechanic (rider phones when ready). It is realistic but adds a fourth request type, and the same-day path already covers it.
