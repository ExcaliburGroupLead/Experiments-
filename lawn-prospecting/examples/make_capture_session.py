#!/usr/bin/env python3
"""Regenerate the committed sample capture session (track + frames).

Simulates one 70-second drive down Verdant St: GPS points every second,
"360-cam" frames every two seconds (tiny solid-color PNGs standing in for
extracted video frames). The route passes every Verdant St parcel and skips
ACCT0011 on Canopy Ln, so the sample run demonstrates both a Gate C match
and a still-queued capture target.

Deterministic on purpose — running it twice produces identical bytes.
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from lawnpipe.png import color_for, solid_png  # noqa: E402

BASE_EPOCH = 1_750_000_000
LAT = 29.7520
LON_START = -95.3610
LON_STEP = 0.0001  # per second, ~9.6 m/s at this latitude
SECONDS = 70


def write_session(dest: Path) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    track_lines = ["timestamp,lat,lon"]
    for t in range(SECONDS + 1):
        track_lines.append(
            f"{BASE_EPOCH + t},{LAT:.6f},{LON_START + LON_STEP * t:.6f}"
        )
    (dest / "track.csv").write_text("\n".join(track_lines) + "\n")

    frames_dir = dest / "frames"
    frames_dir.mkdir(exist_ok=True)
    for t in range(0, SECONDS + 1, 2):
        ts = BASE_EPOCH + t
        (frames_dir / f"{ts}.png").write_bytes(solid_png(color_for(f"frame:{ts}")))


if __name__ == "__main__":
    session = ROOT / "examples" / "capture_inbox" / "sample" / "session-001"
    write_session(session)
    n = len(list((session / "frames").iterdir()))
    print(f"wrote {session} ({n} frames)")
