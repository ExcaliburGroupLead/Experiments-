# Reference solution: Fulton Row Kitchen, Order Sequencing

## 1. Requirements extracted from the packet

Each requirement is mapped to the packet sentence it comes from. "Quoted" means the app's promised ready time.

1. Every item of an order must be ready close to the same time, and close to when it is collected. From: "The fries were done 11 minutes before the thigh... cold fries." and the hold limits sentence.
2. Each item type has a hold limit measured from leaving its station to packing; past it the item is discarded and remade. From: "Hold limits, measured from the time an item leaves its station until it is packed: fries 5 minutes, tenders 8, burgers and chicken thighs 10, pizza 12, bowls 20."
3. Stations have capacity, and capacity binds: grill 6 patty positions, fryer 2 baskets (3 fries or 2 tenders each), cold station 1 at a time, oven 4 per 6-minute cycle with entry only at cycle start, pack 1 order at a time. From: "The line has five stations..." paragraph.
4. Cook and pack times are fixed per item type: patty 4, thigh 8, fries 3, tenders 6, bowl 3, pizza 6; pack 2 (or 4 for more than 8 items). From: the same paragraph.
5. An order has a quoted ready time: receipt plus 20 minutes (up to 12 items) or 45 minutes (more). From: "Each app quotes the customer a ready time of 20 minutes... and 45 minutes for larger orders."
6. The courier's ETA becomes visible 5 to 12 minutes after receipt and is updated every minute; it is the collection time the kitchen should aim at, and it is uncertain (half within 2 minutes, one in five more than 5 minutes late). From: "The app dispatches a courier... updated every minute. Half of couriers arrive within 2 minutes..."
7. Starting work at receipt and serving stations first-come-first-served produces couriers waiting (14 minutes) and items done far apart (11 minutes). From: the 18:42 and 17:40 incidents and "Tickets print at receipt."
8. A large order must not monopolize a station while small orders with nearer deadlines wait; the large order has 25 minutes of slack that was wasted. From: the 12:10 incident ("handed off at 12:31, 24 minutes before its quoted time").
9. Packed hot items (not fries) can wait in the cabinet up to 25 minutes, which is a second buffer after the pass. From: "A hot-holding cabinet... up to 25 minutes. Fries are never placed in the cabinet."
10. The fryer goes down for 12 minutes once per shift; the timing is currently a cook's choice and a bad choice makes nine orders late. From: "The fryer oil is filtered once per shift..."
11. A remade item leaves the order's other items waiting at the pass, so the remake must be planned against the hold limits of those items. From: "When an item fails a check at packing... the order's other items wait at the pass."
12. Items at the pass must be attributable to an order; unmarked fries and handwritten numbers caused a mix-up. From: the "no onion" incident and "fries cups are unmarked."
13. Peak load is 4 to 6 orders per 5 minutes, so the design must run continuously on events, not as a batch. From: "peak is 17:30 to 20:30, when it receives 4 to 6 orders per 5 minutes."
14. The tablet offers three actions to the kitchen: accept, busy, ready. From: "The tablet has an accept button, a busy toggle, and a ready button per order."

Noise identified and set aside: square footage and rent, Instagram followers, average ticket value, the delisted fourth app, the brand names.

## 2. Assumptions (stated, each one obtained from a clarifying question or declared)

- A1. Cooking may start before a courier is assigned; "begin preparation" is advisory (hidden H1).
- A2. The apps count "late" only past quoted + 5 minutes and "courier wait" past 5 minutes; neither measures temperature (H2). The design therefore targets min(ETA, quoted + 5) once an ETA exists, and quoted before that.
- A3. A thigh occupies 2 grill positions (H5). A basket holds one item type only, from any orders (H6).
- A4. The busy toggle adds 10 minutes to quotes on new orders for 30 minutes; individual rejection only within 2 minutes (H3).
- A5. An order is ready only when every item is present and within hold; companions that will not survive a remake are refired (H4).
- A6. Large orders may be packed in trays into the cabinet as waves complete (H9).
- A7. The filter cycle may run any time between 14:00 and 21:00 and cannot be skipped (H7).
- A8. Cooks tap start at each station; done is inferred from cook time unless tapped (H10).
- A9. Item done events are accurate to the minute; all times are whole minutes.

