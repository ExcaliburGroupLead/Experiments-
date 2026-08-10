"""Pure gate-decision functions (Gates A/B/D routing).

Kept free of I/O so the drop-when-unsure logic is unit-testable and tunable
without touching API code. Stages call these and then perform the transition.
"""

from __future__ import annotations

from dataclasses import dataclass

KILL_REASONS = ("pristine", "for_sale_sign", "no_visible_lawn", "non_residential")


@dataclass
class Routing:
    action: str  # "scored" | "capture_required" | "dropped"
    reason: str = ""


def route_after_scoring(
    score_result: dict,
    sv_flags: list[str],
    *,
    qualify_min: float,
    min_confidence: float,
    fresh: bool = False,
) -> Routing:
    """Decide where a prospect goes after a scoring call.

    Gate A kills always win. For Street View scoring, Gate B routes
    stale/wrong-season/obstructed-but-promising houses to fresh capture
    instead of trusting a score built on bad data; not-promising ones drop.
    Fresh-capture scoring has no Gate B (the frame is current and Gate C
    already picked the clearest view).
    """
    kill = (score_result.get("kill_reason") or "none").strip()
    if kill != "none":
        if kill not in KILL_REASONS:
            return Routing("dropped", f"scorer_kill:{kill}")
        return Routing("dropped", kill)

    score = float(score_result.get("score") or 0.0)
    confidence = float(score_result.get("confidence") or 0.0)
    obstructed = bool(score_result.get("obstructed"))
    imagery_bad = bool(sv_flags) or obstructed

    if not fresh and imagery_bad:
        why = "obstructed" if obstructed else "+".join(sv_flags)
        if score >= qualify_min:
            return Routing("capture_required", f"gate_b:{why}")
        return Routing("dropped", f"{why}_not_promising")

    if fresh and obstructed:
        return Routing("dropped", "obstructed_fresh_frame")

    if confidence < min_confidence:
        return Routing("dropped", "low_confidence")

    return Routing("scored", "")


def qualify_decision(score: float, qualify_min: float) -> Routing:
    if score >= qualify_min:
        return Routing("qualified", "")
    return Routing("dropped", "below_threshold")


def judge_decision(judge_result: dict, render_attempts: int, max_attempts: int) -> Routing:
    """Gate D: ship / regen / drop, never shipping a doubtful render.

    Any structural doubt (wrong house, changed structures/vehicles,
    unrealistic) downgrades a 'ship' to a regen; regen past the attempt
    budget becomes a drop.
    """
    verdict = (judge_result.get("verdict") or "drop").strip()
    doubts = not (
        judge_result.get("same_house", False)
        and judge_result.get("structures_unchanged", False)
        and judge_result.get("vehicles_unchanged", False)
        and judge_result.get("realistic", False)
    )
    if verdict == "ship" and doubts:
        verdict = "regen"
    if verdict == "ship":
        return Routing("qa_passed", "")
    if verdict == "drop":
        return Routing("dropped", "judge_drop")
    # regen
    if render_attempts >= max_attempts:
        return Routing("dropped", "render_qa_failed")
    return Routing("captured", "regen_requested")


def lawn_sqft_estimate(
    lot_sqft: float | None,
    building_sqft: float | None,
    scorer_front_estimate: float | None,
) -> tuple[float, bool]:
    """Parcel-math lawn size with a sanity flag against the vision estimate.

    Returns (lawn_sqft, sanity_ok). Parcel math is authoritative (lot minus
    building covers front+back); the scorer only sees the front yard, so we
    expect parcel_lawn to run ~2-4x the front estimate. Ratios wildly outside
    that band get flagged for the digest rather than silently corrected.
    """
    lawn = max((lot_sqft or 0.0) - (building_sqft or 0.0), 0.0)
    est = scorer_front_estimate or 0.0
    if lawn <= 0 and est > 0:
        return est, False
    if est > 0 and lawn > 0:
        ratio = lawn / est
        if ratio > 8.0 or ratio < 0.5:
            return lawn, False
    return lawn, True
