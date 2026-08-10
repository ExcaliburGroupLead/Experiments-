"""Environment-driven configuration.

Everything tunable lives here; `.env.example` documents each knob. Mode
resolution: explicit PIPELINE_MODE wins, otherwise live iff all three API
keys are present.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _f(name: str, default: float) -> float:
    raw = os.environ.get(name, "")
    try:
        return float(raw) if raw else default
    except ValueError:
        return default


def _i(name: str, default: int) -> int:
    raw = os.environ.get(name, "")
    try:
        return int(raw) if raw else default
    except ValueError:
        return default


def _s(name: str, default: str) -> str:
    return os.environ.get(name) or default


@dataclass
class Config:
    mode: str = "mock"  # "live" | "mock"

    # keys
    anthropic_api_key: str = ""
    gemini_api_key: str = ""
    google_maps_api_key: str = ""

    # models
    claude_model: str = "claude-opus-5"
    gemini_model: str = "gemini-2.5-flash-image"
    claude_fallbacks: bool = True

    # gates
    qualify_min_score: float = 6.0
    min_confidence: float = 0.55
    stale_months: int = 18
    max_render_attempts: int = 3
    max_capture_misses: int = 2
    capture_radius_m: float = 35.0
    frame_time_tolerance_s: float = 3.0
    # months (1-12) treated as warm-season dormancy for season-aware scoring
    dormant_months: tuple[int, ...] = (11, 12, 1, 2, 3)

    # paths (resolved relative to cwd)
    db_path: Path = field(default_factory=lambda: Path("prospects.db"))
    out_dir: Path = field(default_factory=lambda: Path("out"))
    capture_inbox: Path = field(default_factory=lambda: Path("capture_inbox"))
    rate_card_path: Path = field(default_factory=lambda: Path("config/rate_card.json"))
    style_notes_path: Path = field(default_factory=lambda: Path("config/style_notes.md"))
    mock_profiles_path: Path = field(default_factory=lambda: Path("examples/mock_profiles.json"))

    # offer
    business_name: str = ""
    booking_url: str = "https://example.com/book"
    print_unit_cost_usd: float = 0.50

    # per-call cost estimates (USD)
    cost_streetview_image: float = 0.007
    cost_score_call: float = 0.02
    cost_judge_call: float = 0.015
    cost_copy_call: float = 0.008
    cost_render_call: float = 0.04
    cost_frame_select_call: float = 0.015
    cost_digest_call: float = 0.01

    # HCAD land-use codes accepted as single-family residential
    sfr_codes: tuple[str, ...] = ("A1", "A2")

    @classmethod
    def load(cls, mode_override: str | None = None) -> "Config":
        anthropic_key = _s("ANTHROPIC_API_KEY", "")
        gemini_key = _s("GEMINI_API_KEY", "")
        maps_key = _s("GOOGLE_MAPS_API_KEY", "")

        mode = mode_override or os.environ.get("PIPELINE_MODE", "")
        if not mode:
            mode = "live" if (anthropic_key and gemini_key and maps_key) else "mock"
        if mode not in ("live", "mock"):
            raise ValueError(f"invalid mode {mode!r}; expected 'live' or 'mock'")

        sfr = tuple(
            c.strip().upper()
            for c in _s("LAWNPIPE_SFR_CODES", "A1,A2").split(",")
            if c.strip()
        )

        # "none" disables season-awareness (useful for date-independent runs)
        dormant_raw = os.environ.get("LAWNPIPE_DORMANT_MONTHS")
        if dormant_raw is None:
            dormant = (11, 12, 1, 2, 3)
        elif dormant_raw.strip().lower() in ("", "none"):
            dormant = ()
        else:
            dormant = tuple(
                int(x) for x in dormant_raw.split(",") if x.strip().isdigit()
            )

        return cls(
            mode=mode,
            anthropic_api_key=anthropic_key,
            gemini_api_key=gemini_key,
            google_maps_api_key=maps_key,
            claude_model=_s("LAWNPIPE_CLAUDE_MODEL", "claude-opus-5"),
            gemini_model=_s("LAWNPIPE_GEMINI_MODEL", "gemini-2.5-flash-image"),
            claude_fallbacks=_s("LAWNPIPE_CLAUDE_FALLBACKS", "1") not in ("0", "false", "no"),
            qualify_min_score=_f("LAWNPIPE_QUALIFY_MIN_SCORE", 6.0),
            min_confidence=_f("LAWNPIPE_MIN_CONFIDENCE", 0.55),
            stale_months=_i("LAWNPIPE_STALE_MONTHS", 18),
            max_render_attempts=_i("LAWNPIPE_MAX_RENDER_ATTEMPTS", 3),
            max_capture_misses=_i("LAWNPIPE_MAX_CAPTURE_MISSES", 2),
            capture_radius_m=_f("LAWNPIPE_CAPTURE_RADIUS_M", 35.0),
            frame_time_tolerance_s=_f("LAWNPIPE_FRAME_TIME_TOLERANCE_S", 3.0),
            db_path=Path(_s("LAWNPIPE_DB", "prospects.db")),
            out_dir=Path(_s("LAWNPIPE_OUT", "out")),
            capture_inbox=Path(_s("LAWNPIPE_CAPTURE_INBOX", "capture_inbox")),
            rate_card_path=Path(_s("LAWNPIPE_RATE_CARD", "config/rate_card.json")),
            style_notes_path=Path(_s("LAWNPIPE_STYLE_NOTES", "config/style_notes.md")),
            mock_profiles_path=Path(_s("LAWNPIPE_MOCK_PROFILES", "examples/mock_profiles.json")),
            business_name=_s("LAWNPIPE_BUSINESS_NAME", ""),
            booking_url=_s("LAWNPIPE_BOOKING_URL", "https://example.com/book"),
            print_unit_cost_usd=_f("LAWNPIPE_PRINT_UNIT_COST_USD", 0.50),
            cost_streetview_image=_f("LAWNPIPE_COST_STREETVIEW_IMAGE", 0.007),
            cost_score_call=_f("LAWNPIPE_COST_SCORE_CALL", 0.02),
            cost_judge_call=_f("LAWNPIPE_COST_JUDGE_CALL", 0.015),
            cost_copy_call=_f("LAWNPIPE_COST_COPY_CALL", 0.008),
            cost_render_call=_f("LAWNPIPE_COST_RENDER_CALL", 0.04),
            cost_frame_select_call=_f("LAWNPIPE_COST_FRAME_SELECT_CALL", 0.015),
            cost_digest_call=_f("LAWNPIPE_COST_DIGEST_CALL", 0.01),
            sfr_codes=sfr,
            dormant_months=dormant,
        )

    def neighborhood_out(self, neighborhood: str) -> Path:
        d = self.out_dir / neighborhood
        d.mkdir(parents=True, exist_ok=True)
        return d
