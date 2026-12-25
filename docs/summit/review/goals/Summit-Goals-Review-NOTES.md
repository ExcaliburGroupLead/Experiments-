# Summit Goals: populated product review (synthetic data)
Reference: ExcaliburGroupLead/SummitApp, commit 62c3fd4456fdda75c05e1a9896fe36737d4a168e. Inspected src/Goals.tsx, src/GoalEditor.tsx, src/ui.tsx, App.tsx, lib/model.ts, lib/core/activity.ts and preview/Goals.png.

Review files: Summit-Goals-Full.png is a full-scroll composition, Summit-Goals-Populated.png is an iPhone-size first viewport, Summit-Goals-Lower.png is the scrolled lower portion, Summit-Goals-Reading-Detail.png is a goal-detail illustration. Summit-Goals-Review.html is a static HTML visual replica with illustrative goal-detail transitions, not a production implementation. The exact native DM and Summit fonts are embedded. All values are fixture data.

Current design: total goals show a lime progress bar and rounded percentage, actual units and deadline; recurring habits show cadence and streak; existing programs show status and start/end. The reading habit goal demonstrates supported source linking: a recurring once-per-day check-in can count as a 'times' source for a total goal (18 linked entries, 0 manually logged). A yearly count of books remains separate from pages or sessions. This example does not imply the proposed unified creation is already implemented.

Parth's new wording decision: 'Add a challenge' replaces 'Add a 75-day program' in the Goals bottom CTA, opening the complete challenge library (library routing is a proposed implementation, not part of this mockup). Older supplied preview image already shows 'Add challenge'; current inspected source uses 'Add a 75-day program'. No runtime files, rules, challenge dates or user data changed.

QA: reference visuals and font files verified at exact commit; all four PNGs rendered at 2x resolution and visually inspected for layout. HTML is review-only; local Chromium binary was unavailable, so no browser-interaction or native runtime verification. No public deployment or git/worktree changes.
