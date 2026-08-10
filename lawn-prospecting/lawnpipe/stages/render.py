"""Phase 4 — Gemini render + Gate D judge loop.

render_attempts counts completed render calls. The judge ships, requests a
regen (bounded by max_render_attempts, with its notes fed into the next
prompt), or drops. Renders are only ever built from the fresh capture photo.
"""

from __future__ import annotations

from pathlib import Path

from .. import costs
from ..adapters import PipelineError
from ..db import loads_maybe, record_exception, rows_in_status, update_prospect
from ..gates import judge_decision
from ..pipeline import Ctx
from ..prompts import build_render_prompt
from ..state import advance


def _style_notes(ctx: Ctx) -> str:
    p = ctx.cfg.style_notes_path
    if p and Path(p).exists():
        return Path(p).read_text()
    return ""


def run_render(ctx: Ctx) -> int:
    changed = 0
    style = _style_notes(ctx)
    rows = rows_in_status(
        ctx.conn,
        ctx.neighborhood,
        "captured",
        extra_sql="AND score IS NOT NULL AND before_image IS NOT NULL"
        " AND COALESCE(score_source, '') IN ('street_view', 'fresh_capture')"
        " AND render_attempts < %d" % ctx.cfg.max_render_attempts,
    )
    for row in rows:
        issues = loads_maybe(row["issues"], [])
        prompt = build_render_prompt(issues, style, judge_notes=row["judge_notes"] or "")
        try:
            before = Path(row["before_image"]).read_bytes()
            after = ctx.renderer.render_after(before, prompt, account=row["account"])
            costs.record(
                ctx.conn, ctx.neighborhood, "render_call",
                ctx.cfg.cost_render_call, row["id"],
            )
        except (PipelineError, OSError) as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "render", str(e), prospect_id=row["id"]
            )
            continue

        attempt = (row["render_attempts"] or 0) + 1
        renders_dir = ctx.out / "renders"
        renders_dir.mkdir(parents=True, exist_ok=True)
        render_path = renders_dir / f"{row['account']}_a{attempt}.png"
        render_path.write_bytes(after)
        update_prospect(
            ctx.conn,
            row["id"],
            render_image=str(render_path),
            render_attempts=attempt,
        )
        advance(ctx.conn, row, "rendered", f"attempt_{attempt}")
        changed += 1
    ctx.conn.commit()
    return changed


def run_qa(ctx: Ctx) -> int:
    changed = 0
    for row in rows_in_status(ctx.conn, ctx.neighborhood, "rendered"):
        try:
            before = Path(row["before_image"]).read_bytes()
            after = Path(row["render_image"]).read_bytes()
            verdict = ctx.vision.judge_render(before, after, account=row["account"])
            costs.record(
                ctx.conn, ctx.neighborhood, "judge_call",
                ctx.cfg.cost_judge_call, row["id"],
            )
        except (PipelineError, OSError) as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "qa", str(e), prospect_id=row["id"]
            )
            continue

        decision = judge_decision(
            verdict, row["render_attempts"] or 0, ctx.cfg.max_render_attempts
        )
        notes = (verdict.get("notes") or "")[:500]
        update_prospect(ctx.conn, row["id"], judge_notes=notes)
        reason = decision.reason
        if decision.action == "dropped" and notes:
            reason = f"{decision.reason}: {notes[:160]}"
        advance(ctx.conn, row, decision.action, reason)
        changed += 1
    ctx.conn.commit()
    return changed
