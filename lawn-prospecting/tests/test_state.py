import pytest

from lawnpipe.db import connect, get_prospect, insert_prospect
from lawnpipe.state import ALLOWED, IllegalTransition, STATES, advance


def _fresh_prospect(conn):
    insert_prospect(
        conn,
        "n",
        {"account": "A1", "address": "1 Test St"},
    )
    return conn.execute("SELECT * FROM prospects WHERE account='A1'").fetchone()


def test_happy_path_transitions_are_logged(tmp_path):
    conn = connect(tmp_path / "t.db")
    row = _fresh_prospect(conn)
    path = ["scored", "qualified", "captured", "rendered", "qa_passed", "packaged", "printed"]
    for state in path:
        advance(conn, row, state, "test")
        row = get_prospect(conn, row["id"])
        assert row["status"] == state
    logged = [
        r["to_status"]
        for r in conn.execute("SELECT to_status FROM transitions ORDER BY id")
    ]
    assert logged == path


def test_capture_required_path(tmp_path):
    conn = connect(tmp_path / "t.db")
    row = _fresh_prospect(conn)
    for state in ["capture_required", "captured", "scored", "qualified", "captured"]:
        advance(conn, row, state)
        row = get_prospect(conn, row["id"])
    assert row["status"] == "captured"


def test_regen_loop_transition(tmp_path):
    conn = connect(tmp_path / "t.db")
    row = _fresh_prospect(conn)
    for state in ["scored", "qualified", "captured", "rendered", "captured"]:
        advance(conn, row, state)
        row = get_prospect(conn, row["id"])
    assert row["status"] == "captured"


def test_illegal_transition_raises(tmp_path):
    conn = connect(tmp_path / "t.db")
    row = _fresh_prospect(conn)
    with pytest.raises(IllegalTransition):
        advance(conn, row, "rendered")
    with pytest.raises(IllegalTransition):
        advance(conn, row, "not_a_state")


def test_every_nonterminal_state_can_drop_and_sets_reason(tmp_path):
    conn = connect(tmp_path / "t.db")
    for state in STATES:
        if state in ("dropped", "printed"):
            assert (state, "dropped") not in ALLOWED
            continue
        assert (state, "dropped") in ALLOWED
    row = _fresh_prospect(conn)
    advance(conn, row, "dropped", "because")
    row = get_prospect(conn, row["id"])
    assert row["status"] == "dropped"
    assert row["drop_reason"] == "because"


def test_printed_is_terminal(tmp_path):
    conn = connect(tmp_path / "t.db")
    row = _fresh_prospect(conn)
    for state in ["scored", "qualified", "captured", "rendered", "qa_passed", "packaged", "printed"]:
        advance(conn, row, state)
        row = get_prospect(conn, row["id"])
    with pytest.raises(IllegalTransition):
        advance(conn, row, "dropped")
