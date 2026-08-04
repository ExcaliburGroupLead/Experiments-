"""Orchestration: wire config + db + adapters, run stages to quiescence."""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from .adapters import ImageryAdapter, RenderAdapter, VisionAdapter, build_adapters
from .config import Config
from .db import connect


@dataclass
class Ctx:
    cfg: Config
    conn: sqlite3.Connection
    neighborhood: str
    vision: VisionAdapter
    renderer: RenderAdapter
    imagery: ImageryAdapter
    out: Path

    def now(self) -> datetime:
        return datetime.now(timezone.utc)

    def season(self, when: datetime | None = None) -> str:
        month = (when or self.now()).month
        return "dormant (winter)" if month in self.cfg.dormant_months else "growing season"


def build_ctx(cfg: Config, neighborhood: str) -> Ctx:
    vision, renderer, imagery = build_adapters(cfg)
    return Ctx(
        cfg=cfg,
        conn=connect(cfg.db_path),
        neighborhood=neighborhood,
        vision=vision,
        renderer=renderer,
        imagery=imagery,
        out=cfg.neighborhood_out(neighborhood),
    )


def run_all(ctx: Ctx) -> dict:
    """One hands-off pass: everything that can advance, advances.

    Ordering matters: Street View scoring/qualification runs BEFORE capture
    ingest (a session is consumed exactly once, so the qualified/
    capture_required lists must be current when footage is matched), then the
    main loop runs to quiescence so multi-hop journeys (fresh-capture
    scoring, Gate D regens) finish inside a single nightly run.
    """
    from .stages import capture, dashboard, digest, imagery, package_stage, render, score

    changed: dict[str, int] = {}
    changed["imagery"] = imagery.run(ctx)

    pre = 0
    for _ in range(3):
        n = score.run_scoring(ctx) + score.run_qualify(ctx)
        pre += n
        if n == 0:
            break
    changed["sv_scoring"] = pre

    changed["capture_ingest"] = capture.ingest_inbox(ctx)

    loop_total = 0
    for _ in range(2 + 2 * ctx.cfg.max_render_attempts):
        n = (
            score.run_scoring(ctx)
            + score.run_qualify(ctx)
            + render.run_render(ctx)
            + render.run_qa(ctx)
            + package_stage.run(ctx)
        )
        loop_total += n
        if n == 0:
            break
    changed["advance_loop"] = loop_total

    changed["route_sheet"] = capture.write_route_sheet(ctx)
    digest.run(ctx)
    dashboard.run(ctx)
    ctx.conn.commit()
    return changed
