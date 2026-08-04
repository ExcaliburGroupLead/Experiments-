"""Adapter protocols + factory.

Three seams to the outside world:
- VisionAdapter  — Claude: scoring (Gate A/B input), frame pick (Gate C),
                   render judging (Gate D), pitch copy, exception digests
- RenderAdapter  — Gemini image editing ("after" renders)
- ImageryAdapter — Google Street View Static + metadata

`mock` implementations are deterministic and network-free so the whole
pipeline runs end-to-end without keys.
"""

from __future__ import annotations

from typing import Protocol

from ..config import Config


class PipelineError(Exception):
    """Recoverable per-house failure; quarantined as an exception row."""


class VisionAdapter(Protocol):
    def score_image(self, image_bytes: bytes, *, account: str, address: str,
                    season: str, source: str) -> dict: ...

    def select_frame(self, frames: list[bytes], *, account: str, address: str) -> dict: ...

    def judge_render(self, before: bytes, after: bytes, *, account: str) -> dict: ...

    def write_copy(self, *, account: str, issues: list[str], tier: str,
                   price_display: str) -> dict: ...

    def summarize_exceptions(self, exceptions_json: str) -> str: ...


class RenderAdapter(Protocol):
    def render_after(self, before_bytes: bytes, prompt: str, *, account: str) -> bytes: ...


class ImageryAdapter(Protocol):
    def metadata(self, address: str, *, account: str) -> dict:
        """-> {found: bool, capture_date: 'YYYY-MM'|None, lat, lon}"""
        ...

    def image(self, address: str, *, account: str) -> bytes: ...


def build_adapters(cfg: Config) -> tuple[VisionAdapter, RenderAdapter, ImageryAdapter]:
    if cfg.mode == "mock":
        from .mock import MockImagery, MockRenderer, MockVision, load_profiles

        profiles = load_profiles(cfg.mock_profiles_path)
        return MockVision(profiles), MockRenderer(profiles), MockImagery(profiles)

    from .claude_client import ClaudeVision
    from .gemini_client import GeminiRenderer
    from .streetview import StreetViewImagery

    missing = [
        name
        for name, key in (
            ("ANTHROPIC_API_KEY", cfg.anthropic_api_key),
            ("GEMINI_API_KEY", cfg.gemini_api_key),
            ("GOOGLE_MAPS_API_KEY", cfg.google_maps_api_key),
        )
        if not key
    ]
    if missing:
        raise PipelineError(
            "live mode requires " + ", ".join(missing) + " (or run with --mock)"
        )
    return ClaudeVision(cfg), GeminiRenderer(cfg), StreetViewImagery(cfg)
