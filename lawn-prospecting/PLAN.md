# Lawn Prospecting Pipeline — Development Plan

Hands-off system that turns a neighborhood into print-ready, personalized door hangers: parcel data in → scored yards → fresh photos → AI "after" renders → priced packages out. Fixed spine, AI-gated branches, drop-when-unsure at every gate.

**Pipeline states:** `sourced → scored → qualified → captured → rendered → qa_passed → packaged → printed` (any state can → `dropped`)

---

## Goals & success criteria

- **End-to-end hands-off:** neighborhood name in, print batch out. The only human-read output is a daily exception digest.
- **Pilot result:** 1 neighborhood (~200 homes), measurable response — QR scans and bookings vs. your friend's current flyer baseline.
- **Unit economics:** < ~$1 per delivered package including print.
- **Quality bar:** zero shipped renders showing the wrong house or broken structures (this is the reputational risk).

## Non-goals (v1)

- Real estate variant — separate spec after this pilot proves the shared base.
- Neighborhood auto-selection — you pick neighborhoods manually in v1.
- Satellite/NDVI fusion, CRM integration, email/SMS outreach — parking lot.
- Backyards — front yards only; that's what Street View and the truck can see.

---

## Phase 0 — De-risk spike (first weekend)

Kill or confirm the two make-or-break assumptions before writing any infrastructure.

- Manually pull ~20 addresses from HCAD for one real target neighborhood.
- Fetch their Street View images; run a scoring prompt in the console; compare against your own eyeballing.
- Hand-run 5 renders through Gemini image editing; show your friend: **"would you put this on a door hanger?"**
- Save every prompt that worked — these seed Phases 2 and 4.

**Go/no-go:** renders pass the friend test; scoring agrees with human judgment ~80%+. If renders fail, the concept fails — better to know in one weekend.

## Phase 1 — Data foundation (week 1)

- HCAD parcel extract: address, owner name, lot sqft, building sqft, land-use code → filter to single-family residential.
- SQLite DB, one row per parcel, `status` column driving the state machine above.
- Street View metadata call (free) per address: store capture date; flag stale (> ~18 months) or wrong-season imagery.

**Deliverable:** `prospects.db` loaded for the target neighborhood.

## Phase 2 — Scoring + kill gates (weeks 1–2)

- Fetch Street View Static images for non-flagged addresses.
- Claude vision scorer: opportunity score 1–10, `issues[]` (bare patches, weeds, dead beds, no edging…), confidence, **season-adjusted** (dormant winter grass ≠ dead lawn). Few-shot with Phase 0 examples.
- **Gate A — qualify/kill:** pristine lawn, for-sale sign, no visible lawn, heavy obstruction, non-residential → drop.
- **Gate B — imagery:** stale or obstructed but promising → route to `capture_required` instead of scoring on bad data.

**Deliverable:** ranked qualified list with per-house reasons.

## Phase 3 — Fresh capture loop (weeks 2–3, parallel with Phase 4)

- Hardware: 360 cam (GoPro Max / Insta360) on the truck, GPS track logging on.
- Generate a drive-route sheet from the qualified list, batched near his existing jobs.
- Ingest: video + GPS track → match frames to parcel locations → extract candidate frames per address.
- **Gate C — frame selection:** vision model picks the clearest unobstructed view of the correct house; nothing usable → drop or requeue for next drive.

**Deliverable:** current front-yard photo per qualified address. This becomes both the "before" and the render base.

## Phase 4 — Render + QA (weeks 2–3)

- Prompt templates per issue combo (resod, bed refresh, edging, mulch, tree rings), style-grounded in your friend's real job photos.
- Gemini image edit → "after" render.
- **Gate D — judge model:** same house? driveway/structures/cars unchanged? realistic? → ship / regenerate with adjusted prompt (max 3 attempts) / drop.

**Deliverable:** before/after pairs that pass QA. Expect a meaningful drop rate — that's the design working, not failing.

