# Challenge Tracker

A multi-challenge tracking app — pick your battle (75 Hard, 75 Soft, more presets
coming), run several at once, and add your own daily goals with streaks. Built
"midnight glass athletic": near-black glassmorphism, electric per-challenge
accents, bold condensed numerals, and motion everywhere it earns its keep.

This replaces the old zero-dependency `75-hard/` app. Your old backups still
work — see Migration below.

## Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4 (via `@tailwindcss/vite` — no config file)
- framer-motion (springs, layout animations, screen transitions; respects
  `prefers-reduced-motion`)
- zustand + guarded localStorage writes — no backend, no accounts

## Run it

```bash
cd challenge-app
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # production bundle in dist/ (serve with npm run preview)
npm run preview    # serve the production bundle
npm run typecheck  # tsc
npm run smoke      # headless-Chromium E2E suite (20 flows) + screenshots in .smoke/
```

## What's inside

```
src/
  lib/          pure logic: date math, challenge catalog, completion rules,
                photo store, backup import/export
  store/        one zustand store with guarded saves: instances, goals, counters
  components/   glass primitives + task rows, day grid, sheets, confetti
  screens/      Today · Explore · Challenge Detail · Settings
scripts/smoke.mjs   E2E verification (playwright-core)
```

### The catalog is data

`src/lib/challenges.ts` defines challenges as plain objects (tasks, duration,
accent colors, strictness, weekly recovery rules). Adding a new preset —
30-day variants, whatever's next — is appending one object. Task types:
`boolean`, `counter` (target/step/unit), `photo`.

### Rules that are enforced

- **75 Hard** is strict: any incomplete past day prompts a restart at Day 1
  (with an optional "soft mode" escape hatch).
- **75 Soft** is flexible: one rest day per Mon–Sun week satisfies the workout,
  misses never reset you.
- Challenges run **concurrently** and are judged independently.
- Progress photos are downscaled to small JPEGs and stored locally.

### Future RPG layer

The store silently accrues lifetime counters (`tasksCompleted`,
`daysCompleted`, `challengesFinished`) so an XP/level system can launch later
with history already in place. Nothing is shown in the UI yet.

## Migration & backups

Data lives in the browser you use (localStorage). To move between laptops:
**Settings → Export backup** on one machine, **Import backup** on the other.

Backups from the old `75-hard/` app import too — the format is detected and
converted into a 75 Hard challenge instance (photos included). If the old app
ran on the same origin, its data migrates automatically on first load.

## Development handoff

See [development notes](docs/DEVELOPMENT.md) for acceptance criteria, verified
checks, remaining priorities and the current branch. The smoke runner uses
`CHROME_BIN` when Chromium is installed outside its original bundled path:

```bash
CHROME_BIN=/usr/bin/chromium npm run smoke
```

Imports validate the current backup schema and ask before replacing all data.
Invalid or unsupported backups are rejected before changing progress. Storage
failures during restore preserve existing progress and photos; export regularly
because storage remains local to this browser.

Reliability checks use isolated Chromium contexts and synthetic fixtures:

```bash
npm run test:reliability
```

If saving fails, the previous in-memory and stored progress stays intact and an
error is shown. A stale tab must be reloaded before saving. Navigation and toast
updates never write progress. If saved data cannot be read, the app preserves it
and blocks ordinary writes; **Settings → Export recovery data** retains the raw
bytes. An interrupted multi-key save exports its pre-save backup instead, which
can be explicitly imported after review. There is no automatic reset or erase.

Recovery journaling needs temporary extra storage for the previous photos.
A browser-managed exclusive Web Lock permits one editing tab per origin. Other
tabs stay read-only, including import/erase/export; close the editing tab and reload a
read-only tab to take over. Missing or denied Web Locks never fall back to unsafe
writes. Serve the app over HTTPS or localhost (for example `npm run preview`);
file:// is not a supported editing environment. Arbitrary older app versions or
other scripts that bypass this lock are outside the single-writer guarantee.

Legacy migration acquires the same writer lock before changing storage. Failed
migration preserves the original source and blocks ordinary replacement. If v2
progress is already durable but archiving/cleanup fails, that progress and the
legacy source are both kept; no automatic destructive cleanup is retried.

For the tested preview route, remaining owner/device checks, and completion-stage
decisions, see [acceptance handoff](docs/ACCEPTANCE.md). Run `npm run test:ui`
for production-browser reflow, text-scaling, landscape, keyboard and file-input
checks; these do not substitute for native browser-menu zoom or physical-device
screen-reader acceptance. Run browser suites sequentially because they rebuild
the production bundle.
