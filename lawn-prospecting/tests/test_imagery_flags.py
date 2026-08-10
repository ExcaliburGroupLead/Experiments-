from dataclasses import dataclass
from datetime import datetime, timezone

from lawnpipe.stages.imagery import imagery_flags, months_between


@dataclass
class _Cfg:
    stale_months: int = 18
    dormant_months: tuple = (11, 12, 1, 2, 3)


class _Ctx:
    def __init__(self, year, month, cfg=None):
        self._now = datetime(year, month, 15, tzinfo=timezone.utc)
        self.cfg = cfg or _Cfg()

    def now(self):
        return self._now


def test_months_between():
    assert months_between(2026, 8, "2026-04") == 4
    assert months_between(2026, 8, "2024-02") == 30
    assert months_between(2026, 8, "garbage") is None


def test_fresh_growing_season_imagery_is_clean():
    assert imagery_flags(_Ctx(2026, 8), "2026-05") == []


def test_stale_flag():
    assert "stale" in imagery_flags(_Ctx(2026, 8), "2024-01")


def test_wrong_season_flag_both_directions():
    # winter photo judged in summer
    assert imagery_flags(_Ctx(2026, 7), "2026-01") == ["wrong_season"]
    # summer photo judged in winter
    assert imagery_flags(_Ctx(2026, 1), "2025-08") == ["wrong_season"]


def test_stale_and_wrong_season_stack():
    flags = imagery_flags(_Ctx(2026, 8), "2023-12")
    assert flags == ["stale", "wrong_season"]


def test_missing_and_unparseable_dates():
    assert imagery_flags(_Ctx(2026, 8), None) == ["missing"]
    assert "stale" in imagery_flags(_Ctx(2026, 8), "not-a-date")


def test_dormancy_disabled_never_flags_season():
    ctx = _Ctx(2026, 7, _Cfg(dormant_months=()))
    assert imagery_flags(ctx, "2026-01") == []
