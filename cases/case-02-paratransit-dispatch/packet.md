## Harlow County Mobility Services: Paratransit Dispatch

Harlow County operates a door-to-door shared-ride service for residents who cannot use fixed-route buses. County population: 218,000. The service area is 20 miles east to west and 16 miles north to south. Every address in the booking system is stored as a pair of grid coordinates: miles east and miles north of the southwest corner of the service area. Travel time between two addresses is estimated as the east-west distance plus the north-south distance, at an average speed of 30 miles per hour. This estimate is used for all scheduling; no other routing data is available. The garage is at (10, 8). Boarding or alighting takes 2 minutes for an ambulatory rider and 5 minutes for a rider in a wheelchair, who boards by lift.

The fleet has 16 vehicles: 9 lift-equipped vans with 6 seats and 2 wheelchair positions each; 5 standard vans with 10 seats and no wheelchair position; 2 sedans with 3 seats and no wheelchair position. A wheelchair position cannot be used as a seat. The fleet was purchased in 2023 for $1.9 million. Fuel cost the county $412,000 last year. Vehicles are removed from service during the day about twice a week for mechanical faults.

Service runs 05:30 to 19:30 on weekdays with 16 drivers. Each driver works an 8.5-hour shift that begins and ends at the garage and includes a 30-minute break. Shift starts are staggered: four at 05:30, six at 07:00, four at 09:00, two at 11:00.

Demand averages 420 trips per weekday. About 385 are booked by 17:00 the previous day; the remaining 35 are same-day requests received by telephone between 06:00 and 15:00. A booking records a pickup address, a dropoff address, whether the rider uses a wheelchair, and whether a companion travels with the rider. A companion occupies a seat; 8% of trips include one. Each booked trip receives a 30-minute pickup window. 55% of trips carry an appointment time at the destination. Most riders with an appointment also book a return trip, which has a pickup window and no appointment time. The booking system accepts windows and appointment times as entered. Bookings on file include a trip with a 08:00 to 08:30 window and a 08:45 appointment at a destination 26 minutes away by the standard estimate.

At 18:00 each day the vehicle schedules for the next day are built. Three dispatchers on the day shift handle same-day requests, cancellations, and driver calls. Same-day requests are accepted when a vehicle can be found; 61% were accepted last month. Riders cancel 9% of booked trips; a third of those cancellations arrive after the vehicle has left for the pickup. 6% of booked trips end as no-shows. Drivers wait at the pickup address for a rider who has not appeared. Waits recorded at trips later marked as no-shows ranged from 2 to 22 minutes last month.

A rider may not be on board for longer than twice the direct travel time between that rider's own pickup and dropoff, or 30 minutes, whichever is greater. Twelve ride-time complaints last quarter measured the time from the start of the pickup window to the dropoff; nine of those trips were within the limit when measured from boarding.

A pickup is on time when the vehicle arrives within the window. A dropoff is on time when the vehicle arrives at or before the appointment time. Last month 88% of pickups and 83% of appointment dropoffs were on time. The state funding agreement requires 92% and 95%.

Recorded incidents:

A rider with a 07:30 to 08:00 window boarded lift van 7 at (12, 6) at 07:52 for a 08:30 dialysis appointment at (16, 12). At 07:53, before the van departed, a same-day request for an ambulatory rider from (15, 3) to (5, 10) was assigned to van 7 because it was the closest vehicle with an open seat. The van picked up the second rider at 08:06, dropped that rider at 08:42, and reached the dialysis center at 09:10. The dialysis treatment was rescheduled to the next day.

Lift van 9 was removed from service at 10:40 with a lift fault. Its next pickup, a rider in a wheelchair at (2, 3) with a 10:45 to 11:15 window, was reassigned to standard van 4, the nearest vehicle. Van 4 arrived at 10:58 and could not board the rider. Lift van 2 boarded the rider at 12:10.

At 13:10 two vehicles were dispatched from the garage to pickups at (3, 14), window 13:30 to 14:00, and (3, 13), window 13:35 to 14:05, bound for (7, 9) and (8, 10). Each vehicle carried one rider. At 13:20 a same-day request at (17, 2) was declined; the nearest vehicle with no assigned trip was 22 miles away.

Available integrations: the booking system (bookings, cancellations, same-day requests, and linked return trips), driver tablets (arrival, boarding, dropoff, and no-show entries per stop), and vehicle location reports every 30 seconds.

Task. Design the decision logic for trip assignment and dispatch. Given the booked trips, the same-day requests as they arrive, the state of each vehicle and its route, and the events available from the integrations, specify what the system decides, when it decides it, and why. Present as pseudocode with a walkthrough. Be prepared to explain the reasoning behind each design decision and to address edge cases.
