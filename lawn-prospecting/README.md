# Lawn Prospecting Pipeline

Hands-off system that turns a neighborhood into print-ready, personalized
door hangers: parcel data in → scored yards → fresh photos → AI "after"
renders → priced packages out. Fixed spine, AI-gated branches,
drop-when-unsure at every gate. Full plan: [PLAN.md](PLAN.md).

```
sourced ──► scored ──► qualified ──► captured ──► rendered ──► qa_passed ──► packaged ──► printed
   │  └► capture_required ─────────────┘▲ ◄────────── │ (Gate D regen, ≤3 attempts)
   │        (Gate B: stale/missing      │
   │         imagery → drive the truck; │
   │         re-scored from fresh frame)│
   └───────────── any state ──► dropped (Gate A kills, low confidence, QA failures…)
```

The business-facing front end is deliberately serverless: every run emits
`out/<neighborhood>/dashboard.html` — a phone-friendly page with the pipeline
funnel, the drive route (one-tap Google Maps navigation per stop), the print
queue with before/after thumbnails, the cost ledger, and recent exceptions —
plus `digest_<date>.md` as the morning read. Sync or serve the `out/` folder
(Dropbox/Drive works) and the owner and crew have everything on their phones.
The only human *actions* are: drop an HCAD extract, drive the route and dump
the footage in the inbox, and take the PDF batch to the printer.

## MVP demo: one photo → after render → proposal

