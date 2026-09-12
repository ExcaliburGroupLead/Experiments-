## Halvorsen Tower: Elevator Dispatch

Halvorsen Tower has 18 floors. Floor 1 is the lobby, floor 2 the cafeteria, floors 3 through 17 tenant floors, and floor 18 the executive suite of the anchor tenant. Completed in 1987, the building houses 11 tenants with 1,900 badge holders and is entered through four turnstiles that timestamp each entry.

Five cars serve one bank. Cars 1, 2 and 3 serve all floors. Car 4 serves floors 1, 2 and 12 through 18 and passes floors 3 through 11 without stopping. Car 5 serves floors 1 through 11 and is used for deliveries. Cars 1 through 4 are rated at 1,100 kg with a placard capacity of 15 persons; car 5 at 1,600 kg and 21 persons. Each car has a load sensor, which the current controller uses only to hold the doors open above 110% of rated load.

Floors 2 through 17 have up and down buttons, floor 1 up only, floor 18 down only. Each car has one button per floor it serves. A hall call stays registered until a car opens its doors at that floor traveling in the requested direction; a car call, until the car opens at that floor.

A car passes one floor every 2 seconds when it does not stop. A stop adds 12 seconds: 2 to level, 2 to open, 5 of minimum hold, 3 to close. Each light-curtain interruption extends the hold by 3 seconds, up to 30 in total. Cars with no calls remain where they last stopped. During the morning interval below, the current controller returns each car nonstop to the lobby once its last car call is served.

Between 07:45 and 09:15, 1,450 people enter through the turnstiles; the busiest five minutes, 08:25 to 08:30, record 190 entries. Between 11:45 and 13:15 hall calls are registered on every floor in both directions; floor 2 and the lobby generate 40% of them. Between 16:45 and 18:00, 78% of hall calls are down calls. The service standard is a hall call answered within 45 seconds, or 90 seconds during these three intervals. Last month 6.2% of hall calls exceeded the standard; 71% of those were on floors 3 through 11 between 08:00 and 09:00.

Recorded incidents from 14 April:

At 08:20 a technician turned the machine-room key switch for car 3 to maintenance. Car 3 was at floor 9 traveling up with two passengers for floor 14 and the up calls at 5, 7 and 11 assigned to it. It stopped at floor 10, opened its doors and remained there. The three hall calls stayed registered until pressed again; the floor 5 call was answered 4 minutes 20 seconds after first registered.

At 08:35 the down call at floor 9 stayed registered for 3 minutes 10 seconds. During that interval cars 1, 2 and 5 each passed floor 9 traveling down toward the lobby with no passengers aboard.

At 08:41 car 2 left the lobby at 84% load with car calls for 6, 9, 11 and 14. It stopped at floor 4 for the up call, held its doors 14 seconds while the light curtain was interrupted, and departed at the same load. The stop cleared the hall call. Camera review counted 12 passengers aboard. The next car to open at floor 4 arrived 2 minutes 50 seconds later.

At 08:50 the key switch at floor 18 was turned. Car 4 was dispatched from the lobby with 11 passengers aboard, stopped at 12, 14, 15 and 16, and reached floor 18 after 2 minutes 10 seconds. The anchor tenant's lease states that an executive call from the floor 18 key switch or the lobby security desk is served with priority.

At 10:20 the down call at floor 8 went to car 1, at floor 11 traveling down with car calls at 10 and 9, while car 2 was idle at the lobby. Car 1 opened at floor 8 after 42 seconds.

At 12:10 cars 1, 2 and 3 all opened at floor 2 within 20 seconds for one down call. Cars 4 and 5 were idle at the lobby.

At 17:05 car 1 was traveling down from floor 14 with six passengers aboard for the lobby. At floor 10 it reversed to answer the down call at floor 12, then continued down, reaching the lobby 48 seconds later than the direct trip.

The fire plan requires every car to return to the lobby without stopping, open its doors and remain until the alarm panel is reset. During a drill on 3 March, car 5 was in independent service at floor 7 with a delivery crew aboard and did not return. Car 1, traveling up at floor 4 with passengers and a car call at 9, continued to floor 9, opened its doors, then returned to the lobby.

The operating instructions describe four modes: fire recall, maintenance, independent service and executive call. They do not state which applies when more than one is active. The controller can clear hall lamps, command each car's next stop and direction, and command the doors within the limits above. Inputs: call panels, load sensors, door and light-curtain state, car position and direction, the fire alarm panel, all key switches, the turnstile entry count, and the clock. Budget for controller replacement: $340,000. The maintenance contract costs $212,000 per year.

Task. Design the dispatching and car-control logic. Given the registered hall and car calls, the state of each car, and the events available from the inputs, specify what the controller decides, when it decides it, and why. Present as pseudocode with a walkthrough. Be prepared to explain the reasoning behind each design decision and to address edge cases.
