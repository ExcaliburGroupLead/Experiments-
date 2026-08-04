"""Phase 3 — fresh capture loop: route sheets out, drive footage in, Gate C.

A capture session is a directory dropped into
`capture_inbox/<neighborhood>/<session-name>/` containing:
    track.csv (timestamp,lat,lon) or track.gpx     GPS log of the drive
    frames/<epoch>.jpg|png  or  frames.csv         extracted frames

`run.py --neighborhood X` ingests any session not yet processed (tracked in
the capture_sessions table, so the inbox itself is never written to).

Gate C: frames shot within capture_radius_m of the parcel are candidates,
nearest first; the vision model picks the clearest view of the correct house
or none. Misses (drove past, no clean frame) count toward
max_capture_misses, then drop. Parcels the truck never came near stay queued
and remain on the route sheet.
"""

from __future__ import annotations

import csv
import shutil

from pathlib import Path

from .. import costs
from ..adapters import PipelineError
from ..db import loads_maybe, rows_in_status, record_exception, update_prospect, utcnow
from ..geo import candidate_frames, haversine_m, load_frames, parse_track
from ..pipeline import Ctx
from ..state import advance

CAPTURE_STATUSES = ("qualified", "capture_required")


def _targets(ctx: Ctx):
    return rows_in_status(
        ctx.conn,
        ctx.neighborhood,
        *CAPTURE_STATUSES,
        extra_sql="AND before_image IS NULL",
    )


def route_targets(ctx: Ctx) -> list:
    """Capture targets in drive order: greedy nearest-neighbor from the
    northernmost located parcel, unlocated parcels last. Shared by the CSV
    route sheet and the operator dashboard."""
    rows = [r for r in _targets(ctx)]
    located = [r for r in rows if r["lat"] is not None and r["lon"] is not None]
    unlocated = [r for r in rows if r["lat"] is None or r["lon"] is None]

    ordered = []
    remaining = list(located)
    if remaining:
        current = max(remaining, key=lambda r: r["lat"])
        remaining.remove(current)
        ordered.append(current)
        while remaining:
            nxt = min(
                remaining,
                key=lambda r: haversine_m(
                    ordered[-1]["lat"], ordered[-1]["lon"], r["lat"], r["lon"]
                ),
            )
            remaining.remove(nxt)
            ordered.append(nxt)
    ordered.extend(unlocated)
    return ordered


def write_route_sheet(ctx: Ctx) -> int:
    ordered = route_targets(ctx)
    if not ordered:
        return 0

    path = ctx.out / "route_sheet.csv"
    with open(path, "w", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            ["stop", "account", "address", "lat", "lon", "status", "score", "issues"]
        )
        for i, r in enumerate(ordered, 1):
            writer.writerow(
                [
                    i,
                    r["account"],
                    r["address"],
                    r["lat"],
                    r["lon"],
                    r["status"],
                    r["score"],
                    ";".join(loads_maybe(r["issues"], [])),
                ]
            )
    return len(ordered)


def ingest_inbox(ctx: Ctx) -> int:
    inbox = ctx.cfg.capture_inbox / ctx.neighborhood
    if not inbox.is_dir():
        return 0
    advanced = 0
    for session_dir in sorted(p for p in inbox.iterdir() if p.is_dir()):
        track_file = next(
            (session_dir / n for n in ("track.csv", "track.gpx")
             if (session_dir / n).exists()),
            None,
        )
        if track_file is None:
            continue
        already = ctx.conn.execute(
            "SELECT 1 FROM capture_sessions WHERE neighborhood = ? AND session_path = ?",
            (ctx.neighborhood, str(session_dir.resolve())),
        ).fetchone()
        if already:
            continue
        advanced += ingest_session(ctx, session_dir, track_file)
        ctx.conn.execute(
            "INSERT OR IGNORE INTO capture_sessions (neighborhood, session_path, processed_at)"
            " VALUES (?, ?, ?)",
            (ctx.neighborhood, str(session_dir.resolve()), utcnow()),
        )
        ctx.conn.commit()
    return advanced


def ingest_session(ctx: Ctx, session_dir: Path, track_file: Path) -> int:
    track = parse_track(track_file)
    frames = load_frames(session_dir)
    if not track or not frames:
        record_exception(
            ctx.conn,
            ctx.neighborhood,
            "capture",
            f"session {session_dir.name}: empty track or no frames",
        )
        return 0

    advanced = 0
    for row in _targets(ctx):
        if row["lat"] is None or row["lon"] is None:
            continue
        candidates = candidate_frames(
            row["lat"],
            row["lon"],
            track,
            frames,
            radius_m=ctx.cfg.capture_radius_m,
            time_tolerance_s=ctx.cfg.frame_time_tolerance_s,
        )
        if not candidates:
            continue  # truck never got close enough — stays on the route sheet

        try:
            frame_bytes = [c[0].path.read_bytes() for c in candidates]
            pick = ctx.vision.select_frame(
                frame_bytes, account=row["account"], address=row["address"]
            )
            costs.record(
                ctx.conn, ctx.neighborhood, "frame_select_call",
                ctx.cfg.cost_frame_select_call, row["id"],
            )
        except (PipelineError, OSError) as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "capture", str(e), prospect_id=row["id"]
            )
            continue

        chosen = int(pick.get("chosen_index", -1))
        if chosen < 0 or chosen >= len(candidates):
            misses = (row["capture_misses"] or 0) + 1
            update_prospect(ctx.conn, row["id"], capture_misses=misses)
            if misses >= ctx.cfg.max_capture_misses:
                advance(ctx.conn, row, "dropped", "no_clean_frame_after_drives")
            continue

        src = candidates[chosen][0].path
        dest_dir = ctx.out / "captures"
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / f"{row['account']}{src.suffix.lower()}"
        shutil.copyfile(src, dest)
        update_prospect(
            ctx.conn,
            row["id"],
            before_image=str(dest),
            capture_session=session_dir.name,
        )
        advance(ctx.conn, row, "captured", f"gate_c:{pick.get('reason', '')[:120]}")
        advanced += 1
    return advanced