## 3. Data structures

```
Order   { id, app, brand, received, quoted, eta (null until dispatch), n_items,
          state, F (planned finish-cooking time), pass_slot, waves[] (only if n_items > 12),
          ready_at, courier_arrived_at }
Item    { id, order, type, station, units, cook, hold, state,
          latest_start, earliest_start, started_at, done_at, remake_count }
Station { name, capacity_units, in_use_units, down_until, queue (items QUEUED for this station) }
Job     { same shape as Item; used for the filter cycle: station=fryer, units=2 baskets, cook=12,
          deadline 21:00, not tied to an order }

ItemType table (units are grill positions, basket portions, cold slots, oven slots):
  patty   grill  1 unit   cook 4  hold 10
  thigh   grill  2 units  cook 8  hold 10
  fries   fryer  1/3 basket  cook 3  hold 5
  tenders fryer  1/2 basket  cook 6  hold 8
  bowl    cold   1 unit   cook 3  hold 20
  pizza   oven   1/4 cycle   cook 6  hold 12
```

Knobs (constants an operator can tune):
```
LATE_TOL       = 5   minutes past quoted before the app counts the order late
HOLD_BUFFER    = 2   minutes of hold kept in reserve when opening an item's start window
REPLAN_DELTA   = 2   minutes the ETA must move before the order is re-planned
SHARE_CAP      = 1/2 of a station's units one order may hold while another order has a startable item there
WAVE_UNITS     = 3 grill units or 1 basket per wave for orders over 12 items
LATE_ALERT     = 3   projected-late orders in the next 15 minutes before busy mode is recommended
```

## 4. State model

### Order states

| Row | From | Event | To | Action |
|---|---|---|---|---|
| S1 | (new) | ORDER_RECEIVED | PLANNED | assign pass_slot; if n_items > 12 split into waves; plan(o) |
| S2 | PLANNED | COURIER_ASSIGNED or ETA_UPDATE moving by >= REPLAN_DELTA | PLANNED | plan(o) |
| S3 | PLANNED | first item starts | IN_PROGRESS | none |
| S4 | IN_PROGRESS | ETA_UPDATE by >= REPLAN_DELTA, or an item starts late | IN_PROGRESS | reanchor(o): rewindow unstarted items; hold-check HOLDING items, refire failures |
| S5 | IN_PROGRESS | last item reaches HOLDING | PACKABLE | enqueue at pack, ordered by F |
| S6 | PACKABLE | packer starts | PACKING | none |
| S7 | PACKING | PACK_DONE, every item passes | READY | press ready button; cabinet clock starts for hot items |
| S8 | PACKING | ITEM_FAILED(i) | IN_PROGRESS | i -> QUEUED (remake); reanchor(o, now + i.cook); hold-check companions |
| S9 | READY | COURIER_ARRIVED | HANDED_OFF | record courier wait = 0 |
| S10 | READY | ETA_UPDATE with new eta > ready_at + fries hold, order contains fries | IN_PROGRESS | fries -> QUEUED; bag stays in cabinet; plan(o) |
| S11 | PLANNED or IN_PROGRESS | CANCELLED (within 3 min) | CANCELLED | QUEUED items dropped; COOKING items finish and are discarded |
| S12 | any state before READY | COURIER_ARRIVED | same state | courier_arrived_at = now; every unstarted item's latest_start = now (top of EDF); packer takes this order next |

### Item states

