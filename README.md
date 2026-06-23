# Copa Mundial 2026 · Simulador

An interactive **2026 FIFA World Cup** simulator in a single, self-contained
`index.html` — no build step, no dependencies, no network. Enter group-stage
scores and the knockout bracket builds itself: tables, best thirds, and the
full bracket through to the final at MetLife Stadium.

## Run it

It's one static file. Pick either:

- **Double-click** `index.html` to open it in any browser, **or**
- Serve the folder (any static server works):
  ```bash
  python3 -m http.server 8000
  # then open http://localhost:8000/
  ```

That's it — there is no install, bundler, or backend.

## Features

- **Group stage** — 12 groups (A–L) in official draw-position order, tables
  that auto-sort by FIFA criteria (points → goal difference → goals for →
  head-to-head). Each match shows its real date, stadium, and identifier; fill
  both score boxes and the match locks in as confirmed.
- **Best thirds** — ranks all 12 third-placed teams and marks the 8 that
  advance to the Round of 32.
- **Knockout bracket** — the official FIFA feeder map for Matches 73–104
  (the *non-adjacent* crossings), with **Annex C** third-place restrictions
  solved as a backtracking assignment. Ties resolved by penalties when drawn.
- **Probability engine** — a Poisson expected-goals model driven by team
  strength + a home bonus for the hosts (Mexico, USA, Canada), calibrated so a
  top side beats a weak one ~80% of the time in a single match.
- **Monte Carlo (×4000)** — P(semis / final / champion) for every team, using
  the same seeding and Annex C as the visual bracket, conditioned on whatever
  results you've confirmed.
- **Learning model** — a Bayesian-style update nudges each team's strength by
  how surprising each real result was (capped at ±12), with an on/off toggle
  and a "what the model learned" panel.
- **Persistence** — results auto-save to `localStorage` (versioned key), with
  JSON export/import for backup and moving between devices.
- **Mobile-friendly** — entering a score does a surgical DOM update (only the
  affected table body and panels), so the page never reloads or loses your
  scroll/focus.

## Data quality

Group orders, the bracket feeder map (73–104), Annex C restrictions, and
knockout venues/dates are **verified** against sports-press and tournament
sources and cross-checked for internal consistency. A few group-stage venues,
the 0–100 team-strength ratings, and any not-yet-confirmed scores are clearly
flagged as **approximations** inside the app's "Calidad de datos" panel —
nothing is invented silently. Roughly 40 of 72 real group-stage scores come
preloaded and are fully editable.

> Unofficial fan project. Not affiliated with FIFA.
