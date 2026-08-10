"""Per-house cost ledger.

Amounts are stored as integer micro-USD (1 USD = 1_000_000) so fractional
API-call costs never touch floats in storage.
"""

from __future__ import annotations

import sqlite3

from .db import utcnow

MICRO = 1_000_000


def record(
    conn: sqlite3.Connection,
    neighborhood: str,
    item: str,
    amount_usd: float,
    prospect_id: int | None = None,
) -> None:
    micro = round(amount_usd * MICRO)
    if micro == 0:
        return
    conn.execute(
        "INSERT INTO costs (prospect_id, neighborhood, item, amount_microusd, at)"
        " VALUES (?, ?, ?, ?, ?)",
        (prospect_id, neighborhood, item, micro, utcnow()),
    )


def totals(conn: sqlite3.Connection, neighborhood: str) -> dict:
    by_item = {
        row["item"]: row["total"] / MICRO
        for row in conn.execute(
            "SELECT item, SUM(amount_microusd) AS total FROM costs"
            " WHERE neighborhood = ? GROUP BY item ORDER BY item",
            (neighborhood,),
        )
    }
    total = sum(by_item.values())
    packaged = conn.execute(
        "SELECT COUNT(*) FROM prospects WHERE neighborhood = ?"
        " AND status IN ('packaged', 'printed')",
        (neighborhood,),
    ).fetchone()[0]
    return {
        "by_item": by_item,
        "total_usd": round(total, 4),
        "packaged_count": packaged,
        "unit_cost_usd": round(total / packaged, 4) if packaged else None,
    }
