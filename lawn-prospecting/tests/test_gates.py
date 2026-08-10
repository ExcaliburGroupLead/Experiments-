from lawnpipe.gates import (
    judge_decision,
    lawn_sqft_estimate,
    qualify_decision,
    route_after_scoring,
)

GOOD = {
    "score": 8.0,
    "confidence": 0.9,
    "kill_reason": "none",
    "obstructed": False,
}


def _route(result, flags=(), fresh=False):
    return route_after_scoring(
        {**GOOD, **result}, list(flags), qualify_min=6.0, min_confidence=0.55, fresh=fresh
    )


def test_gate_a_kills_always_win():
    for kill in ("pristine", "for_sale_sign", "no_visible_lawn", "non_residential"):
        r = _route({"kill_reason": kill}, flags=["stale"])
        assert r.action == "dropped" and r.reason == kill


def test_unknown_kill_reason_still_drops():
    r = _route({"kill_reason": "weird_new_thing"})
    assert r.action == "dropped"
    assert r.reason.startswith("scorer_kill:")


def test_gate_b_stale_promising_goes_to_capture():
    r = _route({"score": 7.9}, flags=["stale"])
    assert r.action == "capture_required"
    assert "stale" in r.reason


def test_gate_b_stale_not_promising_drops():
    r = _route({"score": 3.0}, flags=["stale"])
    assert r == r.__class__("dropped", "stale_not_promising")


def test_gate_b_obstructed_promising_goes_to_capture():
    r = _route({"obstructed": True})
    assert r.action == "capture_required"


def test_wrong_season_flag_routes_like_stale():
    r = _route({"score": 9.0}, flags=["wrong_season"])
    assert r.action == "capture_required"


def test_low_confidence_drops():
    r = _route({"confidence": 0.3})
    assert r.action == "dropped" and r.reason == "low_confidence"


def test_stale_takes_priority_over_low_confidence():
    # recapture over guessing: bad imagery routes to capture even when unsure
    r = _route({"confidence": 0.3, "score": 7.0}, flags=["stale"])
    assert r.action == "capture_required"


def test_clean_scoring_lands_scored():
    assert _route({}).action == "scored"


def test_fresh_path_has_no_gate_b():
    r = _route({"score": 7.0}, flags=[], fresh=True)
    assert r.action == "scored"
    r = _route({"obstructed": True}, fresh=True)
    assert r.action == "dropped" and r.reason == "obstructed_fresh_frame"


def test_qualify_threshold():
    assert qualify_decision(6.0, 6.0).action == "qualified"
    assert qualify_decision(5.9, 6.0).action == "dropped"
    assert qualify_decision(5.9, 6.0).reason == "below_threshold"


ALL_OK = {
    "same_house": True,
    "structures_unchanged": True,
    "vehicles_unchanged": True,
    "realistic": True,
}


def test_judge_ship():
    assert judge_decision({**ALL_OK, "verdict": "ship"}, 1, 3).action == "qa_passed"


def test_judge_ship_with_doubts_is_downgraded():
    r = judge_decision({**ALL_OK, "same_house": False, "verdict": "ship"}, 1, 3)
    assert r.action == "captured"  # became a regen
    r = judge_decision({**ALL_OK, "realistic": False, "verdict": "ship"}, 3, 3)
    assert r.action == "dropped" and r.reason == "render_qa_failed"


def test_judge_regen_within_budget():
    r = judge_decision({**ALL_OK, "realistic": False, "verdict": "regen"}, 1, 3)
    assert r.action == "captured" and r.reason == "regen_requested"


def test_judge_regen_exhausted_drops():
    r = judge_decision({**ALL_OK, "verdict": "regen"}, 3, 3)
    assert r.action == "dropped" and r.reason == "render_qa_failed"


def test_judge_drop():
    r = judge_decision({**ALL_OK, "same_house": False, "verdict": "drop"}, 0, 3)
    assert r.action == "dropped" and r.reason == "judge_drop"


def test_lawn_sqft_parcel_math_and_sanity():
    lawn, ok = lawn_sqft_estimate(6600, 2200, 1400)
    assert lawn == 4400 and ok

    lawn, ok = lawn_sqft_estimate(7000, 1800, 600)  # ratio 8.7 -> flagged
    assert lawn == 5200 and not ok

    lawn, ok = lawn_sqft_estimate(None, None, 900)  # no parcel data
    assert lawn == 900 and not ok

    lawn, ok = lawn_sqft_estimate(3000, 2900, 1400)  # lawn 100 vs est 1400
    assert lawn == 100 and not ok

    lawn, ok = lawn_sqft_estimate(5000, 2000, 0)  # no estimate -> trust parcel
    assert lawn == 3000 and ok
