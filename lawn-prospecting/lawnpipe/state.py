"""Pipeline state machine.

sourced -> scored -> qualified -> captured -> rendered -> qa_passed
        -> packaged -> printed, with `capture_required` as the Gate B branch
(stale/missing imagery goes to fresh capture before it can qualify) and
`dropped` reachable from every non-terminal state.

`captured -> scored` covers the capture_required path (score from the fresh
frame); `rendered -> captured` is the Gate D regen loop.
"""

from __future__ import annotations

import sqlite3

from .db import update_prospect, utcnow

STATES = (
    "sourced",
    "capture_required",
    "scored",
    "qualified",
    "captured",
    "rendered",
    "qa_passed",
    "packaged",
    "printed",
    "dropped",
)

_FORWARD = {
    ("sourced", "scored"),
    ("sourced", "capture_required"),
    ("capture_required", "captured"),
    ("captured", "scored"),
    ("scored", "qualified"),
    ("qualified", "captured"),
    ("captured", "rendered"),
    ("rendered", "captured"),
    ("rendered", "qa_passed"),
    ("qa_passed", "packaged"),
    ("packaged", "printed"),
}
ALLOWED = _FORWARD | {
    (s, "dropped") for s in STATES if s not in ("dropped", "printed")
}


class IllegalTransition(Exception):
    pass


def advance(
    conn: sqlite3.Connection,
    prospect: sqlite3.Row | dict,
    to_status: str,
    reason: str = "",
) -> None:
    """Move a prospect to `to_status`, enforcing the machine and logging it."""
    from_status = prospect["status"]
    if to_status not in STATES:
        raise IllegalTransition(f"unknown state {to_status!r}")
    if (from_status, to_status) not in ALLOWED:
        raise IllegalTransition(f"{from_status} -> {to_status} is not allowed")

    fields: dict = {"status": to_status}
    if to_status == "dropped":
        fields["drop_reason"] = reason or "unspecified"
    update_prospect(conn, prospect["id"], **fields)
    conn.execute(
        "INSERT INTO transitions (prospect_id, from_status, to_status, reason, at)"
        " VALUES (?, ?, ?, ?, ?)",
        (prospect["id"], from_status, to_status, reason, utcnow()),
    )
