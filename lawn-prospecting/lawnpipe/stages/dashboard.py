"""Operator dashboard — the business-facing front end.

A single static, phone-friendly HTML page regenerated on every run and
written next to the digest: funnel counts, the drive route with one-tap
Google Maps navigation per stop, the print queue with before/after
thumbnails, the cost ledger, and recent exceptions.

Deliberately serverless: it's just another file the pipeline emits, so the
owner can read it from a synced folder or any static host, and the crew
only ever needs the route section on their phone. Asset links (thumbnails,
hanger PDFs) are relative, so the whole out/<neighborhood>/ folder travels
as a unit.
"""

from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import quote_plus

from jinja2 import Environment, FileSystemLoader, select_autoescape

from .. import costs as costs_mod
from ..db import loads_maybe
from ..pipeline import Ctx
from ..state import STATES

_env = Environment(
    loader=FileSystemLoader(Path(__file__).resolve().parent.parent / "templates"),
    autoescape=select_autoescape(["html"]),
)

# pipeline-ordered funnel with display colors (chips on the dashboard)
STATUS_STYLE = {
    "sourced": "#8a94a6",
    "capture_required": "#b98a1c",
    "scored": "#7c86b8",
    "qualified": "#3d7ea6",
    "captured": "#5b8a72",
    "rendered": "#4f7d4f",
    "qa_passed": "#3c6e3c",
    "packaged": "#274427",
    "printed": "#1b2e1b",
    "dropped": "#a05252",
}


def maps_link(row) -> str:
    """One-tap navigation for a route stop: lat/lon when we have it (the
    parcel-authoritative point), otherwise an address search."""
    if row["lat"] is not None and row["lon"] is not None:
        return (
            "https://www.google.com/maps/dir/?api=1&destination="
            f"{row['lat']},{row['lon']}"
        )
    return "https://www.google.com/maps/search/?api=1&query=" + quote_plus(
        row["address"]
    )


def _rel(path_str: str | None, out_dir: Path) -> str | None:
    if not path_str:
        return None
    return os.path.relpath(path_str, out_dir)


def run(ctx: Ctx) -> Path:
    from . import capture  # avoids a cycle at import time

    conn = ctx.conn
    counts = {
        r["status"]: r["n"]
        for r in conn.execute(
            "SELECT status, COUNT(*) AS n FROM prospects WHERE neighborhood = ?"
            " GROUP BY status",
            (ctx.neighborhood,),
        )
    }
    funnel = [
        {"status": s, "n": counts.get(s, 0), "color": STATUS_STYLE[s]}
        for s in STATES
        if counts.get(s, 0)
    ]
    total = sum(counts.values())

    drops = conn.execute(
        "SELECT drop_reason, COUNT(*) AS n FROM prospects"
        " WHERE neighborhood = ? AND status = 'dropped'"
        " GROUP BY drop_reason ORDER BY n DESC",
        (ctx.neighborhood,),
    ).fetchall()

    route = [
        {
            "stop": i,
            "account": r["account"],
            "address": r["address"],
            "status": r["status"],
            "color": STATUS_STYLE[r["status"]],
            "score": r["score"],
            "issues": [x.replace("_", " ") for x in loads_maybe(r["issues"], [])],
            "nav": maps_link(r),
        }
        for i, r in enumerate(capture.route_targets(ctx), 1)
    ]

    queue = []
    for r in conn.execute(
        "SELECT * FROM prospects WHERE neighborhood = ? AND status = 'packaged'"
        " ORDER BY account",
        (ctx.neighborhood,),
    ):
        pitch = loads_maybe(r["pitch"], {})
        queue.append(
            {
                "account": r["account"],
                "address": r["address"],
                "tier": r["package_tier"],
                "price_cents": r["price_cents"] or 0,
                "headline": pitch.get("headline", ""),
                "before": _rel(r["before_image"], ctx.out),
                "after": _rel(r["render_image"], ctx.out),
                "artifact": _rel(r["artifact_path"], ctx.out),
            }
        )

    exceptions = conn.execute(
        "SELECT e.stage, e.error, e.at, p.account FROM exceptions e"
        " LEFT JOIN prospects p ON p.id = e.prospect_id"
        " WHERE e.neighborhood = ? ORDER BY e.at DESC, e.id DESC LIMIT 10",
        (ctx.neighborhood,),
    ).fetchall()
    new_exceptions = conn.execute(
        "SELECT COUNT(*) FROM exceptions WHERE neighborhood = ? AND digested = 0",
        (ctx.neighborhood,),
    ).fetchone()[0]

    digests = sorted(ctx.out.glob("digest_*.md"))
    ledger = costs_mod.totals(conn, ctx.neighborhood)

    html = _env.get_template("dashboard.html.j2").render(
        neighborhood=ctx.neighborhood,
        generated_at=ctx.now().strftime("%Y-%m-%d %H:%M UTC"),
        mode=ctx.cfg.mode,
        total=total,
        funnel=funnel,
        drops=drops,
        route=route,
        queue=queue,
        printed=counts.get("printed", 0),
        exceptions=exceptions,
        new_exceptions=new_exceptions,
        latest_digest=digests[-1].name if digests else None,
        ledger=ledger,
    )
    path = ctx.out / "dashboard.html"
    path.write_text(html)
    return path
