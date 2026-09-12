# Reference solution: Harrow Street Depot overnight charging

## 1. Requirements extracted from the packet

Each requirement is followed by the packet sentence it comes from.

1. Every van must reach its route's energy estimate plus 12 kWh before its departure time. ("A van does not depart with a state of charge below its route's energy estimate plus a reserve of 12 kWh.")
2. Total draw on the meter must stay at or below 300 kW at all times. ("The utility supply agreement sets the depot's maximum demand at 300 kW.")
3. The highest 15-minute average draw in the month should be as low as the departures allow, because it is billed at $24 per kW. ("A demand charge of $24 per kW is billed on the highest 15-minute average draw...")
4. Energy should be delivered between 21:00 and 06:00 where possible; energy outside that window costs three times as much. ("Energy costs $0.08 per kWh between 21:00 and 06:00 and $0.24 per kWh between 06:00 and 21:00.")
5. The charging rate a van accepts depends on its state of charge: full plug rate below 64 kWh, at most 20 kW above. ("above 80 percent a van accepts at most 20 kW regardless of plug.")
6. Only 28 of 48 vans can be on a plug at once, and drivers choose the plug, so the system must decide which van is on which plug over the night and ask someone to make it so. ("28 have a charging plug"; "Drivers park in any free space"; "No procedure exists for moving a van after the driver has parked it.")
7. The system controls power only through the plug set-point, from 0 to rated output. ("Each plug accepts a power set-point command from 0 kW up to its rated output.")
8. The system's inputs are the per-minute plug reports (state, van id, state of charge) and the routing system's publications. ("Each plug reports its state...", "The routing system publishes the next day's routes each evening")
9. A van's target can change at any time up to departure, and a van that has already stopped must be restarted if the target rises. (19 May incident; "changes occur at any time up to departure.")
10. A van must not hold a plug once it no longer needs one while another van has no plug. (3 May incident; 14 April incident, "9 vans on plugs had been at 100 percent for more than four hours.")
11. Charging every plugged van at full rate on arrival must not happen. (12 March incident: 536 kW at 18:00.)
12. Departures are spread from 05:00 to 08:30 and returns from 15:30 to 21:00, so the design must handle vans arriving while others are already charging and vans leaving while others are still charging. ("Vans return between 15:30 and 21:00"; "Departures take place between 05:00 and 08:30.")
13. The average nightly energy is 1,700 kWh, which fixes the scale: at a 230 kW net budget the cheap window delivers 2,070 kWh, so a normal night fits in the cheap window with 20 percent to spare. ("Average energy delivered to the fleet per night: 1,700 kWh.")

Noise, deliberately ignored: van purchase price, site acreage, driver headcount, tire schedule, the number of unplugged spaces beyond "enough".

## 2. Assumptions (from the clarifying questions; see hidden-info.md)

- A1. 300 kW is contractual; the hardware does not enforce it (H1). The allocator is the only enforcement.
- A2. The attendant can move a van in about 5 minutes, at most 8 moves per hour; the design budgets 15 minutes from request to the new van drawing power (H2).
- A3. Routes are published at 20:00. Before that, the previous day's route is the provisional target; a van with no previous route gets a provisional target of 64 kWh (H3).
- A4. The departure rule is policy. The dispatcher wants a shortfall report by 04:00 and prefers the shortfall concentrated on few vans (H4).
- A5. Cost order: missed route ($1,200) > demand cap increase ($24 per kW, once per month) > expensive energy ($0.16 per kWh) (H5).
- A6. A departure can slip up to 30 minutes (H6).
- A7. Vans 01 to 14 do not resume after a 0 kW set-point without re-plugging (H7). They are flagged no_pause.
- A8. Base load 10 kW on the meter (H8).
- A9. A plug fault removes the plug from the pool; its van counts as unplugged (H9).

## 3. Data structures

