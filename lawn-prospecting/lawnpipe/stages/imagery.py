"""Phase 1/2 — Street View metadata check (free) per sourced parcel.

Stores the imagery capture date and flags problems for Gate B:
  missing       no coverage -> straight to capture_required
  stale         older than cfg.stale_months
  wrong_season  dormant-season photo judged during growing season (or reverse)

Metadata's pano location doubles as our geocode (the street-facing point in
front of the house) when the parcel has no lat/lon yet.
"""

from __future__ import annotations

import json

from ..adapters import PipelineError
from ..db import record_exception, rows_in_status, update_prospect
from ..pipeline import Ctx
from ..state import advance


def months_between(newer_year: int, newer_month: int, older: str) -> int | None:
    """`older` is 'YYYY-MM'; returns whole months between, or None if unparseable."""
    try:
        y, m = older.split("-")[:2]
        return (newer_year * 12 + newer_month) - (int(y) * 12 + int(m))
    except (ValueError, AttributeError):
        return None


def imagery_flags(ctx: Ctx, capture_date: str | None) -> list[str]:
    if not capture_date:
        return ["missing"]
    now = ctx.now()
    flags: list[str] = []
    age = months_between(now.year, now.month, capture_date)
    if age is None or age >= ctx.cfg.stale_months:
        flags.append("stale")
    try:
        capture_month = int(capture_date.split("-")[1])
        capture_dormant = capture_month in ctx.cfg.dormant_months
        now_dormant = now.month in ctx.cfg.dormant_months
        if capture_dormant != now_dormant:
            flags.append("wrong_season")
    except (ValueError, IndexError):
        pass
    return flags


def run(ctx: Ctx) -> int:
    changed = 0
    rows = rows_in_status(
        ctx.conn, ctx.neighborhood, "sourced", extra_sql="AND sv_flags IS NULL"
    )
    for row in rows:
        try:
            meta = ctx.imagery.metadata(row["address"], account=row["account"])
        except PipelineError as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "imagery", str(e), prospect_id=row["id"]
            )
            continue

        if not meta.get("found"):
            update_prospect(ctx.conn, row["id"], sv_flags=json.dumps(["missing"]))
            advance(ctx.conn, row, "capture_required", "imagery_missing")
            changed += 1
            continue

        flags = imagery_flags(ctx, meta.get("capture_date"))
        fields: dict = {
            "sv_capture_date": meta.get("capture_date"),
            "sv_flags": json.dumps(flags),
        }
        if row["lat"] is None and meta.get("lat") is not None:
            fields["lat"] = meta["lat"]
            fields["lon"] = meta["lon"]
        update_prospect(ctx.conn, row["id"], **fields)
        changed += 1
    ctx.conn.commit()
    return changed
