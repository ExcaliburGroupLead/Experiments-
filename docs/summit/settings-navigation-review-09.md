# Settings and navigation review 09

## Owner decisions

- Keep the existing Today, Calendar, Goals, Insights and Journal tabs and their functions.
- Put Today in the center of the bottom navigation. Goals and Journal occupy the adjacent slots; Calendar and Insights occupy the outermost slots.
- Today's navigation treatment should be visually prominent without obscuring or weakening the other destinations.
- The settings groups were generally approved.
- Allow historical logging and corrections freely. Summit should support a person recording a task they performed on an earlier date (for example, they forgot to log yesterday and do it the following lunch). Do not police honesty or invalidate a challenge solely because its entry was logged late.

## Proposed treatment for visual review

Left to right: **Calendar · Goals · Today · Journal · Insights**. Exact left/right ordering and visual emphasis remain design details for review. Do not change tab routes, data, or existing behavior as part of this review note.

The daily cutoff defines the default tracking-day context. With midnight, 1 AM defaults to the new calendar date; with 3 AM, 1 AM defaults to the preceding tracking day. Proposed user-facing label: **When does your day end?** This wording was presented for clarity; it is not yet an explicit owner-approved rename.

The user-selected actual completion date governs attribution. Cutoff is never a historical-entry lock or, by itself, a reason to fail a challenge. For example, an entry created at lunchtime tomorrow may be explicitly credited to yesterday if that is when the action occurred. Recompute the affected day, progress and streak from the corrected completion date rather than the entry timestamp; permit no future completion credit. Existing challenge rules remain intact and history must be preserved. This is approved direction for implementation review, not a claim that every current app path already behaves this way.

## Acceptance checks before implementation approval

- All five tabs remain accessible with their existing destinations and selected state.
- Today occupies the middle slot and the five labels remain legible on narrow devices with safe-area and screen-reader support.
- Daily cutoff help explains default day context without changing the actual cutoff default or timezone.
- Log or correct a past date after the following day's cutoff, including following-day lunchtime; entry credits only the explicitly selected past date.
- Recompute date-specific daily completion, linked progress and streak under the actual challenge rules; do not double-count or erase unrelated history.
- No future day gains completion credit, and no attempt fails purely because an entry was recorded late.
- Verify behavior across Today, Calendar and edited history; distinguish currently supported paths from gaps to implement.
- Parth’s Jan 1 personal tracker remains unchanged.

Review-only decision record from the December product review; no app code, release, merge, or live-record changes.