```
Van:   id, soc_kWh, target_kWh, deadline (departure time), route (energy, departure) or null,
       plug (plug id or null), no_pause (bool), state, victim (bool, target frozen)
Plug:  id, kW (12 or 40), state (IDLE, OCCUPIED, FAULT), van (or null),
       setpoint_kW, queue (ordered list of van ids waiting for this plug)
Site:  SITE_CAP = 300, BASE_LOAD = 10, D (demand target, starts at 240), month_peak
Tariff: cheap(t) = true if 21:00 <= t < 06:00
Requests: list of open attendant requests, one per plug at most: (plug, van_off, van_on, priority)
Constants: RESERVE = 12, KNEE = 64, BATTERY = 80, SLOT = 15 min, MOVE = 15 min, SAFETY = 60 min
```

The queue per plug is the central structure. It turns "who gets a plug" into the same question as "who gets power": each plug has a chain of vans (the one on it now, then the ones waiting for it), and the chain has one urgency number.

## 4. State model

Van states and the events that move them. "Present" means at the depot.

| From | Event | To | Notes |
|---|---|---|---|
| ON_ROUTE | telematics: returned, soc reported | UNPLUGGED | not yet on a plug; target from previous route or 64 |
| UNPLUGGED | plug reports connected (driver or attendant) | PLUGGED_IDLE | setpoint 0 until allocator grants power |
| PLUGGED_IDLE | allocator sets setpoint > 0 | CHARGING | reason codes on PLUGGED_IDLE: waiting_for_cheap, paused_by_cap, awaiting_start |
| CHARGING | allocator sets setpoint 0, need > 0 | PLUGGED_IDLE (paused_by_cap) | not allowed for no_pause vans |
| CHARGING | soc >= target | TARGET_REACHED | setpoint 0; van is now a donor of its plug |
| TARGET_REACHED | route change raises target | PLUGGED_IDLE | the 19 May transition that the pilot lacked |
| any plugged state | plug reports disconnected, more than 30 min before deadline | UNPLUGGED | attendant moved it; if need > 0 it re-enters the seeker set |
| any plugged state | plug reports disconnected, within 30 min of deadline | DEPARTED | driver unplugged; then ON_ROUTE at departure |
| any plugged state | plug reports FAULT | UNPLUGGED (flag plug) | van is treated as having no plug; plug leaves the pool |
| UNPLUGGED | deadline passes with need > 0 | DEPARTED_SHORT | logged; the dispatcher already saw it at 04:00 |

Plug states: IDLE (no van), OCCUPIED (van connected; delivering is setpoint > 0), FAULT. "Connected" and "delivering" from the plug report collapse into OCCUPIED plus the set-point the system itself chose, so the plug does not need a fourth state.

Design choice: "waiting" and "paused" are one state, PLUGGED_IDLE, with a reason code. The allocator does not care why a van is idle; it recomputes from need and slack every time. Keeping them as separate states would invite separate code paths that drift apart.

## 5. Decision points: when the algorithm runs

The scheduler runs `replan(now)` on every one of these events. It is idempotent: running it twice with the same inputs produces the same set-points and the same requests.

1. Tick: every 15 minutes on the clock quarter-hour (aligned with the demand meter windows).
2. Plug connected or disconnected (a driver plugging in, the attendant moving a van, a driver departing).
3. Route published (20:00) or changed (any time): targets and deadlines change.
4. Van returned (telematics): a new seeker exists even before it is plugged in.
5. Plug fault or fault cleared.
6. Attendant confirms a request done (closes the request; the connect event usually arrives first).
7. 04:00: the shortfall report to the dispatcher is emitted from the same projection.

Everything the system decides is a set of plug set-points, a set of attendant requests, and a set of alerts. It never moves a van itself.

## 6. Pseudocode