| Row | From | Event | To | Action |
|---|---|---|---|---|
| I1 | (new) | ORDER_RECEIVED or wave created | QUEUED | latest_start, earliest_start computed |
| I2 | QUEUED | dispatch picks it (earliest_start <= now, units free, share cap ok) | COOKING | started_at = now; if now > latest_start then reanchor(order, now + cook) |
| I3 | COOKING | ITEM_DONE (tap or timer) | HOLDING | done_at = now; hold clock runs |
| I4 | HOLDING | PACK_DONE | PACKED | none |
| I5 | HOLDING | hold check fails: order.F > done_at + hold | QUEUED | discard; remake_count += 1; waste logged |
| I6 | HOLDING or PACKING | ITEM_FAILED | QUEUED | remake_count += 1 |
| I7 | QUEUED | CANCELLED | DROPPED | none |

### Station states

| Row | From | Event | To | Action |
|---|---|---|---|---|
| T1 | UP | STATION_DOWN(until) | DOWN | capacity_units = 0; every QUEUED item for it re-projected; affected orders reanchored |
| T2 | DOWN | STATION_UP | UP | capacity restored; dispatch runs |

## 5. Decision points (when the algorithm runs)

| Trigger | Decision |
|---|---|
| ORDER_RECEIVED | Target, F, per-item windows; wave split for large orders; pass slot |
| COURIER_ASSIGNED / ETA_UPDATE (moved by >= 2 min) | Re-plan the order; hold-check items at the pass |
| ITEM_DONE, STATION_UP, or any change in a station's free units | Dispatch: which queued item goes on this station now |
| TICK (every minute) | Dispatch (a window may have just opened); projection of every open order; busy-mode recommendation; filter-cycle window choice |
| ITEM_STARTED with now > latest_start | Reanchor the order so the other items aim at the real finish |
| ITEM_FAILED at pack | Remake: reanchor from now + cook; refire companions that will not survive |
| COURIER_ARRIVED before READY | Force the order to the top of every queue |

## 6. Pseudocode