The show-it-off slice (and the plan's Phase 0 spike): no database, no
lead-gen, no Maps key. Take a photo of a real lawn, get the AI "after"
render and a priced proposal PDF:

```bash
uv sync --extra pdf
export GEMINI_API_KEY=...        # required — this is the render
export ANTHROPIC_API_KEY=...     # recommended — real issue detection + pitch copy

uv run python mvp.py yard.jpg --address "1234 Maple St"
open out/mvp/yard/proposal.pdf   # before/after + price + QR, ready to show
```

Options: `--tier Revive` or `--price 399` to control the offer,
`--booking-url` for the QR destination. Don't like a render? Run it again —
each run is a fresh attempt. iPhone photos must be JPEG (not HEIC); the
script tells you if it gets one. `--mock` runs the same flow with
placeholder imagery for testing.

## Try the full pipeline (no keys, no network)

Mock mode runs the entire pipeline with deterministic fake adapters — same
state machine, gates, ledger and artifacts, fake imagery and model calls:

```bash
uv sync --extra pdf          # or plain `uv sync` (HTML-only hangers, no PDF)

# Night 1 — parcels in, Street View scoring, route sheet out
uv run python run.py --neighborhood sample --mock --csv examples/hcad_sample.csv

# (the "drive" already happened: examples/capture_inbox/sample/session-001)

# Night 2 — footage ingested, fresh scoring, renders, QA, priced PDFs out
LAWNPIPE_CAPTURE_INBOX=examples/capture_inbox \
  uv run python run.py --neighborhood sample --mock

ls out/sample/hangers/            # 3 print-ready door hangers
open out/sample/dashboard.html    # the operator front end
cat out/sample/digest_*.md        # the morning read
uv run pytest                     # 51 tests incl. a full end-to-end run
```

The sample neighborhood is engineered so every gate fires: Gate A kills
(pristine / for-sale / no lawn), Gate B stale-imagery rerouting, a Gate C
miss (house the truck never passed), a Gate D regen and a Gate D exhaustion
drop, a below-threshold drop, a low-confidence drop, and a lawn-sqft sanity
exception that lands in the digest. Set `LAWNPIPE_DORMANT_MONTHS=none` for
date-independent demo results (see Seasonality below).

## Going live

1. `cp .env.example .env` and fill in `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`,
   `GOOGLE_MAPS_API_KEY`; set `PIPELINE_MODE=live`.
2. Replace `config/rate_card.json` with the real rate card and
   `LAWNPIPE_BOOKING_URL` with the real booking link (friend dependencies).
3. Distill the friend's 10–15 real job photos into `config/style_notes.md`
   (this text is appended to every render prompt).
4. Download the HCAD real-account extract, cut it to the target neighborhood
   (any CSV/TSV/pipe file with HCAD-ish headers works — see
   `lawnpipe/stages/source.py` for accepted column aliases):
   `uv run python run.py ingest-parcels -n eastwood --csv eastwood.csv`
5. Nightly cron on any $10 box: `uv run python run.py --neighborhood eastwood`
6. After each capture drive, drop a session folder into
   `capture_inbox/eastwood/<session-name>/` containing:
   - `track.csv` (`timestamp,lat,lon`; epoch or ISO) **or** `track.gpx`
   - `frames/<epoch>.jpg` extracted stills (1–2s interval), or a
     `frames.csv` manifest (`timestamp,path`)
   The next nightly run matches frames to parcels by interpolating the GPS
   track, Gate C picks the cleanest frame per house, and the pipeline carries
   on unattended.
7. When the printer confirms: `uv run python run.py mark-printed -n eastwood`

### Phase 0 spike, using this repo

The de-risk spike needs no extra tooling: put ~20 addresses in a CSV, run
live `ingest-parcels` + `run` (stop caring after `score`), and compare
`status`/`issues` against your own eyeballing; hand-check renders with your
friend from `out/<n>/renders/`. Every prompt lives in `lawnpipe/prompts.py` —
tune there, that file is the Phase 0 artifact the plan says to save.

## Commands

```
python run.py --neighborhood X            # the nightly hands-off run
python run.py ingest-parcels  -n X --csv f.csv
python run.py ingest-capture  -n X --session dir/   # manual session ingest
python run.py route-sheet     -n X        # regenerate drive sheet
python run.py status          -n X        # pipeline counts + drop reasons
python run.py costs           -n X        # ledger incl. true unit cost
python run.py digest          -n X        # write today's digest now
python run.py dashboard       -n X        # regenerate the operator page now
python run.py mark-printed    -n X        # packaged -> printed
```

Every command takes `--mock` / `--live` (else `PIPELINE_MODE` / key
autodetection) and `--db` / `--out` overrides.

## How the plan maps to code

| Plan | Where |
|---|---|
| Phase 1 data foundation | `stages/source.py`, `stages/imagery.py`, `db.py` |
| Phase 2 scoring + Gates A/B | `stages/score.py`, `gates.py`, `prompts.py`, `schemas.py` |
| Phase 3 capture loop + Gate C | `stages/capture.py`, `geo.py` |
| Phase 4 render + Gate D | `stages/render.py`, `adapters/gemini_client.py` |
| Phase 5 pricing + package | `stages/package_stage.py`, `templates/hanger.html.j2`, `config/rate_card.json` |
| Phase 6 orchestration + Gate E | `pipeline.py`, `stages/digest.py`, `costs.py`, `cli.py` |
| Operator front end (beyond plan) | `stages/dashboard.py`, `templates/dashboard.html.j2` |
| State machine | `state.py` (transitions enforced + logged per house) |
| Live/mock seam | `adapters/` (Claude, Gemini, Street View ↔ deterministic mocks) |

Design decisions worth knowing:

- **Gate B really means "don't score on bad data".** A score produced from
  stale/obstructed Street View is stored for audit but marked
  `street_view_untrusted`; the house cannot qualify or render until it is
  re-scored from the fresh capture frame.
- **Renders only ever use fresh capture photos.** Street View is for
  scoring; printing SV imagery on marketing material would violate Google's
  terms, and the plan's render base is the truck photo by design.
- **Wrong-house protection is layered:** parcel lat/lon is authoritative,
  frames are matched by interpolated GPS position within
  `LAWNPIPE_CAPTURE_RADIUS_M`, Gate C confirms the view (and picks none when
  unsure), Gate D confirms before/after show the same house.
- **Money:** package prices are integer cents; the cost ledger stores
  integer micro-USD. Per-call cost estimates are config so the ledger tracks
  real invoices.
- **Capture misses vs. not-driven:** a house the truck drove past without a
  clean frame gets a miss (dropped after `LAWNPIPE_MAX_CAPTURE_MISSES`); a
  house the truck never came near stays queued and on the route sheet.
- **Seasonality:** scoring prompts are season-aware, and Street View shot in
  the opposite season from today is flagged `wrong_season` → Gate B.
  Dormant months default to Nov–Mar (warm-season grass); tune or disable via
  `LAWNPIPE_DORMANT_MONTHS`.

## Costs

Defaults in `.env.example` put the pilot in line with the plan's model; the
mock demo lands at ≈$0.75/house including $0.50 print — under the <$1
target. `run.py costs` prints the real ledger; the digest includes true unit
cost per packaged house.

## Friend dependencies (blockers marked in code/config)

- `config/rate_card.json` — placeholder tiers until the real rate card lands
- `LAWNPIPE_BOOKING_URL` — QR destination (per-house `h=<account>` param is
  already appended for scan attribution)
- `config/style_notes.md` — distilled from his real job photos
- Truck time — route sheets are batched nearest-neighbor to keep drives short

## Not built yet (deliberately)

Phase 7 pilot analytics (QR scan tracking service), neighborhood
auto-selection, the real-estate variant, and 360-video → frames extraction
(use the camera vendor's export at 1–2s intervals; the ingest side is done).