```
 1  function minutes_to_finish(soc, target, kW):
 2      below = max(0, min(target, KNEE) - soc)
 3      above = max(0, target - max(soc, KNEE))
 4      return below * 60 / kW + above * 60 / min(kW, 20)
 5
 6  function target_of(v):
 7      if v.victim: return v.target                    # frozen by triage, see line 70
 8      if v.route is null: return provisional(v)       # yesterday's route + RESERVE, else 64
 9      return min(BATTERY, v.route.energy + RESERVE)
10
11  function need(v): return max(0, target_of(v) - v.soc)
12
13  function chain(p): return [p.van] + p.queue           # p.van may be null if plug IDLE
14
15  function urgency(p, now):                             # least slack along the plug's chain, minutes
16      t = 0; s = +infinity
17      for v in chain(p):
18          if v != p.van: t = t + MOVE                   # a waiting van costs one move first
19          t = t + minutes_to_finish(v.soc, target_of(v), p.kW)
20          s = min(s, minutes_until(v.deadline, now) - t)
21      return s
22
23  function replan(now):
24      refresh_targets()                                 # applies any route change since last run
25      assign_seekers(now)
26      allocate_power(now)
27      issue_requests(now)
28      if at_risk_vans() not empty: triage_and_alert(now)
29      if now == 04:00: emit_shortfall_report()
30
31  function assign_seekers(now):                         # which unplugged van waits for which plug
32      clear all plug queues
33      seekers = present vans with plug == null and need(v) > 0, sorted by deadline asc, need desc
34      for s in seekers:
35          best = argmin over usable plugs p of finish_time(s, p, now)
36              # finish_time = time p's current chain completes + MOVE + minutes_to_finish(s at p.kW)
37          append s to best.queue
38      # Fast plugs win almost every seeker: 46 kWh is 69 min on a fast plug and 230 min on a standard one.
39
40  function allocate_power(now):
41      budget = min(SITE_CAP, D) - BASE_LOAD
42      cands = plugs with van != null, state == OCCUPIED, need(van) > 0
43      sort cands by (van.no_pause and van.state == CHARGING) first,   # never pause a no_pause van
44                    then urgency(p, now) asc, then van.deadline asc, then need(van) desc
45      for p in cands:
46          r = p.kW if p.van.soc < KNEE else min(p.kW, 20)
47          if not cheap(now) and urgency(p, now) - minutes_until_cheap(now) >= SAFETY:
48              set(p, 0); continue                       # can wait for cheap energy and still make it
49          if p.van.no_pause and p.van.state != CHARGING and r > budget:
50              set(p, 0); continue                       # do not start what we cannot commit to
51          if r <= budget:
52              set(p, r); budget = budget - r
53          else if urgency(p, now) <= 0 and D < SITE_CAP:  # deadline-critical: spend demand charge
54              raise = min(r - budget, SITE_CAP - D); D = D + raise; log("D raised", p, raise)
55              set(p, min(r, budget + raise)); budget = 0
56          else:
57              set(p, min(r, budget)); budget = budget - min(r, budget)   # partial or zero
58      for every other occupied plug: set(p, 0)
59      month_peak = max(month_peak, sum of setpoints + BASE_LOAD)
60      D = max(D, month_peak)                            # the peak already paid for is free for the rest of the month
61
62  function issue_requests(now):
63      for p in plugs:
64          if p.state == FAULT and no open request for p: request(p, "reset", priority = high)
65          if p.queue is empty or open request exists for p: continue
66          if p.van == null or need(p.van) == 0:
67              request(p, off = p.van, on = p.queue[0], priority = normal)
68          else if urgency(p, now) <= 0 and p.queue[0] is the van with negative slack
69                  and slack_if_moved_to_queue(p.van) >= 0:
70              request(p, off = p.van, on = p.queue[0], priority = high)   # preempt: the holder can afford it
71      cap open normal requests at 2 per slot (attendant throughput); high priority is not capped
72
73  function at_risk_vans(): return present vans with need > 0 whose chain slack < 0
74
75  function triage_and_alert(now):
76      # first try money before stops: allocate_power already raised D up to SITE_CAP for critical chains
77      while at_risk_vans() not empty:
78          victim = at-risk van with the largest need     # concentrate the shortfall (A4)
79          victim.victim = true; victim.target = projected_soc_at_deadline(victim)
80          alert(dispatcher, victim, projected soc, options: slip up to 30 min, fast-plug move if any, route swap)
81          recompute chains and slacks
82
83  on TICK(now):                       replan(now)
84  on PLUG_CONNECTED(p, v, soc):       v.plug = p; v.soc = soc; v.state = PLUGGED_IDLE; p.state = OCCUPIED; p.van = v; replan(now)
85  on PLUG_DISCONNECTED(p, v):         p.van = null; p.state = IDLE; v.plug = null
86                                      v.state = DEPARTED if minutes_until(v.deadline, now) <= 30 else UNPLUGGED
87                                      replan(now)
88  on ROUTE_PUBLISHED_OR_CHANGED(v, energy, departure):
89                                      v.route = (energy, departure); v.deadline = departure; v.victim = false
90                                      if v.state == TARGET_REACHED and need(v) > 0: v.state = PLUGGED_IDLE
91                                      replan(now)                                # 19 May: this is the missing transition
92  on VAN_RETURNED(v, soc):            v.soc = soc; v.state = UNPLUGGED; replan(now)
93  on PLUG_FAULT(p):                   p.state = FAULT; if p.van: p.van.plug = null (van stays physically connected); replan(now)
94  on SOC_REPORT(p, v, soc):           v.soc = soc; if soc >= target_of(v): v.state = TARGET_REACHED; set(p, 0); replan(now)
```

