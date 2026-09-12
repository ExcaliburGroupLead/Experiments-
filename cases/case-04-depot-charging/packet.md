## Meridian Parcel, Harrow Street Depot: Overnight Van Charging

The depot operates 48 electric delivery vans. Each van has an 80 kWh battery. Vans charge at the depot only. A van accepts power at the full rated output of its plug until the battery reaches 80 percent (64 kWh); above 80 percent a van accepts at most 20 kW regardless of plug.

The depot has 96 parking spaces, of which 28 have a charging plug. Twenty plugs are standard plugs rated at 12 kW. Eight are fast plugs rated at 40 kW; they were installed on 2 March. The plugs total 560 kW. The utility supply agreement sets the depot's maximum demand at 300 kW.

Electricity is billed in two parts. Energy costs $0.08 per kWh between 21:00 and 06:00 and $0.24 per kWh between 06:00 and 21:00. A demand charge of $24 per kW is billed on the highest 15-minute average draw recorded on the depot meter during the billing month, at any hour of the day. The February bill was $8,600, of which $4,320 was demand charge on a peak of 180 kW. On 12 March at 18:00, 26 vans were charging, 8 on fast plugs and 18 on standard plugs, all below 80 percent. The meter recorded a 15-minute average of 536 kW. The March bill was $17,200, of which $12,864 was demand charge.

Vans return between 15:30 and 21:00. State of charge on return ranges from 8 to 44 kWh. Drivers park in any free space, plug in if the space has a plug, and leave the depot. Drivers are instructed to prefer a space with a plug. No procedure exists for moving a van after the driver has parked it. A depot attendant is on site from 16:00 to 08:30 and holds keys to all vans. The attendant checks tire pressures on every van each night; tires are replaced every 40,000 km.

Each plug starts delivering power at its full rated output when a van is connected and stops when the van reaches 100 percent or is unplugged. Each plug reports its state (idle, connected, delivering, fault) and, when a van is connected, the van's identifier and state of charge, once per minute. Each plug accepts a power set-point command from 0 kW up to its rated output. Set-point commands are not used today.

Departures take place between 05:00 and 08:30. Each van runs one route per day. The routing system publishes the next day's routes each evening; a route specifies the van, the departure time and an energy estimate. Energy estimates range from 20 to 62 kWh. Routes change after publication in about 4 percent of cases; changes occur at any time up to departure. A van does not depart with a state of charge below its route's energy estimate plus a reserve of 12 kWh. Drivers unplug their own van at departure.

Recorded incident, 14 April: 46 vans returned. Vans 17, 23 and 31 returned after 20:15, when all 28 plugs were occupied, and were parked in spaces without plugs. At 05:00 the next morning, 9 vans on plugs had been at 100 percent for more than four hours. Vans 17, 23 and 31 departed at 05:15, 05:30 and 05:45 with 31, 36 and 30 kWh against route estimates of 52, 48 and 44 kWh. Van 17 was towed at 13:40 with an empty battery. Its route was completed the following day.

Recorded incident, 3 May: van 08 reached 100 percent at 22:40 on fast plug F3 and remained connected until 04:45. Van 41 returned at 20:30 with 12 kWh, was parked in a space without a plug, and held a 46 kWh route departing at 06:00. Van 41 did not depart; its route was covered by an outsourced carrier.

Since 6 May, a pilot allows the attendant to enter a target state of charge per van at 20:00; the plug stops delivering when the target is reached. Recorded incident, 19 May: van 26 was assigned a 30 kWh route departing 06:30 and was given a target of 42 kWh, which it reached at 01:10 on a standard plug. At 05:30 the routing system changed van 26's route to a 58 kWh route with the same departure time. Van 26 departed at 06:30 with 42 kWh and was recalled to the depot after completing 24 of 61 stops.

The fleet was purchased at $54,000 per van. The depot site covers 3.2 acres. The depot employs 61 drivers. Average energy delivered to the fleet per night: 1,700 kWh.

Task. Design the decision logic for overnight charging. Given the vans present at the depot, the state of each plug, the routes for the next day, the tariff and the demand charge, specify what the system decides, when it decides it, and why: which plug delivers how much power in each interval, what the attendant is asked to do, and what happens when a route changes. Present as pseudocode with a walkthrough. Be prepared to explain the reasoning behind each design decision and to address edge cases.