```
// ---------- P1 plan: backward schedule one order ----------
function plan(o):
    target = (o.eta == null) ? o.quoted : min(o.eta, o.quoted + LATE_TOL)
    o.F = target - pack_time(o)                    // all cooking should finish by F
    for item i in o.items:
        if i.state == QUEUED:
            i.latest_start   = o.F - i.cook
            if i.station == oven: i.latest_start = round_down_to_cycle(i.latest_start)
            i.earliest_start = i.latest_start - (i.hold - HOLD_BUFFER)
        else if i.state == HOLDING:
            if o.F > i.done_at + i.hold: refire(i)  // hold guard, backward direction (I5)
    // items COOKING are left alone; their finish is fixed

function reanchor(o, newF):
    o.F = max(o.F, newF)
    same window recompute and hold guard as plan(), using o.F directly

// ---------- P2 order received ----------
on ORDER_RECEIVED(o):
    o.quoted = o.received + (o.n_items <= 12 ? 20 : 45)
    o.pass_slot = next_free_slot()                  // printed on every label, fries cups included
    if o.n_items > 12:
        o.waves = split(o)                          // each wave: <= WAVE_UNITS grill units and <= 1 basket
        for k in 1..len(o.waves):                   // last wave finishes at F; earlier waves staggered
            wave_k.F = o.F_final - (len - k) * wave_cook_time; wave_k.packs_to_cabinet = true
        plan each wave as its own order with pack_time 1
    else:
        plan(o)
    o.state = PLANNED

// ---------- P3 courier events ----------
on COURIER_ASSIGNED(o, eta) or ETA_UPDATE(o, eta):
    if o.eta == null or |eta - o.eta| >= REPLAN_DELTA:
        o.eta = eta
        if o.state == READY and o.has_fries and eta > o.ready_at + fries.hold:   // S10
            fries -> QUEUED; o.state = IN_PROGRESS
        plan(o)
    dispatch_all()

on COURIER_ARRIVED(o):
    o.courier_arrived_at = now
    if o.state == READY: o.state = HANDED_OFF; return
    for i in o.items where i.state == QUEUED: i.latest_start = now   // S12
    pack_queue.move_to_front(o)
    dispatch_all()

// ---------- P4 dispatch: which item goes on a station now ----------
function dispatch(s):
    if s.state == DOWN: return
    if s == oven and now is not a cycle boundary: return
    candidates = [i in s.queue where i.earliest_start <= now]        // hold guard, forward direction
    if candidates is empty: return                                   // the station idles on purpose
    sort candidates by (latest_start, order.unstarted_count, order.received)   // EDF, then fewest remaining, then FIFO
    for i in candidates:
        if i.units > s.free_units: continue
        if share_cap_binds(i.order, s, candidates): continue        // no order > SHARE_CAP of units while others wait
        start(i, s)
        if s == fryer: fill_basket(i, candidates)                    // same type, deadline order, only if each rider
                                                                     //   will still be within hold at its own F
function start(i, s):
    i.state = COOKING; i.started_at = now; s.free_units -= i.units
    if now > i.latest_start: reanchor(i.order, now + i.cook)         // I2
    if i.order.state == PLANNED: i.order.state = IN_PROGRESS

function dispatch_all(): for s in stations: dispatch(s)

on ITEM_DONE(i):
    i.state = HOLDING; i.done_at = now; i.station.free_units += i.units
    if all items of i.order are HOLDING: i.order.state = PACKABLE; pack_queue.insert(i.order, key = i.order.F)
    dispatch_all()

// ---------- P5 pack, quality check, remake ----------
on PACK_START(): o = pack_queue.pop_front(); o.state = PACKING
on ITEM_FAILED(o, i):                                                // S8
    i.state = QUEUED; i.remake_count += 1
    o.state = IN_PROGRESS
    reanchor(o, now + i.cook)                                        // companions hold-checked inside reanchor
    dispatch_all()
on PACK_DONE(o):
    verify every item in the bag carries o.pass_slot; else ITEM_FAILED
    o.state = READY; o.ready_at = now; press ready button
    if o.packs_to_cabinet or not o.has_fries: cabinet clock starts

// ---------- P6 station down, filter cycle ----------
on STATION_DOWN(s, until):                                           // T1
    s.state = DOWN; s.down_until = until
    for i in s.queue: reanchor(i.order, max(i.order.F, until + i.cook))

function choose_filter_window():                                     // TICK, after 14:00, until scheduled
    for t from now to 20:48 step 1:
        if no item i in fryer.queue or COOKING has [i.earliest_start, i.latest_start + i.cook] overlapping [t, t+12]
           and projected fryer load in [t, t+12] == 0:
            schedule filter at t; return
    schedule filter at 20:48 and recommend busy mode at 20:30       // fallback

// ---------- P7 tick: projection and admission control ----------
on TICK():
    dispatch_all()
    late = 0
    for o in open orders:
        for i in o.items where i.state == QUEUED:
            est = max(i.earliest_start, next_free_time(i.station, i.units))
            if est > i.latest_start: o.projected_late = true
        if o.projected_late and o.quoted + LATE_TOL < now + 15: late += 1
    if late >= LATE_ALERT: recommend busy toggle (or set it, if the operator has enabled auto)
    if now >= 14:00 and filter not scheduled: choose_filter_window()
    for i in HOLDING items: if now > i.done_at + i.hold: refire(i)   // I5, forward check
```

## 7. Walkthroughs on the packet's incidents

### 7a. The 17:40 cold-fries order (thigh + 2 fries)

Same congestion as the incident is assumed: no pair of adjacent grill positions is free until 17:46.