Three rules carry the design:

- Line 15 to 21, urgency of a chain: the plug is the scarce thing, so the van holding a plug is scheduled by the tightest van in the line behind it, not by its own deadline. This is what stops a van with a late departure from sitting on a fast plug while a van with an early departure waits in the dark.
- Line 47, the deferral rule: in an expensive slot, a plug charges only if waiting for the cheap window would eat its slack below one hour. On 12 March at 18:00 every chain fails that test, so the draw is 10 kW. In the morning, minutes_until_cheap is over 900, so nothing defers and any van that still needs energy gets it.
- Lines 53 to 60, the demand target: D is a soft cap that the allocator raises only when a chain would otherwise miss its deadline, and it ratchets up to the month's realized peak, because the demand charge is paid on the peak and the rest of the month gets that peak for free.

## 7. Walkthrough on the packet's incidents

Rates for hand arithmetic: 12 kW is 1 kWh per 5 minutes; 40 kW is 1 kWh per 1.5 minutes; 20 kW (above the knee) is 1 kWh per 3 minutes. Budget in the cheap window: min(300, 240) minus 10 base load = 230 kW.

### 7.1 The 12 March demand incident

18:00. 26 vans plugged, 8 on fast plugs and 18 on standard. Naive design: 8 x 40 + 18 x 12 = 536 kW. Reference design, two representative vans:

- Van A on F1: soc 20, route 40 kWh, target 52, need 32, all below the knee. Minutes to finish on 40 kW: 32 x 1.5 = 48. Departure 05:00 is 660 minutes away. Slack 660 - 48 = 612. Minutes until cheap: 180. Line 47: 612 - 180 = 432 >= 60, defer. Set-point 0.
- Van B on S7, the tightest van on site: soc 10, route 62 kWh, target 74, need 64. Below knee 54 kWh at 5 min each = 270; above knee 10 kWh, still 12 kW because min(12, 20) = 12, so 50 minutes. Total 320. Departure 05:00, 660 minutes away. Slack 340. Line 47: 340 - 180 = 160 >= 60, defer. Set-point 0.

Every chain defers. Meter reads 10 kW at 18:00 instead of 536.

