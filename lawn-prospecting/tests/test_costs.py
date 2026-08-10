from lawnpipe import costs
from lawnpipe.db import connect, insert_prospect


def test_ledger_micro_usd_and_totals(tmp_path):
    conn = connect(tmp_path / "c.db")
    insert_prospect(conn, "n", {"account": "A", "address": "1 St"})
    pid = conn.execute("SELECT id FROM prospects").fetchone()["id"]

    costs.record(conn, "n", "score_call", 0.02, pid)
    costs.record(conn, "n", "score_call", 0.02, pid)
    costs.record(conn, "n", "render_call", 0.04, pid)
    costs.record(conn, "n", "free_thing", 0.0, pid)  # zero -> not recorded

    stored = conn.execute(
        "SELECT item, amount_microusd FROM costs ORDER BY id"
    ).fetchall()
    assert [(r["item"], r["amount_microusd"]) for r in stored] == [
        ("score_call", 20000),
        ("score_call", 20000),
        ("render_call", 40000),
    ]

    ledger = costs.totals(conn, "n")
    assert ledger["by_item"] == {"score_call": 0.04, "render_call": 0.04}
    assert ledger["total_usd"] == 0.08
    assert ledger["packaged_count"] == 0
    assert ledger["unit_cost_usd"] is None