| Time | Event | Decision |
|---|---|---|
| 17:40 | ORDER_RECEIVED, no ETA | target 18:00, F 17:58. Thigh: latest_start 17:50, earliest 17:42. Fries: latest_start 17:55, earliest 17:52. Nothing starts. The fryer has a free basket and does not use it. |
| 17:42 | TICK | Thigh is startable but needs 2 units; grill has 1 free. Waits. |
| 17:46 | grill frees 2 units | EDF among startable grill items picks the thigh (latest 17:50 is earliest). Started 17:46, on time, no reanchor. Done at 17:54. |
| 17:47 | COURIER_ASSIGNED, ETA 17:57 | target min(17:57, 18:05) = 17:57. F 17:55. Thigh is COOKING, untouched. Fries: latest_start 17:52, earliest 17:49. |
| 17:50 | fryer basket free, TICK | Fries startable (17:49 <= now). Both portions in one basket. Done 17:53. |
| 17:53 | ITEM_DONE fries | HOLDING, hold expires 17:58. |
| 17:54 | ITEM_DONE thigh | All HOLDING; PACKABLE with key F 17:55. Packed 17:54 to 17:56. READY 17:56. |
| 17:57 | COURIER_ARRIVED | HANDED_OFF. Fries 4 minutes old (limit 5), thigh 3 minutes old. |

Incident outcome: fries 14 minutes old at collection. Reference outcome: 4 minutes. If the fryer had no free basket until 17:53, start(fries) at 17:53 > latest 17:52 triggers reanchor to F 17:56; ready 17:58; courier waits 1 minute. The design degrades to a short courier wait, not to cold food.

### 7b. The 18:42 courier-wait order (2 patties + 1 fries)

The seven orders received 18:31 to 18:41 have ETAs of 18:46 to 19:01, so their patties have latest_starts of 18:40 to 18:55 and earliest_starts of 18:32 to 18:47. Under the reference they are on the grill in deadline order, not all at once; ten patties spread over fifteen minutes occupy about three positions on average, so free positions exist.

| Time | Event | Decision |
|---|---|---|
| 18:42 | ORDER_RECEIVED | target 19:02, F 19:00. Patties latest 18:56 / earliest 18:48. Fries latest 18:57 / earliest 18:54. Nothing starts. |
| 18:44 | COURIER_ASSIGNED, ETA 18:51 | target 18:51, F 18:49. Patties latest 18:45 / earliest 18:37: startable now. Fries latest 18:46 / earliest 18:43: startable now. |
| 18:44 | dispatch(grill) | The two patties have latest_start 18:45, earlier than any other startable item (next is 18:47). They take the next 2 free positions. Say 18:45. Done 18:49. |
| 18:44 to 18:46 | dispatch(fryer) | Fries window is open (18:43 to 18:46); one basket as soon as one is free, no later than 18:46. Done by 18:49. |
| 18:49 | last ITEM_DONE | PACKABLE, key 18:49, ahead of orders with later F. Packed 18:49 to 18:51. READY 18:51. |
| 18:51 | COURIER_ARRIVED | HANDED_OFF. Courier wait 0. |

Incident outcome: courier waited 14 minutes. Reference outcome: 0. If the grill were genuinely full until 18:47, the late start reanchors F to 18:51, fries move to 18:48, ready 18:53, courier waits 2 minutes.

### 7c. The 12:10 20-item order (12 patties + 8 tenders) and the eight small orders

Small orders S1 to S8 received 12:08 to 12:16, courier ETAs 12:24 to 12:34, a total of 12 patties and 8 fries. Their patties' start windows open 12:10 to 12:20 and close 12:18 to 12:28; fries windows open 12:16 to 12:26.

Large order B: quoted 12:55; four waves of 3 patties + 2 tenders each, packed as trays into the cabinet (1 minute per tray). Final tray packed by 12:55 means W4.F = 12:54, and staggering by the 4-minute patty cook gives W3.F 12:50, W2.F 12:46, W1.F 12:42.

| Wave | Patties: latest / earliest | Tenders: latest / earliest |
|---|---|---|
| W1 (F 12:42) | 12:38 / 12:30 | 12:36 / 12:30 |
| W2 (F 12:46) | 12:42 / 12:34 | 12:40 / 12:34 |
| W3 (F 12:50) | 12:46 / 12:38 | 12:44 / 12:38 |
| W4 (F 12:54) | 12:50 / 12:42 | 12:48 / 12:42 |

