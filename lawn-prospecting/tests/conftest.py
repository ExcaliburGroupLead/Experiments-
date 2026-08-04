import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


@pytest.fixture
def cfg(tmp_path, monkeypatch):
    """Mock-mode config isolated to a tmp dir; season-awareness disabled so
    fixture expectations hold on any run date."""
    monkeypatch.setenv("PIPELINE_MODE", "mock")
    monkeypatch.setenv("LAWNPIPE_DORMANT_MONTHS", "none")
    monkeypatch.setenv("LAWNPIPE_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("LAWNPIPE_OUT", str(tmp_path / "out"))
    monkeypatch.setenv(
        "LAWNPIPE_CAPTURE_INBOX", str(ROOT / "examples" / "capture_inbox")
    )
    monkeypatch.setenv("LAWNPIPE_RATE_CARD", str(ROOT / "config" / "rate_card.json"))
    monkeypatch.setenv("LAWNPIPE_STYLE_NOTES", str(ROOT / "config" / "style_notes.md"))
    monkeypatch.setenv(
        "LAWNPIPE_MOCK_PROFILES", str(ROOT / "examples" / "mock_profiles.json")
    )
    from lawnpipe.config import Config

    return Config.load()


@pytest.fixture
def ctx(cfg):
    from lawnpipe.pipeline import build_ctx

    context = build_ctx(cfg, "sample")
    yield context
    context.conn.close()
