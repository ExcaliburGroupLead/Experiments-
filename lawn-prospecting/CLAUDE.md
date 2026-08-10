# CLAUDE.md — working notes for AI-assisted development

Context future sessions need to continue without re-discovering decisions.
The product spec is PLAN.md (verbatim dev plan); README.md is the operator
manual. This file is about the code.

## Locked decisions

1. **Stdlib-first Python.** sqlite3 + dataclass config + hand-rolled state
   machine. Deps: anthropic SDK, httpx (Gemini/Street View), jinja2, qrcode;
   weasyprint optional (`--extra pdf`, degrades to HTML-only). No ORM, no
   pydantic models of our own.
2. **State machine is data** (`state.py:ALLOWED`); every transition is
   validated and logged to `transitions`. New states/edges: change the set,
   add a test in `test_state.py`.
3. **Gate logic is pure functions** (`gates.py`) — no I/O, fully unit-tested.
   Stages fetch → call adapter → call gate fn → `advance()`. Keep it that way.
4. **Adapters are the only network seam** (`adapters/`). Mock implementations
   must stay deterministic (profiles JSON, hash fallback, zero randomness) —
   the e2e test pins exact final states for 12 fixture parcels.
5. **Gate B untrusted scores:** `score_source='street_view_untrusted'` blocks
   qualify/render until fresh-frame re-scoring. Don't "optimize" this away.
6. **Renders never use Street View imagery** (Google ToS + plan design).
7. **Money:** prices integer cents; ledger integer micro-USD; never floats
   in storage.
8. **Timestamps UTC ISO-8601** everywhere.
9. **Claude calls:** official SDK, structured outputs via
   `output_config.format` json_schema (schemas in `schemas.py` — no numeric
   min/max constraints, they're rejected by the API; ranges enforced in
   prompts/code). Server-side refusal fallbacks on by default. Model IDs are
   config (`LAWNPIPE_CLAUDE_MODEL`, default claude-opus-5).
10. **Per-house failures never crash the run** — `PipelineError` →
    `exceptions` table → tomorrow's digest (Gate E).
11. **Operator front end is a generated static page**
    (`stages/dashboard.py` → `out/<n>/dashboard.html`, rebuilt every run).
    No server, no auth, no state: asset links are relative so the whole
    `out/<n>/` folder syncs/serves as a unit. The crew's surface is the
    route section (Google Maps deep links); the owner's is funnel, print
    queue, costs, exceptions. Resist upgrading this to a hosted app before
    the pilot proves the tool.

## Testing

`uv run pytest` — 51 tests. `tests/test_e2e_mock.py` runs the entire
pipeline against `examples/` fixtures and asserts final status of every
parcel, artifacts, ledger math, transition history, and second-run
idempotency. Tests set `LAWNPIPE_DORMANT_MONTHS=none` so fixture outcomes
don't depend on the calendar; seasonal logic is unit-tested with frozen
dates in `test_imagery_flags.py`. If you change fixtures, regenerate the
capture session with `python3 examples/make_capture_session.py`
(deterministic output, safe to re-run).

## Current status / next actions

- Phases 1–6 implemented and green in mock mode; live adapters written but
  **never exercised against real APIs** — first live task is the Phase 0
  spike, now packaged as `mvp.py` (photo -> render -> proposal, no
  DB/Maps; defaults to LIVE and fails loudly without GEMINI_API_KEY —
  never silently mock, the demo depends on a real render).
- Blocked on friend inputs: real rate card (`config/rate_card.json`),
  booking URL, style notes from job photos. The business is
  **Lindsey's Landscapes** (instagram.com/lindseyslandscapes_ — has real
  before/after job photos; unreachable from the sandbox, so ask the user
  to attach the photos and distill them into `config/style_notes.md`).
  Branding: `LAWNPIPE_BUSINESS_NAME` / `mvp.py --business` prints the
  name on every proposal.
- Not built: QR scan analytics, 360-video frame extraction (ingest expects
  extracted stills), Phase 7 tooling, real-estate variant.
- Prompt tuning lives in `lawnpipe/prompts.py` only.

## Running things

```bash
uv sync --extra pdf
uv run pytest
uv run python run.py --neighborhood sample --mock --csv examples/hcad_sample.csv
LAWNPIPE_CAPTURE_INBOX=examples/capture_inbox uv run python run.py -n sample --mock
```
