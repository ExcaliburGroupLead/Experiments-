"""Full pipeline run in mock mode against the sample neighborhood.

The fixtures are engineered so every gate fires; this test pins the exact
final state of all 12 parcels, the artifacts on disk, the cost ledger, and
idempotency of a second nightly run.
"""

import json
from pathlib import Path

from lawnpipe.pipeline import run_all
from lawnpipe.stages import source

from conftest import ROOT

EXPECTED_STATUS = {
    "ACCT0001": "packaged",           # clean SV score -> captured -> shipped
    "ACCT0002": "dropped",            # Gate A: pristine
    "ACCT0003": "dropped",            # Gate A: for-sale sign
    "ACCT0004": "dropped",            # Gate A: no visible lawn
    "ACCT0006": "packaged",           # Gate B stale -> fresh capture -> shipped
    "ACCT0007": "dropped",            # stale + not promising
    "ACCT0008": "dropped",            # below qualify threshold
    "ACCT0009": "packaged",           # Gate D regen once, then ship
    "ACCT0010": "dropped",            # Gate D regen budget exhausted
    "ACCT0011": "capture_required",   # no SV imagery; truck never drove by
    "ACCT0012": "dropped",            # low scorer confidence
}

EXPECTED_DROP_PREFIX = {
    "ACCT0002": "pristine",
    "ACCT0003": "for_sale_sign",
    "ACCT0004": "no_visible_lawn",
    "ACCT0007": "stale_not_promising",
    "ACCT0008": "below_threshold",
    "ACCT0010": "render_qa_failed",
    "ACCT0012": "low_confidence",
}


def _statuses(ctx):
    return {
        r["account"]: r["status"]
        for r in ctx.conn.execute(
            "SELECT account, status FROM prospects WHERE neighborhood='sample'"
        )
    }


def test_full_mock_run(ctx):
    result = source.ingest_csv(ctx, ROOT / "examples" / "hcad_sample.csv")
    assert result["inserted"] == 11
    assert result["filtered_non_sfr"] == 1  # ACCT0005, C1 commercial

    changed = run_all(ctx)
    assert changed["capture_ingest"] == 4  # 0001, 0006, 0009, 0010

    statuses = _statuses(ctx)
    assert statuses == EXPECTED_STATUS
    assert "ACCT0005" not in statuses

    drops = {
        r["account"]: r["drop_reason"]
        for r in ctx.conn.execute(
            "SELECT account, drop_reason FROM prospects WHERE status='dropped'"
        )
    }
    for account, prefix in EXPECTED_DROP_PREFIX.items():
        assert drops[account].startswith(prefix), (account, drops[account])

    # --- artifacts -----------------------------------------------------------
    packaged = ctx.conn.execute(
        "SELECT * FROM prospects WHERE status='packaged' ORDER BY account"
    ).fetchall()
    assert len(packaged) == 3
    for row in packaged:
        assert row["before_image"] and Path(row["before_image"]).exists()
        assert row["render_image"] and Path(row["render_image"]).exists()
        artifact = Path(row["artifact_path"])
        assert artifact.exists() and artifact.suffix in (".html", ".pdf")
        html = (artifact.parent / f"{row['account']}.html").read_text()
        assert f"h={row['account']}" in html      # per-house QR tracking param
        assert "<svg" in html                     # QR rendered inline
        assert row["package_tier"] in ("Refresh", "Revive", "Full Resod")
        pitch = json.loads(row["pitch"])
        assert pitch["headline"] and pitch["cta"]

    by_account = {r["account"]: r for r in packaged}
    assert by_account["ACCT0001"]["package_tier"] == "Revive"    # 4400 sqft
    assert by_account["ACCT0009"]["package_tier"] == "Refresh"   # 2800 sqft
    assert by_account["ACCT0006"]["score_source"] == "fresh_capture"
    assert by_account["ACCT0009"]["render_attempts"] == 2        # one regen

    # --- capture_required journey logged end to end --------------------------
    hops = [
        (r["from_status"], r["to_status"])
        for r in ctx.conn.execute(
            "SELECT t.* FROM transitions t JOIN prospects p ON p.id = t.prospect_id"
            " WHERE p.account='ACCT0006' ORDER BY t.id"
        )
    ]
    assert hops == [
        ("sourced", "capture_required"),
        ("capture_required", "captured"),
        ("captured", "scored"),
        ("scored", "qualified"),
        ("qualified", "captured"),
        ("captured", "rendered"),
        ("rendered", "qa_passed"),
        ("qa_passed", "packaged"),
    ]

    # --- route sheet: only the still-queued house remains ---------------------
    sheet = (ctx.out / "route_sheet.csv").read_text()
    assert "ACCT0011" in sheet
    assert "ACCT0001" not in sheet

    # --- operator dashboard ----------------------------------------------------
    dash = (ctx.out / "dashboard.html").read_text()
    assert "1221 CANOPY LN" in dash  # the remaining drive stop...
    assert "destination=29.762,-95.37" in dash  # ...with a navigation deep link
    assert dash.count("open hanger") == 3  # print queue entries
    assert "captures/ACCT0001.png" in dash  # relative thumbnail paths
    assert "per packaged house" in dash
    assert "3 ready to print" in dash

    # --- exceptions: ACCT0006 sanity check quarantined + digested -------------
    exceptions = ctx.conn.execute(
        "SELECT e.*, p.account FROM exceptions e"
        " LEFT JOIN prospects p ON p.id=e.prospect_id"
    ).fetchall()
    sanity = [e for e in exceptions if e["account"] == "ACCT0006"]
    assert sanity and "sanity" in sanity[0]["error"]
    assert all(e["digested"] == 1 for e in exceptions)

    # --- digest + cost ledger --------------------------------------------------
    digests = sorted(ctx.out.glob("digest_*.md"))
    assert digests
    digest_text = digests[-1].read_text()
    assert "unit cost" in digest_text
    assert "ACCT0006" in digest_text  # exception summary names the house

    from lawnpipe import costs

    ledger = costs.totals(ctx.conn, "sample")
    assert ledger["packaged_count"] == 3
    assert ledger["unit_cost_usd"] is not None and ledger["unit_cost_usd"] > 0
    items = ledger["by_item"]
    assert items["streetview_image"] > 0
    assert items["score_call"] > items["streetview_image"]  # 11 scores vs 10 images
    assert items["render_call"] == round(7 * 0.04, 4)       # 1+1+2+3 renders
    assert items["judge_call"] == round(7 * 0.015, 4)
    assert items["print_unit"] == round(3 * 0.50, 4)

    # --- second nightly run is a no-op (idempotent, session not re-ingested) --
    changed2 = run_all(ctx)
    assert changed2["imagery"] == 0
    assert changed2["sv_scoring"] == 0
    assert changed2["capture_ingest"] == 0
    assert changed2["advance_loop"] == 0
    assert _statuses(ctx) == EXPECTED_STATUS
    misses = ctx.conn.execute(
        "SELECT capture_misses FROM prospects WHERE account='ACCT0011'"
    ).fetchone()[0]
    assert misses == 0  # truck never came near: queued, not penalized


def test_cli_default_run_smoke(cfg, capsys):
    """`python run.py --neighborhood X` (no subcommand) must work."""
    from lawnpipe.cli import main

    code = main(["--neighborhood", "smoke"])
    assert code == 0
    out = capsys.readouterr().out
    assert "[run] smoke" in out