21:00. First cheap slot. 28 plugs occupied, 18 seekers queued (two or three behind each fast plug, per line 38). Budget 230. Urgencies at 21:00: van B is now 480 - 320 = 160. A typical standard-plug van (need 36, departure 06:00): 540 - 180 = 360. Fast plug F1 chain: A (48 min), then seeker s1 (soc 12, target 58, departure 05:00: move 15 + 69 = 84, cumulative 132, slack 480 - 132 = 348), then s2 (soc 20, target 60, departure 06:30: move 15 + 60 = 75, cumulative 207, slack 570 - 207 = 363). Chain urgency 348.

Suppose the sort at line 44 yields nine standard plugs first (urgency 160 up to 340), then F1 at 348, F4 at 351, F2 at 355, then the remaining standard plugs from 360 up. Allocation: 9 x 12 = 108; three fast plugs, 120, running total 228; the next standard plug gets the last 2 kW (line 57, partial); everything else 0. Meter: 230 + 10 = 240 kW.

21:15. The twelve plugs that ran keep their slack (charging at the assumed rate holds slack constant); the sixteen that waited each lost 15 minutes of slack and moved up the sort. The allocation rotates. Because 230 kW x 9 hours = 2,070 kWh and the night needs 1,700 kWh, every chain finishes inside the cheap window and D is never raised. Month peak 240 kW, demand charge $5,760 instead of $12,864. The remaining $1,440 above February's $4,320 is the price of serving 48 vans with a bigger fleet load in the same window, and is the knob the operator can turn (D = 200 fits a 1,700 kWh night at 1,710 kWh available with no margin; 240 leaves 20 percent).

### 7.2 The 14 April under-charged departures

Van 17 returns 20:20 with 31 kWh; provisional route 52 kWh, target 64, need 33. All 28 plugs are occupied and, because of the deferral rule, nobody has charged yet, so there is no idle plug and no donor. Line 31 to 37 queues van 17 on the fast plug whose chain finishes it soonest: F5, holder van 33 (soc 24, target 56, 32 kWh, 48 minutes), no queue. Van 17's cumulative time: 48 + 15 + 33 x 1.5 = 48 + 15 + 50 = 113 minutes. Departure 05:15, 495 minutes after 21:00. Slack 382.

F5 is not urgent at 21:00, so it may wait for budget. Suppose it first draws power at 22:30. Van 33 reaches 56 kWh at 23:18 and reports TARGET_REACHED (line 94). Line 66: F5's holder has need 0 and a non-empty queue, so a request is issued at 23:18: "unplug van 33 from F5, park it in an unplugged space, plug van 17 at F5." The attendant finishes by 23:30. Van 17 draws 40 kW from 23:30, reaches 64 kWh at about 00:20, and F5 passes to the next seeker. Van 17 departs 05:15 with 64 kWh against a need of 52 + 12. Vans 23 (need 24, 36 minutes on a fast plug) and 31 (need 26, 39 minutes) follow the same path on other fast plugs and are done before 02:00.

The nine vans at 100 percent for four hours do not occur: no van is charged past its target, and a van at target with a queue behind it becomes a move request within the same minute.

### 7.3 The 3 May fast-plug hog

Van 41 returns 20:30 with 12 kWh, route 46, target 58, need 46: 69 minutes on a fast plug. It is queued on F3 behind van 08 (soc 24, target 56, need 32, 48 minutes). F3's chain urgency at 21:00: van 41's cumulative 48 + 15 + 69 = 132, departure 06:00 is 540 away, slack 408. Even if F3 waits until 01:00 for budget, van 08 is done by 01:48, the request goes out, van 41 is on F3 by 02:03 and at 58 kWh by 03:12. Van 41 departs 06:00. Van 08 is never charged past 56 kWh, never mind to 100 percent, and never holds F3 past its need.

### 7.4 The 19 May route change

05:30, ROUTE_CHANGED for van 26: route 30 to 58 kWh, departure unchanged 06:30. Line 89 to 91: target 42 to 70, need 28, state TARGET_REACHED to PLUGGED_IDLE, replan.

On its own plug S9 (12 kW): 28 x 5 = 140 minutes, finish 07:50, deadline 06:30, slack -80. At risk.

