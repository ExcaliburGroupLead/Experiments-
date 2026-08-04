"""Gate E — exception quarantine + the daily digest.

The digest is the single thing a human reads: state counts, drop reasons,
cost ledger (with true unit cost), and a model-written summary of quarantined
exceptions. Written to out/<neighborhood>/digest_<date>.md.
"""

from __future__ import annotations

import json
from pathlib import Path

from .. import costs as costs_mod
from ..adapters import PipelineError
from ..pipeline import Ctx


def _status_counts(ctx: Ctx) -> list[tuple[str, int]]:
    return [
        (r["status"], r["n"])
        for r in ctx.conn.execute(
            "SELECT status, COUNT(*) AS n FROM prospects WHERE neighborhood = ?"
            " GROUP BY status ORDER BY n DESC",
            (ctx.neighborhood,),
        )
    ]


def _drop_reasons(ctx: Ctx) -> list[tuple[str, int]]:
    return [
        (r["drop_reason"], r["n"])
        for r in ctx.conn.execute(
            "SELECT drop_reason, COUNT(*) AS n FROM prospects"
            " WHERE neighborhood = ? AND status = 'dropped'"
            " GROUP BY drop_reason ORDER BY n DESC",
            (ctx.neighborhood,),
        )
    ]


def _pending_exceptions(ctx: Ctx) -> list[dict]:
    return [
        {
            "id": r["id"],
            "stage": r["stage"],
            "error": r["error"],
            "detail": r["detail"],
            "account": r["account"],
            "at": r["at"],
        }
        for r in ctx.conn.execute(
            "SELECT e.*, p.account FROM exceptions e"
            " LEFT JOIN prospects p ON p.id = e.prospect_id"
            " WHERE e.neighborhood = ? AND e.digested = 0 ORDER BY e.at",
            (ctx.neighborhood,),
        )
    ]


def run(ctx: Ctx) -> Path:
    date = ctx.now().date().isoformat()
    counts = _status_counts(ctx)
    drops = _drop_reasons(ctx)
    ledger = costs_mod.totals(ctx.conn, ctx.neighborhood)
    pending = _pending_exceptions(ctx)

    if pending:
        payload = json.dumps(pending, indent=1)
        try:
            summary = ctx.vision.summarize_exceptions(payload)
            costs_mod.record(
                ctx.conn, ctx.neighborhood, "digest_call", ctx.cfg.cost_digest_call
            )
        except PipelineError:
            summary = "\n".join(
                f"- [{e['stage']}] {e.get('account') or 'n/a'}: {e['error']}"
                for e in pending
            )
    else:
        summary = "- no new exceptions"

    status_lines = [f"- {status}: {n}" for status, n in counts] or ["- (no prospects)"]
    drop_lines = [f"- {reason}: {n}" for reason, n in drops] or ["- none"]
    lines = [
        f"# Digest — {ctx.neighborhood} — {date}",
        "",
        "## Pipeline",
        *status_lines,
        "",
        "## Drop reasons",
        *drop_lines,
        "",
        "## Costs",
        *(f"- {item}: ${usd:.2f}" for item, usd in ledger["by_item"].items()),
        f"- **total**: ${ledger['total_usd']:.2f}",
        f"- packaged: {ledger['packaged_count']}"
        + (
            f" -> unit cost ${ledger['unit_cost_usd']:.2f}/house"
            if ledger["unit_cost_usd"] is not None
            else ""
        ),
        "",
        f"## Exceptions ({len(pending)} new)",
        summary,
        "",
    ]

    if pending:
        ids = [e["id"] for e in pending]
        marks = ",".join("?" for _ in ids)
        ctx.conn.execute(
            f"UPDATE exceptions SET digested = 1 WHERE id IN ({marks})", ids
        )

    path = ctx.out / f"digest_{date}.md"
    path.write_text("\n".join(lines))
    ctx.conn.commit()
    return path
