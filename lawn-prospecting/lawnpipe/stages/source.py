"""Phase 1 — HCAD parcel ingest.

Reads a delimited extract (HCAD real_acct-style headers or a generic CSV),
keeps single-family residential rows, and inserts them as `sourced`
prospects. Idempotent: re-ingesting the same file inserts nothing new.

Real HCAD extracts have no lat/lon; live mode backfills the street-facing
point from Street View metadata during the imagery stage. Fixture/demo CSVs
may carry lat/lon columns directly.
"""

from __future__ import annotations

import csv
from pathlib import Path

from ..db import insert_prospect
from ..pipeline import Ctx

COLUMN_ALIASES = {
    "account": ("acct", "account", "account_number"),
    "address": ("site_addr_1", "address", "situs_address", "site_address"),
    "city": ("site_addr_2", "city"),
    "zip": ("site_addr_3", "zip", "zipcode"),
    "owner_name": ("mailto", "owner_name", "owner"),
    "lot_sqft": ("land_ar", "lot_sqft", "land_sqft", "land_area"),
    "building_sqft": ("bld_ar", "building_sqft", "im_sq_ft", "building_area"),
    "land_use_code": ("state_class", "land_use_code", "land_use", "class"),
    "lat": ("lat", "latitude"),
    "lon": ("lon", "lng", "longitude"),
}


def _sniff_delimiter(header_line: str) -> str:
    for delim in ("\t", "|", ","):
        if delim in header_line:
            return delim
    return ","


def _resolve_columns(fieldnames: list[str]) -> dict[str, str]:
    lower = {name.lower().strip(): name for name in fieldnames}
    resolved = {}
    for target, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in lower:
                resolved[target] = lower[alias]
                break
    return resolved


def _num(raw: str | None) -> float | None:
    if raw is None:
        return None
    raw = raw.strip().replace(",", "")
    if not raw:
        return None
    try:
        return float(raw)
    except ValueError:
        return None


def ingest_csv(ctx: Ctx, csv_path: Path) -> dict:
    """Returns {'inserted': n, 'filtered_non_sfr': n, 'skipped': n}."""
    with open(csv_path, newline="", encoding="utf-8-sig") as fh:
        first = fh.readline()
        fh.seek(0)
        reader = csv.DictReader(fh, delimiter=_sniff_delimiter(first))
        cols = _resolve_columns(reader.fieldnames or [])
        if "account" not in cols or "address" not in cols:
            raise ValueError(
                f"could not find account/address columns in {csv_path.name}; "
                f"headers = {reader.fieldnames}"
            )

        inserted = filtered = skipped = 0
        for row in reader:
            account = (row.get(cols["account"]) or "").strip()
            address = (row.get(cols["address"]) or "").strip()
            if not account or not address:
                skipped += 1
                continue

            land_use = ""
            if "land_use_code" in cols:
                land_use = (row.get(cols["land_use_code"]) or "").strip().upper()
            if land_use and land_use not in ctx.cfg.sfr_codes:
                filtered += 1
                continue

            city = (row.get(cols["city"], "") or "").strip() if "city" in cols else ""
            zipc = (row.get(cols["zip"], "") or "").strip() if "zip" in cols else ""
            full_address = ", ".join(p for p in (address, city, zipc) if p)

            parcel = {
                "account": account,
                "address": full_address,
                "owner_name": (row.get(cols["owner_name"], "") or "").strip()
                if "owner_name" in cols
                else None,
                "lot_sqft": _num(row.get(cols["lot_sqft"])) if "lot_sqft" in cols else None,
                "building_sqft": _num(row.get(cols["building_sqft"]))
                if "building_sqft" in cols
                else None,
                "land_use_code": land_use or None,
                "lat": _num(row.get(cols["lat"])) if "lat" in cols else None,
                "lon": _num(row.get(cols["lon"])) if "lon" in cols else None,
            }
            if insert_prospect(ctx.conn, ctx.neighborhood, parcel):
                inserted += 1
            else:
                skipped += 1

    ctx.conn.commit()
    return {"inserted": inserted, "filtered_non_sfr": filtered, "skipped": skipped}
