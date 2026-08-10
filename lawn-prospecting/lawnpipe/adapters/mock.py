"""Deterministic, network-free adapters.

Behavior is driven by an optional profiles JSON (account -> profile) so the
sample neighborhood exercises every pipeline path; unknown accounts fall back
to hash-derived values. No randomness anywhere — same inputs, same run.

Profile fields (all optional):
  sv_missing: bool                  no Street View coverage
  sv_date_months_ago: int           age of SV imagery (staleness/Gate B)
  score, confidence, issues, kill_reason, obstructed,
  front_lawn_sqft_estimate, notes   scorer output for Street View imagery
  fresh: {score, confidence, ...}   scorer output for fresh-capture frames
  judge: ["regen", "ship", ...]     Gate D verdict per render attempt
  frame_choice: "best" | "none"     Gate C behavior
"""

from __future__ import annotations

import json
import zlib
from datetime import datetime, timezone
from pathlib import Path

from ..png import color_for, solid_png


def load_profiles(path: Path) -> dict:
    if path and Path(path).exists():
        return json.loads(Path(path).read_text())
    return {}


def _hash01(key: str) -> float:
    return (zlib.crc32(key.encode()) % 1000) / 1000.0


def _months_ago(months: int) -> str:
    now = datetime.now(timezone.utc)
    total = now.year * 12 + (now.month - 1) - months
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


class MockImagery:
    def __init__(self, profiles: dict):
        self.profiles = profiles

    def metadata(self, address: str, *, account: str) -> dict:
        p = self.profiles.get(account, {})
        if p.get("sv_missing"):
            return {"found": False, "capture_date": None, "lat": None, "lon": None}
        months = int(p.get("sv_date_months_ago", 3))
        return {
            "found": True,
            "capture_date": _months_ago(months),
            "lat": None,  # fixtures carry parcel lat/lon already
            "lon": None,
        }

    def image(self, address: str, *, account: str) -> bytes:
        return solid_png(color_for(f"sv:{account}"))


class MockVision:
    def __init__(self, profiles: dict):
        self.profiles = profiles
        self._judge_calls: dict[str, int] = {}

    def _score_dict(self, p: dict, fallback_key: str) -> dict:
        return {
            "score": float(p.get("score", round(1 + 9 * _hash01(fallback_key), 1))),
            "confidence": float(p.get("confidence", 0.8)),
            "issues": list(p.get("issues", ["weeds", "bare_patches"])),
            "kill_reason": p.get("kill_reason", "none"),
            "obstructed": bool(p.get("obstructed", False)),
            "front_lawn_sqft_estimate": float(p.get("front_lawn_sqft_estimate", 1200)),
            "notes": p.get("notes", "mock assessment"),
        }

    def score_image(self, image_bytes: bytes, *, account: str, address: str,
                    season: str, source: str) -> dict:
        p = self.profiles.get(account, {})
        if source.startswith("fresh") and "fresh" in p:
            merged = {**p, **p["fresh"]}
            return self._score_dict(merged, f"fresh:{account}")
        return self._score_dict(p, f"sv:{account}")

    def select_frame(self, frames: list[bytes], *, account: str, address: str) -> dict:
        p = self.profiles.get(account, {})
        if p.get("frame_choice", "best") == "none" or not frames:
            return {
                "chosen_index": -1,
                "house_visible": False,
                "confidence": 0.2,
                "reason": "mock: no usable frame",
            }
        return {
            "chosen_index": 0,
            "house_visible": True,
            "confidence": 0.9,
            "reason": "mock: nearest frame is clean",
        }

    def judge_render(self, before: bytes, after: bytes, *, account: str) -> dict:
        p = self.profiles.get(account, {})
        verdicts = p.get("judge", ["ship"])
        idx = self._judge_calls.get(account, 0)
        self._judge_calls[account] = idx + 1
        verdict = verdicts[min(idx, len(verdicts) - 1)]
        ok = verdict == "ship"
        return {
            "same_house": verdict != "drop",
            "structures_unchanged": ok or verdict == "regen",
            "vehicles_unchanged": ok or verdict == "regen",
            "realistic": ok,
            "verdict": verdict,
            "notes": f"mock judge verdict #{idx + 1}: {verdict}",
        }

    def write_copy(self, *, account: str, issues: list[str], tier: str,
                   price_display: str) -> dict:
        worst = (issues[0] if issues else "tired lawn").replace("_", " ")
        return {
            "headline": f"Those {worst} are fixable."[:48],
            "body": (
                f"We renovate yards like yours on this street. "
                f"{tier} package, {price_display}."
            )[:180],
            "cta": "Scan to book a free look"[:32],
        }

    def summarize_exceptions(self, exceptions_json: str) -> str:
        items = json.loads(exceptions_json)
        return "\n".join(
            f"- [{e['stage']}] {e.get('account') or 'n/a'}: {e['error']} — action: review"
            for e in items
        ) or "- no exceptions"


class MockRenderer:
    def __init__(self, profiles: dict):
        self.profiles = profiles
        self._calls: dict[str, int] = {}

    def render_after(self, before_bytes: bytes, prompt: str, *, account: str) -> bytes:
        n = self._calls.get(account, 0) + 1
        self._calls[account] = n
        return solid_png(color_for(f"render:{account}:{n}"))
