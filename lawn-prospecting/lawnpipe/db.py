"""SQLite storage: one row per parcel, plus transitions / costs / exceptions.

Timestamps are UTC ISO-8601. Money is integer minor units: package prices in
cents, ledger amounts in micro-USD (see costs.py). JSON-ish fields (issues,
sv_flags, pitch) are stored as JSON text.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS prospects (
  id INTEGER PRIMARY KEY,
  neighborhood TEXT NOT NULL,
  account TEXT NOT NULL,
  address TEXT NOT NULL,
  owner_name TEXT,
  lat REAL, lon REAL,
  lot_sqft REAL, building_sqft REAL,
  land_use_code TEXT,
  status TEXT NOT NULL DEFAULT 'sourced',
  drop_reason TEXT,

  sv_capture_date TEXT,
  sv_flags TEXT,
  sv_image_path TEXT,

  score REAL, confidence REAL,
  issues TEXT,
  season TEXT,
  score_source TEXT,
  scorer_notes TEXT,
  front_lawn_sqft_estimate REAL,

  before_image TEXT,
  capture_session TEXT,
  capture_misses INTEGER NOT NULL DEFAULT 0,

  render_image TEXT,
  render_attempts INTEGER NOT NULL DEFAULT 0,
  judge_notes TEXT,

  lawn_sqft REAL,
  package_tier TEXT,
  price_cents INTEGER,
  pitch TEXT,
  artifact_path TEXT,

  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(neighborhood, account)
);

CREATE TABLE IF NOT EXISTS transitions (
  id INTEGER PRIMARY KEY,
  prospect_id INTEGER NOT NULL REFERENCES prospects(id),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  reason TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS costs (
  id INTEGER PRIMARY KEY,
  prospect_id INTEGER REFERENCES prospects(id),
  neighborhood TEXT NOT NULL,
  item TEXT NOT NULL,
  amount_microusd INTEGER NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exceptions (
  id INTEGER PRIMARY KEY,
  prospect_id INTEGER REFERENCES prospects(id),
  neighborhood TEXT NOT NULL,
  stage TEXT NOT NULL,
  error TEXT NOT NULL,
  detail TEXT,
  at TEXT NOT NULL,
  digested INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS capture_sessions (
  id INTEGER PRIMARY KEY,
  neighborhood TEXT NOT NULL,
  session_path TEXT NOT NULL,
  processed_at TEXT NOT NULL,
  UNIQUE(neighborhood, session_path)
);

CREATE INDEX IF NOT EXISTS idx_prospects_status
  ON prospects(neighborhood, status);
"""


def utcnow() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect(db_path: Path | str) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    return conn


def insert_prospect(conn: sqlite3.Connection, neighborhood: str, parcel: dict) -> bool:
    """Insert a parcel as a fresh prospect; returns False if it already exists."""
    now = utcnow()
    cur = conn.execute(
        """
        INSERT INTO prospects (neighborhood, account, address, owner_name, lat, lon,
                               lot_sqft, building_sqft, land_use_code, status,
                               created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'sourced', ?, ?)
        ON CONFLICT(neighborhood, account) DO NOTHING
        """,
        (
            neighborhood,
            parcel["account"],
            parcel["address"],
            parcel.get("owner_name"),
            parcel.get("lat"),
            parcel.get("lon"),
            parcel.get("lot_sqft"),
            parcel.get("building_sqft"),
            parcel.get("land_use_code"),
            now,
            now,
        ),
    )
    return cur.rowcount > 0


def update_prospect(conn: sqlite3.Connection, prospect_id: int, **fields) -> None:
    if not fields:
        return
    for key in ("issues", "sv_flags", "pitch"):
        if key in fields and not isinstance(fields[key], (str, type(None))):
            fields[key] = json.dumps(fields[key])
    fields["updated_at"] = utcnow()
    cols = ", ".join(f"{k} = ?" for k in fields)
    conn.execute(
        f"UPDATE prospects SET {cols} WHERE id = ?",
        (*fields.values(), prospect_id),
    )


def rows_in_status(
    conn: sqlite3.Connection, neighborhood: str, *statuses: str, extra_sql: str = ""
) -> list[sqlite3.Row]:
    marks = ",".join("?" for _ in statuses)
    return conn.execute(
        f"SELECT * FROM prospects WHERE neighborhood = ? AND status IN ({marks}) {extra_sql}"
        " ORDER BY account",
        (neighborhood, *statuses),
    ).fetchall()


def get_prospect(conn: sqlite3.Connection, prospect_id: int) -> sqlite3.Row:
    return conn.execute("SELECT * FROM prospects WHERE id = ?", (prospect_id,)).fetchone()


def record_exception(
    conn: sqlite3.Connection,
    neighborhood: str,
    stage: str,
    error: str,
    detail: str = "",
    prospect_id: int | None = None,
) -> None:
    conn.execute(
        "INSERT INTO exceptions (prospect_id, neighborhood, stage, error, detail, at)"
        " VALUES (?, ?, ?, ?, ?, ?)",
        (prospect_id, neighborhood, stage, error, detail[:2000], utcnow()),
    )


def loads_maybe(text: str | None, default):
    if not text:
        return default
    try:
        return json.loads(text)
    except (ValueError, TypeError):
        return default