Line 68 to 70: is there a fast plug whose holder can afford to be moved? At 05:30 several fast-plug holders are at target. Van 26 is queued on F2. Projection on F2: move 15 minutes, start 05:45; 22 kWh to the knee at 1.5 each = 33 minutes, 64 kWh at 06:18; then 20 kW, 6 kWh at 3 each = 18 minutes, 70 kWh at 06:36. At 06:30 it would hold 68 kWh. Slack -6 minutes on F2 versus -80 on S9.

Line 75 to 80: van 26 is the only at-risk van; the alert to the dispatcher at 05:31 reads: "Van 26 route changed to 58 kWh. Moving to F2 now: 68 kWh at 06:30, 70 kWh at 06:36. Staying on S9: 54 kWh at 06:30. Options: depart 06:36 with full reserve (slip 6 minutes, within the 30-minute allowance), depart 06:30 with 10 kWh reserve, or swap routes with a van holding 70 or more." A high-priority move request goes to the attendant at the same second. In the packet, the van left with 42 kWh and turned back after 24 of 61 stops; here it leaves at 06:36 with 70.

### 7.5 An infeasible night (not in the packet, but the panel will ask)

Suppose returns are late and 2,300 kWh is needed by 06:00 with 2,070 available in the cheap window. The allocator does not raise D at 21:00, because no chain is at slack zero yet. Chains wait, lose slack, and rotate. From 06:00, minutes_until_cheap is 900, so line 47 no longer defers, and vans with late departures charge at $0.24 per kWh under the same 230 kW budget. Only if a chain reaches slack zero while the budget is exhausted does line 53 raise D, and only by what that chain needs. If D reaches 300 and a chain is still short, line 78 freezes the largest-need van as the victim and the dispatcher hears about it at once, and again in the 04:00 report. The order of spending is: cheap energy, expensive energy, demand charge, a missed route. That order comes from assumption A5, not from taste.

## 8. Complexity

`replan` sorts at most 48 vans and 28 plugs and walks each plug's chain once: O(V log V + V x P) for the seeker assignment, in practice a few thousand operations. It runs on roughly 96 ticks plus 150 to 250 events per night. Any hardware can run it in under a millisecond; the constraint on responsiveness is the attendant, not the CPU.

## 9. Known limitations

- Least-slack-first under a budget is greedy. It can rotate power among many chains and finish all of them late in the window rather than finishing some early, which leaves less room for surprises after 03:00. A fix is a secondary rule: once every chain has slack above a threshold, prefer completing the chain closest to done (frees plugs and reduces attendant moves).
- The provisional target before 20:00 is a guess. On the 15 percent of vans whose route changes at 20:00, the deferral rule protects against wasted evening energy, but a van that got a low provisional target and a much higher real one at 20:00 has lost nothing only because nothing charges before 21:00 anyway.
- MOVE = 15 minutes and 8 moves per hour are averages. A burst of eight vans reaching target in the same slot queues requests; the cap of two normal requests per slot (line 71) is crude and the operator should see the request backlog.
- D = 240 is a configured number. A better version computes D at 21:00 from the night's total need divided by the cheap hours remaining, plus margin, and lets the ratchet take over from there.
- The 12 kWh reserve is fixed; H11 says winter estimates run 15 percent low. This is a parameter, not a logic change.
- Nothing in the design considers battery wear from repeated fast charging; targets never exceed route plus reserve, which helps, but plug choice ignores it.

## 10. Alternative design and trade-offs

Static departure-order with per-plug caps. Sort vans by departure time. Derate every plug to a fixed set-point so the plugs can never exceed the contract: standard plugs 7 kW, fast plugs 20 kW, 20 x 7 + 8 x 20 = 300 kW. Charge from plug-in to target. When a van reaches target, the attendant moves the earliest-departing unplugged van onto that plug.

