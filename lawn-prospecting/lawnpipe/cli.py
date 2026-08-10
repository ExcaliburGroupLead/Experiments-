"""Command-line interface.

The hands-off entrypoint is `python run.py --neighborhood <name>` (bare
options default to the `run` command, which is what the nightly cron calls).
Everything else is an operator tool.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .config import Config
from .db import loads_maybe
from .pipeline import build_ctx, run_all
from . import costs as costs_mod

COMMANDS = (
    "run",
    "ingest-parcels",
    "ingest-capture",
    "route-sheet",
    "status",
    "digest",
    "dashboard",
    "costs",
    "mark-printed",
)


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="run.py",
        description="Lawn prospecting pipeline: parcels in, door hangers out.",
    )
    sub = parser.add_subparsers(dest="command")

    def common(p: argparse.ArgumentParser, needs_neighborhood: bool = True):
        p.add_argument("--neighborhood", "-n", required=needs_neighborhood,
                       help="neighborhood name (namespaces everything)")
        mode = p.add_mutually_exclusive_group()
        mode.add_argument("--mock", action="store_true",
                          help="force deterministic mock adapters (no network)")
        mode.add_argument("--live", action="store_true",
                          help="force live APIs (requires keys)")
        p.add_argument("--db", help="override SQLite path")
        p.add_argument("--out", help="override output directory")

    p_run = sub.add_parser("run", help="advance every prospect as far as possible")
    common(p_run)
    p_run.add_argument("--csv", help="also ingest this HCAD extract first")

    p_ing = sub.add_parser("ingest-parcels", help="load an HCAD extract")
    common(p_ing)
    p_ing.add_argument("--csv", required=True)

    p_cap = sub.add_parser("ingest-capture",
                           help="process one capture session directory")
    common(p_cap)
    p_cap.add_argument("--session", required=True,
                       help="directory containing track.csv|track.gpx and frames")

    for name, help_text in (
        ("route-sheet", "write the drive route sheet"),
        ("status", "print pipeline counts"),
        ("digest", "write the daily digest"),
        ("dashboard", "write the operator dashboard page"),
        ("costs", "print the cost ledger"),
        ("mark-printed", "mark all packaged prospects as printed"),
    ):
        common(sub.add_parser(name, help=help_text))

    return parser


def _make_ctx(args):
    mode = "mock" if args.mock else "live" if args.live else None
    cfg = Config.load(mode_override=mode)
    if args.db:
        cfg.db_path = Path(args.db)
    if args.out:
        cfg.out_dir = Path(args.out)
    if cfg.mode == "mock":
        print("[mode] mock adapters (deterministic, no network)")
    return build_ctx(cfg, args.neighborhood)


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv and argv[0].startswith("-"):
        argv.insert(0, "run")  # `python run.py --neighborhood X` == `run`
    parser = _build_parser()
    args = parser.parse_args(argv)
    if not args.command:
        parser.print_help()
        return 2

    ctx = _make_ctx(args)

    if args.command == "ingest-parcels" or (args.command == "run" and args.csv):
        from .stages import source

        result = source.ingest_csv(ctx, Path(args.csv))
        print(
            f"[ingest] {result['inserted']} inserted, "
            f"{result['filtered_non_sfr']} filtered (non-SFR), "
            f"{result['skipped']} skipped"
        )
        if args.command == "ingest-parcels":
            return 0

    if args.command == "run":
        changed = run_all(ctx)
        print(f"[run] {ctx.neighborhood}: {changed}")
        _print_status(ctx)
        digest = sorted((ctx.out).glob("digest_*.md"))
        if digest:
            print(f"[digest] {digest[-1]}")
        print(f"[dashboard] {ctx.out / 'dashboard.html'}")
        return 0

    if args.command == "ingest-capture":
        from .stages import capture

        session_dir = Path(args.session)
        track = next(
            (session_dir / n for n in ("track.csv", "track.gpx")
             if (session_dir / n).exists()),
            None,
        )
        if track is None:
            print(f"error: no track.csv/track.gpx in {session_dir}", file=sys.stderr)
            return 1
        n = capture.ingest_session(ctx, session_dir, track)
        ctx.conn.commit()
        print(f"[capture] {n} prospects captured from {session_dir.name}")
        return 0

    if args.command == "route-sheet":
        from .stages import capture

        n = capture.write_route_sheet(ctx)
        print(f"[route-sheet] {n} stops -> {ctx.out / 'route_sheet.csv'}")
        return 0

    if args.command == "status":
        _print_status(ctx)
        return 0

    if args.command == "digest":
        from .stages import digest as digest_stage

        path = digest_stage.run(ctx)
        print(f"[digest] {path}")
        return 0

    if args.command == "dashboard":
        from .stages import dashboard as dashboard_stage

        path = dashboard_stage.run(ctx)
        print(f"[dashboard] {path}")
        return 0

    if args.command == "costs":
        ledger = costs_mod.totals(ctx.conn, ctx.neighborhood)
        for item, usd in ledger["by_item"].items():
            print(f"{item:>22}: ${usd:.2f}")
        print(f"{'total':>22}: ${ledger['total_usd']:.2f}")
        if ledger["unit_cost_usd"] is not None:
            print(
                f"{'unit cost':>22}: ${ledger['unit_cost_usd']:.2f}"
                f" across {ledger['packaged_count']} packaged"
            )
        return 0

    if args.command == "mark-printed":
        from .db import rows_in_status
        from .state import advance

        rows = rows_in_status(ctx.conn, ctx.neighborhood, "packaged")
        for row in rows:
            advance(ctx.conn, row, "printed", "operator_marked")
        ctx.conn.commit()
        print(f"[printed] {len(rows)} prospects marked printed")
        return 0

    parser.error(f"unknown command {args.command}")
    return 2


def _print_status(ctx) -> None:
    rows = ctx.conn.execute(
        "SELECT status, COUNT(*) AS n FROM prospects WHERE neighborhood = ?"
        " GROUP BY status ORDER BY n DESC",
        (ctx.neighborhood,),
    ).fetchall()
    if not rows:
        print("[status] no prospects — ingest an HCAD extract first")
        return
    print(f"[status] {ctx.neighborhood}:")
    for row in rows:
        print(f"  {row['status']:>17}: {row['n']}")
    drops = ctx.conn.execute(
        "SELECT drop_reason, COUNT(*) AS n FROM prospects"
        " WHERE neighborhood = ? AND status = 'dropped'"
        " GROUP BY drop_reason ORDER BY n DESC LIMIT 12",
        (ctx.neighborhood,),
    ).fetchall()
    if drops:
        print("  drops:")
        for row in drops:
            print(f"    {row['drop_reason']}: {row['n']}")
