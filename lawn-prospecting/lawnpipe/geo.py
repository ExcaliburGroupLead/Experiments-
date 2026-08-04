"""GPS track parsing and frame-to-parcel matching for the capture loop."""

from __future__ import annotations

import bisect
import csv
import math
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

EARTH_R_M = 6_371_000.0


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_R_M * math.asin(math.sqrt(a))


@dataclass
class TrackPoint:
    ts: float  # epoch seconds
    lat: float
    lon: float


def _parse_ts(raw: str) -> float:
    raw = raw.strip()
    try:
        return float(raw)
    except ValueError:
        pass
    # ISO-8601, tolerate trailing Z
    dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.timestamp()


def parse_track_csv(path: Path) -> list[TrackPoint]:
    points: list[TrackPoint] = []
    with open(path, newline="") as fh:
        for row in csv.DictReader(fh):
            try:
                points.append(
                    TrackPoint(
                        ts=_parse_ts(row["timestamp"]),
                        lat=float(row["lat"]),
                        lon=float(row["lon"]),
                    )
                )
            except (KeyError, ValueError):
                continue
    points.sort(key=lambda p: p.ts)
    return points


def parse_track_gpx(path: Path) -> list[TrackPoint]:
    points: list[TrackPoint] = []
    root = ET.parse(path).getroot()
    for trkpt in root.iter():
        if not trkpt.tag.endswith("trkpt"):
            continue
        try:
            lat = float(trkpt.attrib["lat"])
            lon = float(trkpt.attrib["lon"])
        except (KeyError, ValueError):
            continue
        ts = None
        for child in trkpt:
            if child.tag.endswith("time") and child.text:
                try:
                    ts = _parse_ts(child.text)
                except ValueError:
                    ts = None
                break
        if ts is not None:
            points.append(TrackPoint(ts=ts, lat=lat, lon=lon))
    points.sort(key=lambda p: p.ts)
    return points


def parse_track(path: Path) -> list[TrackPoint]:
    if path.suffix.lower() == ".gpx":
        return parse_track_gpx(path)
    return parse_track_csv(path)


@dataclass
class Frame:
    ts: float
    path: Path


def load_frames(session_dir: Path) -> list[Frame]:
    """Frames come from a `frames/` dir (files named `<epoch>.<ext>`) or a
    `frames.csv` manifest with `timestamp,path` (paths relative to the session
    dir)."""
    manifest = session_dir / "frames.csv"
    frames: list[Frame] = []
    if manifest.exists():
        with open(manifest, newline="") as fh:
            for row in csv.DictReader(fh):
                try:
                    frames.append(
                        Frame(
                            ts=_parse_ts(row["timestamp"]),
                            path=(session_dir / row["path"]).resolve(),
                        )
                    )
                except (KeyError, ValueError):
                    continue
    else:
        frames_dir = session_dir / "frames"
        if frames_dir.is_dir():
            for f in frames_dir.iterdir():
                if f.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                    continue
                try:
                    frames.append(Frame(ts=_parse_ts(f.stem), path=f.resolve()))
                except ValueError:
                    continue
    frames.sort(key=lambda f: f.ts)
    return frames


def interpolate_position(
    track: list[TrackPoint], ts: float, edge_tolerance_s: float
) -> tuple[float, float] | None:
    """Truck position at `ts`, linearly interpolated along the (time-sorted)
    track. Timestamps up to `edge_tolerance_s` outside the track's span clamp
    to the nearest end; anything further is unknown (None)."""
    if not track:
        return None
    if ts <= track[0].ts:
        return (track[0].lat, track[0].lon) if track[0].ts - ts <= edge_tolerance_s else None
    if ts >= track[-1].ts:
        return (track[-1].lat, track[-1].lon) if ts - track[-1].ts <= edge_tolerance_s else None
    idx = bisect.bisect_left([p.ts for p in track], ts)
    a, b = track[idx - 1], track[idx]
    span = b.ts - a.ts
    frac = (ts - a.ts) / span if span > 0 else 0.0
    return (a.lat + (b.lat - a.lat) * frac, a.lon + (b.lon - a.lon) * frac)


def candidate_frames(
    parcel_lat: float,
    parcel_lon: float,
    track: list[TrackPoint],
    frames: list[Frame],
    radius_m: float,
    time_tolerance_s: float,
    max_candidates: int = 5,
) -> list[tuple[Frame, float]]:
    """Frames shot while the truck was within `radius_m` of the parcel,
    nearest-first as (frame, distance_m). Each frame's shooting position is
    interpolated from the GPS track at the frame's timestamp;
    `time_tolerance_s` bounds how far a frame may fall outside the track's
    time span before it is unusable."""
    if not track or not frames:
        return []
    hits: list[tuple[Frame, float]] = []
    for frame in frames:
        pos = interpolate_position(track, frame.ts, time_tolerance_s)
        if pos is None:
            continue
        dist = haversine_m(parcel_lat, parcel_lon, pos[0], pos[1])
        if dist <= radius_m:
            hits.append((frame, dist))
    hits.sort(key=lambda t: t[1])
    return hits[:max_candidates]