## Phase 5 — Pricing + package (weeks 3–4)

- Lawn sqft ≈ lot sqft − building footprint, sanity-checked by the vision model's front-yard estimate.
- Map to package tiers from your friend's rate card (**dependency — get this early**).
- Per-house pitch copy generated from the scorer's `issues[]` — lead with their worst problem.
- One-pager: HTML template → PDF (WeasyPrint), door-hanger print layout, QR code to booking link.

**Deliverable:** print-ready PDF batch per neighborhood.

## Phase 6 — Orchestration + hands-off ops (week 4)

- One box: EC2 t3.small or any $10 VPS. Nightly cron per active neighborhood.
- State-machine transitions logged; per-house cost ledger (know your true unit cost).
- Exception quarantine: failures get summarized by a model into one daily digest — the single thing a human reads.

**Deliverable:** `python run.py --neighborhood <name>` runs end to end unattended.

## Phase 7 — Pilot (weeks 5–6)

- One neighborhood, ~200 homes. Print + friend distributes.
- Track: QR scans, bookings, cost per booking, drop rates per gate.
- Iterate: score threshold, render prompts, copy angle — based on real responses.
- **Decision point:** scale to more neighborhoods / tune / kill.

---

## AI decision gates (recap)

| Gate | Decides | Bias |
|---|---|---|
| A — Qualify | prospect vs. skip | drop when unsure |
| B — Imagery | trust photo / recapture / drop | recapture over guessing |
| C — Frame | best fresh frame, correct house | drop if no clean frame |
| D — Render QA | ship / regen / drop | never ship a doubtful render |
| E — Exceptions | quarantine + summarize | surface, don't guess |

A discarded lead costs ~$0.15 of API calls. A bad artifact costs the friend's credibility in that neighborhood.

## Stack

Python 3.12 · SQLite · Claude API (vision scoring, judge, copy) · Gemini image API (renders) · Google Street View Static + metadata APIs · HCAD open data · WeasyPrint (PDF) · GoPro/Insta360 + GPS track parsing · cron on EC2/VPS.

## Cost model (pilot, ~200 homes)

- Imagery + scoring + copy calls: ~$30–60
- Renders incl. regenerations: ~$10–25
- Print (~120 survivors × $0.40–0.60): ~$50–75
- One-time: 360 cam ~$350–450
- Infra: < $15/mo

## Risks & mitigations

- **Render realism (top risk):** Phase 0 tests it before anything else exists; Gate D + drop bias protect the pilot.
- **Google ToS gray zone:** paid Static API at modest volume (standard practice in solar prospecting); the fresh-capture path reduces reliance on Google over time.
- **Capture logistics:** route sheets batched around existing jobs; if his routes don't cover a target neighborhood, it's one dedicated 30-min drive.
- **Seasonality:** season-aware scoring always; time the pilot for spring green-up when homeowners care most.
- **Wrong-house/ownership errors:** parcel data is authoritative for address ↔ owner; Gate C confirms the photo matches the parcel.

## Needed from your friend

- Rate card + package tier definitions
- Booking link (or a one-page booking form you stand up)
- 10–15 real before/after job photos (render style grounding + credibility on the hanger)
- Truck time for capture routes

## Parking lot (v2+)

Planet/NDVI freshness fusion · neighborhood auto-selection by per-gate hit rates · real-estate variant (reuses Phases 1, 3, 6) · seller-lead detection (for-sale-sign spotting is already a Gate A byproduct — free lead gen for friend #2).

## Open questions

- Which neighborhood for the pilot? (You — pick where his jobs already cluster.)
- Rate card structure: per-sqft or per-package? (Friend — blocks Phase 5.)
- Booking destination: his phone, a form, a Calendly? (Friend — blocks the QR code.)
- Print vendor + door-hanger spec? (You — non-blocking until Phase 5.)