| Dimension | Reference (chain urgency, deferral, soft demand cap) | Static departure order, fixed per-plug caps |
|---|---|---|
| Demand charge | Peaks at D (240) on a normal night, 300 only when a departure is at stake: $5,760 typical | Peaks at 300 kW every day the plugs are full: $7,200, plus base load breaches the contract at 310 |
| Tariff | Nothing charges before 21:00 unless it must | Charges from 16:00 at $0.24: roughly a third of the night's energy at three times the price |
| Deadline safety | Explicit: slack per chain, D raised when a chain is critical | None: a 64 kWh need on a 7 kW standard plug is 9.1 hours; plugged after 20:00 it misses 05:00 |
| Unplugged vans | Queued per plug by finish time; fast plugs cycle seekers | Served in departure order regardless of need; a 20 kWh van can take a fast plug ahead of a 60 kWh van |
| Route change | Event re-runs everything; TARGET_REACHED to PLUGGED_IDLE | Target is re-entered manually; nothing reorders |
| Simplicity | One sort key, one deferral test, one queue per plug; about 90 lines | About 30 lines; explainable to the attendant on a card |
| What the operator tunes | D, SAFETY, RESERVE, MOVE | The two per-plug caps |

A second alternative, largest-deficit-first with the same cap, handles the 14 April vans well but starves an early-departing van with a small need when the cap binds late in the window, and it has no answer for plug assignment.

## 11. What an A2 typically produces on this case and why it falls short

- Divides the cap equally among plugged vans ("fair share"). Fair share ignores deadlines: van B (64 kWh needed by 05:00 on a 12 kW plug) gets the same 8 kW as a van needing 20 kWh by 08:00, and misses. The candidate cannot say what fairness buys.
- Hard-codes "no charging before 21:00" instead of the deferral test. It reproduces the 12 March fix but breaks the first time a van returns at 20:45 needing 70 kWh by 05:00 on a standard plug (350 minutes needed, 480 available, fine, but the same van at 22:00 is not), and it is wrong in the morning window where waiting for cheap energy means waiting until the next night.
- Treats plugs as if there were one per van. Nothing in the design moves van 41 onto a plug; the 14 April and 3 May incidents recur.
- Handles the 19 May change with a special branch ("if route changed after target reached then restart") instead of recomputing need from target on every event. The special branch is missed for the other paths that change need (fault, provisional-to-real route at 20:00).
- Models state as flags (charging, done, paused, waiting) that can be true together, then adds guards. Under grilling, cannot say what a van that is done, paused and waiting means.
- Has no projection and no report. The dispatcher finds out about the shortfall at 05:15 when the van leaves.

Each of these is a decision made without a stated reason. The panel will ask "why equal shares?" and "why 21:00?" and the A2 answer is "it seemed fair" and "that's when it's cheap."

## Designer notes

- The attendant is deliberately in the packet with keys and hours but without a move procedure, so the packet is honest and the candidate still has to ask whether moves are possible. The plug queue design depends on the answer; if a candidate never asks, the panel's fallback question (H2) is fair because the packet hands them the attendant.
- I chose contractual rather than physical for the 300 kW because a breaker would make the 536 kW reading impossible and would let the candidate off the hook on enforcement. The contradiction between "300 kW maximum" and "536 kW recorded" is the intended hook for the question.
- The fast plugs were placed on 2 March so that the February bill (standard plugs only) is a believable baseline and so that the March spike has a cause a systems-thinking candidate can name: a fix (more plugs for the unplugged vans) that produced a worse problem (demand charge) because the control was missing.
- Standard plug rating of 12 kW rather than the more common 11 kW keeps every rate at whole kWh per 5, 3 or 1.5 minutes.
- Rates and times are in minutes for projections and 15-minute slots for allocation. Slot-only arithmetic makes the 19 May case look infeasible by 20 minutes because of rounding; the minute version shows it is a 6-minute slip, which is the more interesting outcome.
- I did not include a gate display that directs arriving drivers to a specific space. It would be a good M2 suggestion ("reduce moves by steering arrivals") and the panel can prompt for it, but building it in would remove the attendant queue from the design.
