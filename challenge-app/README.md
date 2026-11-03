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
- zustand + persist (localStorage) — no backend, no accounts

## Run it

```bash
cd challenge-app
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # production bundle in dist/ (opens from file:// too, base './')
npm run preview    # serve the production bundle
npm run typecheck  # tsc
npm run smoke      # headless-Chromium E2E suite (20 flows) + screenshots in .smoke/
```

## What's inside

```
src/
  lib/          pure logic: date math, challenge catalog, completion rules,
                photo store, backup import/export
  store/        one zustand store: instances, goals, silent lifetime counters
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