| Time | Decision |
|---|---|
| 12:10 to 12:28 | B's earliest start is 12:30, so it is not a candidate. The grill serves S1 to S8 patties in deadline order as their windows open; 12 patties over 14 minutes stay within the 6 positions. Fryer serves their fries in baskets of up to 3 by deadline. All eight small orders are packed by F and handed off on time. |
| 12:30 | W1: tenders (latest 12:36) go in one basket 12:30 to 12:36; 3 patties 12:30 to 12:34. On the grill the share cap never binds: waves reuse the same 3 units. On the fryer, consecutive waves overlap by 2 minutes, so the cap (counted per parent order, 1 basket) can bind. |
| 12:34 | W2 patties 12:34 to 12:38. W2 tenders take the second basket 12:34 to 12:40 if no small order has startable fries; otherwise the cap holds B to one basket, the small order's fries (earlier latest_start) get the basket, and W2 tenders start when basket A frees at 12:36, still inside their window (latest 12:40). |
| 12:36 | W1 complete, tray packed 12:36 to 12:37, into cabinet (limit 13:02). |
| 12:38 to 12:48 | W3 and W4 the same pattern. W4 tenders done 12:48. |
| 12:49 | Last tray packed. READY 12:49, 6 minutes before quote; if B's courier ETA is known earlier, the wave Fs are pulled forward by plan(). |

Incident outcome: eight small orders 5 to 12 minutes late, B ready 24 minutes early. Reference outcome: all small orders on time, B ready 6 minutes early with every tray within cabinet limit and every item within hold at its own tray-pack time.

### 7d. The filter cycle

At 14:00 the filter job exists with deadline 21:00. choose_filter_window scans forward for a 12-minute gap in the fryer's committed windows. On last Tuesday's load it would have chosen a mid-afternoon window (for example 16:10 to 16:22) and shown "filter now" to the cook at 16:10. At 18:20 the scan would have refused: six queued fries items had windows inside 18:20 to 18:32.

### 7e. The mix-up at packing

pass_slot is assigned at receipt and printed on every label, fries cups included, and PACK_DONE verifies that every item in the bag carries the order's slot. The two "one burger, one fries" orders sit in different slots; the "no onion" burger cannot be bagged with the wrong fries without a slot mismatch.

## 8. Complexity

- plan / reanchor: O(k) for an order with k items.
- dispatch(s): O(q log q) for q queued items at the station; q is under 40 at peak.
- TICK: O(N) over open items for projection; N is a few hundred at most. All of this is sub-millisecond; the binding constraint is human, not compute.

## 9. Known limitations

