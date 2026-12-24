# Summit

Summit extends the Challenge Tracker in the parent directory with a private, signed-in dashboard. The original app remains usable. This version includes the existing challenge definitions, date arithmetic, scoring and v1/v2 import logic, adapted for a configurable cutoff, practice days and a separate local photo vault.

## Daily use

- Practice starts December 13, 2026. January 1 through March 16, 2027 is the default 75-day attempt. Use Challenge details to change it.
- Confirm each task with the circle. Tap water to enter an exact amount or use the side buttons to adjust it incrementally. Workout timers run against the device clock. They do not verify exercise or enforce workout separation.
- A missed 75 Hard day shows a restart prompt. Correct a missing log or explicitly restart. A restart preserves the old attempt. A strict win requires all 75 complete days. 75 Soft includes one recovery day per Monday–Sunday week. Practice days are excluded from official progress.
- Add personal habits with weekday schedules or create cumulative goals. Goals can count manual contributions, linked habits, or official 75 Hard logs. One completed reading task contributes ten pages. A workout contributes one session or 45 minutes. A restarted day uses the highest contribution recorded for that date.
- Calendar supports corrections and read-only future days. Insights covers 7, 30 or 90 days and the full 2027 calendar. Journal holds reflections and the local photo gallery.

## Planning your week

- Open **Today → Daily plan**. Try “Read 10 pages tomorrow at 8am” or add details for a main task, a priority, a tag, a linked goal and smaller steps. Move overdue work forward when ready. Planning a future day leaves completion locked until it arrives.
- Start **Focus** on a task due today. Pick 15 to 90 minutes. Pause or resume as needed, then confirm the elapsed session. You can choose a personal counter measured in minutes. Task completion, numeric goals and the 75 Hard workout checklist remain separate.
- In **Goals**, make a wish or an answer in **Vision** into a goal. Save a snapshot to compare later. Open a personal goal to add milestone tasks. To plan rest, open a recurring habit and select **Plan a rest day**. A rest day is neutral for this habit’s streak. It never waives a program rule.
- In **Journal**, rate a day from 1 to 10 or keep a note and mood. **Notebook** has searchable pages and subpages that save as you type. In **Insights**, expand **Habit history** for a full year, zoom and select a week, or tap a day. The weekly recap compares two seven-day windows. The levels panel contains private achievements and monthly records.

On a timed task, expand details to download a calendar copy. The exported event includes the task title, local time and a ten-minute reminder request. The receiving calendar controls the reminder. Later edits stay in Summit. The phone app also offers device-local alerts.

### Plan four milestones

1. Open **Goals → Add goal** and choose **Milestones**. Name it “Finish a first draft” and save. Choose **Number** instead if you want to measure pages.
2. In the task editor, enter “Write a chapter”. Set the first date, choose **Repeat → Weekly** and enter **4**. Check the last date before saving. Daily, weekday and monthly schedules are available too. Each series has 2–365 tasks including the first.
3. Open **Calendar → Task agenda**. Tap a date to open the plan. Complete a chapter on or after its due date. The goal now shows **1 of 4 · 25%**. Every linked task counts equally, including any you move outside the goal dates. Adding or removing a task changes the total.
4. Select a later task. Edit that date alone or choose **This and following** to change shared details such as time or priority. Dates, checklists and main tasks stay individual. Bulk removal keeps past work, completed tasks, checked steps and focus history. Alerts and calendar exports are per task.

Use this version on each device before importing a backup that contains series or milestone goals. Older preview builds may reject the new fields. Keep a private backup before switching versions.

## Custom challenge and planner pilot

The builder and planner writes stay hidden by default. The 365-day view and achievements work with existing history. On an isolated local test database, first complete **Local review** below through the original migration. Then apply the recovery migration and set the local worker binding before starting the development server.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_summit_archive.sql
```

Set `SUMMIT_V4_WRITE=1` in the untracked local `.dev.vars` file. Run `npm run dev`. With sync complete, use **Goals → Challenges → Build challenge**. Start a plan and review it on Today. The v4 record keeps the existing 75 programs intact and adds a separate challenge ledger. Saving a task, vision entry, notebook page, rating, rest day or challenge can trigger the first upgrade. The upgrade creates a private snapshot of the old records. Use this branch to reopen the extended v4 data. Download it in Settings. Old readers and downgrades are rejected for upgraded accounts. Removing the flag disables new upgrades and keeps existing v4 records usable. Keep the database triggers and compatible reader in place.

This is a deployment-wide binding. Use a dedicated test environment. Never set it on a shared service to opt in only one account. There is no live phone-to-web sync in this pilot.

## Data and migration

The production app expects a trusted gateway that supplies authenticated user identity and removes client-supplied identity headers. The private deployment uses managed authentication. The development server uses an isolated local identity and database. Do not expose the dev server on a network.

The records API stores one versioned JSON record per user in D1. It serializes updates, detects conflicting writes and supports retry after a disconnect. Keep the tab open until sync is confirmed. If two devices conflict, export local changes before loading the other copy. The record size limit is 1.8 MB. Progress photos are compressed locally into IndexedDB and are excluded from sync. Clearing browser data can remove them. Workout timers are local. The planner timer, notebook, vision, tasks and ratings use the versioned record. Calendar files and CSV logs can include task titles.

To migrate, export a JSON backup in the original tracker, then use Settings → Import backup. Review the counts before confirming replacement. Existing Summit progress will be replaced. The original app is unchanged. Summit exports are readable JSON, with an option to include local photos. Keep backups and CSV logs out of Git.

## Local review

Use Node 24. From this directory, install dependencies, run tests, then prepare the local database on first setup.

```sh
npm ci
node --test tests/*.ts tests/*.mjs
npx tsc --noEmit
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_records.sql
npm run dev
```

The GitHub copy uses direct Vite commands for local development. The private host uses its own build wrapper. Hosted credentials, project identity, personal records, photos and generated builds are excluded from the GitHub copy.

## Verification

The test suite exercises challenge boundaries, DST, practice separation, recovery limits, restarts, goal math, backup conversion, and record sync using SQLite and simulated requests. Browser checks use a separate local database. Physical iPhone Safari and signed-in cross-device behavior require device testing.

The bundled DM Sans and Barlow Condensed typefaces have their respective OFL licenses in public/fonts. Icons use Lucide. The mountain banner is original generated artwork.

### Quick-entry scheduling cues

Use “on Monday” or “next Monday” to schedule a weekday; a bare weekday stays in the title. Use “at 10”, “10am” or “by 9:30 AM” for a clock time. A bare “by 10” stays in the title so quantities such as “Increase weekly reading by 10 pages” are preserved. Review the title and date before saving, or choose task details to set them explicitly.
