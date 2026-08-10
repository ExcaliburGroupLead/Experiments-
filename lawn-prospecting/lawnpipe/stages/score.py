"""Phase 2 — vision scoring + Gates A/B, and the qualify decision.

Two scoring paths:
  * Street View: `sourced` rows whose imagery check passed. Gate B may route
    stale/obstructed-but-promising houses to fresh capture instead.
  * Fresh capture: `captured` rows that came through capture_required and
    have no score yet — scored from the Gate C frame.
"""

from __future__ import annotations

import json
from pathlib import Path

from .. import costs
from ..adapters import PipelineError
from ..db import loads_maybe, record_exception, rows_in_status, update_prospect
from ..gates import qualify_decision, route_after_scoring
from ..pipeline import Ctx
from ..png import media_type
from ..state import advance


def _save_image(directory: Path, account: str, data: bytes) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    ext = ".jpg" if media_type(data) == "image/jpeg" else ".png"
    path = directory / f"{account}{ext}"
    path.write_bytes(data)
    return path


def _store_score(ctx: Ctx, row, result: dict, source: str) -> None:
    update_prospect(
        ctx.conn,
        row["id"],
        score=float(result.get("score") or 0.0),
        confidence=float(result.get("confidence") or 0.0),
        issues=json.dumps(result.get("issues") or []),
        season=ctx.season(),
        score_source=source,
        scorer_notes=(result.get("notes") or "")[:1000],
        front_lawn_sqft_estimate=float(result.get("front_lawn_sqft_estimate") or 0.0),
    )


def run_scoring(ctx: Ctx) -> int:
    changed = 0
    changed += _score_streetview(ctx)
    changed += _score_fresh(ctx)
    ctx.conn.commit()
    return changed


def _score_streetview(ctx: Ctx) -> int:
    changed = 0
    rows = rows_in_status(
        ctx.conn, ctx.neighborhood, "sourced", extra_sql="AND sv_flags IS NOT NULL"
    )
    for row in rows:
        flags = loads_maybe(row["sv_flags"], [])
        try:
            image = ctx.imagery.image(row["address"], account=row["account"])
            costs.record(
                ctx.conn, ctx.neighborhood, "streetview_image",
                ctx.cfg.cost_streetview_image, row["id"],
            )
            sv_path = _save_image(ctx.out / "streetview", row["account"], image)
            result = ctx.vision.score_image(
                image,
                account=row["account"],
                address=row["address"],
                season=ctx.season(),
                source="Google Street View (capture date "
                + (row["sv_capture_date"] or "unknown")
                + ")",
            )
            costs.record(
                ctx.conn, ctx.neighborhood, "score_call",
                ctx.cfg.cost_score_call, row["id"],
            )
        except PipelineError as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "score", str(e), prospect_id=row["id"]
            )
            continue

        update_prospect(ctx.conn, row["id"], sv_image_path=str(sv_path))
        routing = route_after_scoring(
            result,
            flags,
            qualify_min=ctx.cfg.qualify_min_score,
            min_confidence=ctx.cfg.min_confidence,
            fresh=False,
        )
        # Gate B semantics: a score built on stale/obstructed imagery is kept
        # for audit but marked untrusted — the house is re-scored from the
        # fresh frame after capture, never qualified or rendered off this.
        source = (
            "street_view_untrusted"
            if routing.action == "capture_required"
            else "street_view"
        )
        _store_score(ctx, row, result, source)
        advance(ctx.conn, row, routing.action, routing.reason)
        changed += 1
    return changed


def _score_fresh(ctx: Ctx) -> int:
    changed = 0
    rows = rows_in_status(
        ctx.conn,
        ctx.neighborhood,
        "captured",
        extra_sql="AND before_image IS NOT NULL"
        " AND (score IS NULL OR score_source = 'street_view_untrusted')",
    )
    for row in rows:
        try:
            image = Path(row["before_image"]).read_bytes()
            result = ctx.vision.score_image(
                image,
                account=row["account"],
                address=row["address"],
                season=ctx.season(),
                source="fresh capture photo (taken this week)",
            )
            costs.record(
                ctx.conn, ctx.neighborhood, "score_call",
                ctx.cfg.cost_score_call, row["id"],
            )
        except (PipelineError, OSError) as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "score_fresh", str(e), prospect_id=row["id"]
            )
            continue

        _store_score(ctx, row, result, "fresh_capture")
        routing = route_after_scoring(
            result,
            [],
            qualify_min=ctx.cfg.qualify_min_score,
            min_confidence=ctx.cfg.min_confidence,
            fresh=True,
        )
        # fresh path can only land on scored/dropped
        advance(ctx.conn, row, routing.action, routing.reason or "scored_from_fresh_frame")
        changed += 1
    return changed


def run_qualify(ctx: Ctx) -> int:
    changed = 0
    for row in rows_in_status(ctx.conn, ctx.neighborhood, "scored"):
        decision = qualify_decision(row["score"] or 0.0, ctx.cfg.qualify_min_score)
        advance(ctx.conn, row, decision.action, decision.reason)
        changed += 1
        if decision.action == "qualified" and row["before_image"]:
            # already has a fresh photo (capture_required path) -> render-ready
            refreshed = dict(row)
            refreshed["status"] = "qualified"
            advance(ctx.conn, refreshed, "captured", "fresh_photo_already_on_file")
    ctx.conn.commit()
    return changed