- The hold guard deliberately idles a station that has queued work when no window is open. Under a sudden burst this forgoes buffer that a forward scheduler would have built; the mitigation is the projection in P7 and the busy toggle, not earlier cooking.
- EDF with hard windows degrades badly under overload: when total demand exceeds capacity, EDF makes many orders a little late rather than a few very late. Whether that is the right shape of failure is a policy choice (it is arguably right for a kitchen ranked on late percentage, and arguably wrong for a kitchen that would rather sacrifice one big order).
- next_free_time in the projection is an estimate from committed windows, not a simulation. It can be optimistic when several windows open at once.
- Wave sizes and the stagger are fixed constants; a smarter split would size waves to the current small-order load.
- ETA error is handled reactively (re-plan when it moves), not by a buffer. A 1-minute ETA buffer knob is a reasonable addition; it trades a minute of average fries age for fewer courier waits.
- Basket riders (a second order's fries in a basket opened for another order) are admitted only if they will still be within hold at their own F, which under-uses the basket when windows do not overlap.
- The backward hold guard in plan() compares F with done_at + hold; strictly it should compare F + pack_time(o), since hold runs until the item is packed. The forward window already includes pack time through HOLD_BUFFER; the backward check should too.

## 10. Alternative design: per-station FIFO with an expediter "fire" command

The system computes each order's F and shows a fire list to one human expediter sorted by F. The expediter taps "fire" on an order when they judge the line is ready; that order's items then enter each station's FIFO queue with fries fired last by the cook's habit. The system still prints pass slots and still runs the hold check at pack.

| Dimension | Reference (backward windows + EDF) | Expediter FIFO |
|---|---|---|
| Synchronization of items | Enforced per item by windows and reanchor | Enforced by the expediter's judgment and cook habit |
| Courier wait | Directly targeted through ETA re-plan | Depends on expediter reading ETAs in time |
| Large order blocking | Structural (waves, share cap) | Expediter must remember to interleave |
| Human load | Cooks follow the screen; no expediter needed | One full-time role at peak |
| Robustness to bad data (late taps, wrong ETA) | Degrades to short courier waits; can thrash if ETAs jump | Human absorbs bad data well |
| Explainability to cooks | "The screen says fries now" needs trust | "Chef said fire" is familiar |
| Failure when overloaded | Many orders a little late | Expediter triages; a few very late |

The reference is preferred because the two worst incidents (cold fries, courier wait) are timing errors that a human at peak makes consistently, and the packet shows the kitchen already has a human doing sequencing badly. The expediter design is the right fallback when the tablet or screens are down, and the reference should expose a "fire now" override so the expediter can still act on what the system cannot see (a cook who is slower today, a courier at the door with the wrong app).

## 11. What an A2 typically produces on this case and why it falls short

An A2 usually keeps FIFO per station, adds a "courier arrived" flag that jumps an order to the front, and adds a rule that fries are fired when the last other item is "almost done". This fixes the 17:40 incident by hand and reproduces the 18:42 incident, because the flag fires only once the courier is already waiting. The large order is handled with a second special case ("cap big orders at 3 patties at a time"), which breaks the burger hold limit because nothing packs the early patties; the A2 does not notice because they never trace the hold clock on the big order. The fryer cleaning is left to the cook. The design cannot say when it runs: it is a loop over stations rather than a set of events. Under panel questioning the A2 can explain each rule locally ("fries are quick so they go last") but cannot say what the rules trade off, cannot name the alternative (backward scheduling from a single target per order), and has no lever for overload because the busy toggle was never asked about. The characteristic tell is three or four special-case branches where one target time per order and one window per item would do.

## 12. Designer notes

- Numbers chosen so that every window can be computed in the head: cook times 3, 4, 6, 8; pack 2 or 4; quotes 20 and 45; hold limits 5, 8, 10, 12, 20. HOLD_BUFFER 2 makes the fries window exactly 3 minutes wide, which is the number the candidate should notice.
- The hot cabinet was added so that the large-order waves have a place to go; without it the wave design breaks the burger hold and the candidate has an unsolvable conflict. It is in the packet, not hidden, but the fact that trays may enter the cabinet in parts is hidden (H9) so the candidate must ask.
- The thigh counting as 2 positions is hidden on purpose; the packet says only "larger than a patty". A candidate who never asks is caught in the 17:40 walkthrough.
- The 12:10 incident's small-order lateness figures (5 to 12 minutes) come from the big order being packed first under pack FIFO (12:27 to 12:31) and the small orders packing sequentially after it. A candidate who spots that pack FIFO is a second cause of the incident is showing M1-level diagnosis.
- I resolved "promised versus ETA" with a 5-minute late tolerance from the apps (H2). This makes the target min(ETA, quoted + 5). The ETA can still be later than that, in which case fries may exceed hold at collection; the reference accepts this and exposes LATE_TOL as the knob. The S10 transition (refire fries when the courier is reassigned after READY) covers the worst case.
- The wave stagger uses the 4-minute patty cook so the same 3 grill units are reused wave after wave; tenders at 6 minutes overlap across waves and use both baskets alternately. The walkthrough shows this works with the small orders' fries still getting a basket by EDF.
- No NP-hard optimization anywhere; EDF with release times (earliest_start) is the model, and the candidate should name it as such and name its known weakness (overload).
