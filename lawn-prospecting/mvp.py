#!/usr/bin/env python3
"""MVP demo: one lawn photo in -> AI "after" render + proposal PDF out.

This is the show-it-off slice of the pipeline (and doubles as the plan's
Phase 0 spike): no database, no Street View, no lead-gen — just the wow.

    export GEMINI_API_KEY=...        # required: the render
    export ANTHROPIC_API_KEY=...     # recommended: issue detection + copy
    uv run python mvp.py yard.jpg --address "1234 Maple St"

Output lands in out/mvp/<photo-name>/: before + after images, proposal.pdf
(proposal.html if WeasyPrint isn't installed). Don't like a render? Run it
again — every run is a fresh attempt. `--mock` exercises the plumbing with
placeholder imagery and no keys.
"""

from __future__ import annotations

import argparse
import shutil
import sys
import time
from pathlib import Path
from urllib.parse import quote

from lawnpipe.adapters import PipelineError
from lawnpipe.config import Config
from lawnpipe.png import media_type
from lawnpipe.prompts import build_render_prompt
from lawnpipe.stages.package_stage import (
    data_uri,
    hanger_template,
    load_rate_card,
    pick_tier,
    price_display,
    proposal_template,
    qr_svg,
)

# Claude's per-image limit is 5MB post-base64; stay conservative and just
# skip scoring (not the render) for photos bigger than this.
SCORE_MAX_BYTES = 3_500_000
RENDER_MAX_BYTES = 14_000_000

DEFAULT_ISSUES = ["patchy", "weeds", "no_edging"]

# issue -> proposal scope-of-work line item
SCOPE_ITEMS = {
    "bare_patches": "Cut out bare and thinning areas; install matched sod",
    "weeds": "Full-yard weed treatment and hand removal",
    "dead_lawn": "Remove dead turf and install fresh sod throughout",
    "dead_beds": "Clear dead plantings and rebuild the garden beds",
    "no_edging": "Cut clean spade edges along all beds and walkways",
    "overgrown": "Mow, trim, and shape all shrubs and borders",
    "patchy": "Level, top-dress, and overseed patchy areas",
    "mulch_needed": "Top-dress all beds with premium hardwood mulch",
    "other": "General cleanup and haul-away",
}
BASE_SCOPE = ["Final mow, blow, and complete debris haul-away"]


def _die(msg: str) -> "None":
    print(f"\nerror: {msg}", file=sys.stderr)
    raise SystemExit(1)


def _load_photo(path: Path) -> bytes:
    if not path.exists():
        _die(f"photo not found: {path}")
    data = path.read_bytes()
    if len(data) > 12 and data[4:8] == b"ftyp":
        _die(
            "this looks like an HEIC/HEIF photo (iPhone default). Convert it "
            "to JPEG first — on iPhone: share the photo to Files as JPEG, or "
            "Settings > Camera > Formats > Most Compatible."
        )
    looks_like_image = (
        data[:2] == b"\xff\xd8"
        or data[:8] == b"\x89PNG\r\n\x1a\n"
        or (data[:4] == b"RIFF" and data[8:12] == b"WEBP")
    )
    if not looks_like_image:
        _die(f"unsupported image format for {path.name} — use JPEG or PNG.")
    if len(data) > RENDER_MAX_BYTES:
        _die("photo is over ~14MB — export a smaller JPEG and retry.")
    return data


def _build_adapters(cfg: Config):
    """MVP needs Gemini (the render). Claude is optional: without it, issue
    detection and copy fall back to sensible defaults. No Maps key needed —
    lead-gen is exactly the part this demo skips."""
    from lawnpipe.adapters.mock import MockRenderer, MockVision

    if cfg.mode == "mock":
        return MockVision({}), MockRenderer({}), ["mock mode: placeholder render + copy"]

    notes = []
    if not cfg.gemini_api_key:
        _die(
            "GEMINI_API_KEY is not set — the render is the demo. "
            "Set it (or pass --mock to test the plumbing)."
        )
    from lawnpipe.adapters.gemini_client import GeminiRenderer

    renderer = GeminiRenderer(cfg)

    if cfg.anthropic_api_key:
        from lawnpipe.adapters.claude_client import ClaudeVision

        vision = ClaudeVision(cfg)
    else:
        vision = MockVision({})
        notes.append(
            "ANTHROPIC_API_KEY not set: using default issue list and template "
            "copy (set it for tailored prompts + pitch)."
        )
    return vision, renderer, notes


def run_mvp(
    photo: Path,
    *,
    address: str,
    tier_name: str | None,
    price_dollars: float | None,
    booking_url: str | None,
    out_root: Path,
    mode: str | None,
    business: str = "",
) -> Path:
    t0 = time.monotonic()
    cfg = Config.load(mode_override=mode)
    before = _load_photo(photo)
    vision, renderer, notes = _build_adapters(cfg)
    for note in notes:
        print(f"[note] {note}")

    ref = photo.stem.replace(" ", "-")[:24] or "yard"
    out = out_root / ref
    out.mkdir(parents=True, exist_ok=True)
    before_path = out / f"before{photo.suffix.lower()}"
    shutil.copyfile(photo, before_path)

    # 1) what's wrong with the lawn (drives the render prompt + the pitch)
    issues, front_estimate, scorer_notes = list(DEFAULT_ISSUES), 0.0, ""
    if len(before) > SCORE_MAX_BYTES:
        print(
            f"[score] photo is {len(before) / 1e6:.1f}MB — too big for scoring, "
            "using default issues (render unaffected)"
        )
    else:
        try:
            result = vision.score_image(
                before,
                account=ref,
                address=address,
                season="growing season",
                source="fresh photo taken by the owner",
            )
            issues = list(result.get("issues") or DEFAULT_ISSUES)
            front_estimate = float(result.get("front_lawn_sqft_estimate") or 0)
            scorer_notes = result.get("notes") or ""
            shown = ", ".join(i.replace("_", " ") for i in issues) or "none found"
            print(f"[score] {result.get('score', '?')}/10 — issues: {shown}")
            if scorer_notes:
                print(f"[score] {scorer_notes[:160]}")
        except PipelineError as e:
            print(f"[score] skipped ({e}) — using default issues")

    # 2) the wow: Gemini "after" render
    style = (
        cfg.style_notes_path.read_text()
        if cfg.style_notes_path.exists()
        else ""
    )
    prompt = build_render_prompt(issues, style)
    print("[render] generating the after image...")
    try:
        after = renderer.render_after(before, prompt, account=ref)
    except PipelineError as e:
        _die(f"render failed: {e}\nRun it again — every run is a fresh attempt.")
    after_ext = ".jpg" if media_type(after) == "image/jpeg" else ".png"
    after_path = out / f"after{after_ext}"
    after_path.write_bytes(after)
    print(f"[render] done in {time.monotonic() - t0:.0f}s -> {after_path}")

    # 3) price it: named tier, explicit price, or the rate card's middle tier
    tiers = load_rate_card(cfg.rate_card_path)
    if tier_name:
        tier = next(
            (t for t in tiers if t["name"].lower() == tier_name.lower()), None
        ) or _die(f"no tier named {tier_name!r} in {cfg.rate_card_path}")
    elif front_estimate > 0:
        tier = pick_tier(front_estimate * 3, tiers)  # front yard ~1/3 of lawn
    else:
        tier = tiers[len(tiers) // 2]
    price_cents = (
        round(price_dollars * 100) if price_dollars is not None
        else int(tier["price_cents"])
    )

    # 4) the pitch + the proposal document (same template as the pipeline)
    try:
        pitch = vision.write_copy(
            account=ref,
            issues=issues,
            tier=tier["name"],
            price_display=price_display(price_cents),
        )
    except PipelineError as e:
        print(f"[copy] falling back to template copy ({e})")
        from lawnpipe.adapters.mock import MockVision

        pitch = MockVision({}).write_copy(
            account=ref, issues=issues, tier=tier["name"],
            price_display=price_display(price_cents),
        )

    booking = booking_url or cfg.booking_url
    sep = "&" if "?" in booking else "?"
    booking = f"{booking}{sep}utm_source=mvp&h={quote(ref)}"

    shared = dict(
        business=business or cfg.business_name,
        address=address,
        body=pitch.get("body", ""),
        cta=pitch.get("cta", "Scan to book"),
        tier_name=tier["name"],
        tier_blurb=tier.get("blurb", ""),
        price=price_display(price_cents),
        before_uri=data_uri(str(before_path)),
        after_uri=data_uri(str(after_path)),
        qr_svg=qr_svg(booking),
        booking_url=booking,
        account=ref,
        issues=[i.replace("_", " ") for i in issues[:3]],
    )

    # two documents: the door-hanger flyer and the full one-page proposal
    scope = [SCOPE_ITEMS[i] for i in dict.fromkeys(issues) if i in SCOPE_ITEMS]
    scope = (scope or list(SCOPE_ITEMS.values())[:3]) + BASE_SCOPE
    docs = {
        "flyer": hanger_template().render(
            headline=pitch.get("headline", "Your lawn, renewed"), **shared
        ),
        "proposal": proposal_template().render(
            date=time.strftime("%B %d, %Y"), scope=scope, **shared
        ),
    }

    artifacts: dict[str, Path] = {}
    pdf_ok = True
    for name, html in docs.items():
        html_path = out / f"{name}.html"
        html_path.write_text(html)
        artifacts[name] = html_path
        if not pdf_ok:
            continue
        try:
            import weasyprint

            pdf_path = out / f"{name}.pdf"
            weasyprint.HTML(string=html, base_url=str(out)).write_pdf(str(pdf_path))
            artifacts[name] = pdf_path
        except ImportError:
            pdf_ok = False
            print("[pdf] WeasyPrint not installed (uv sync --extra pdf) — HTML only")
        except Exception as e:
            print(f"[pdf] {name} PDF render failed ({e}) — HTML kept")

    print(
        f"\ndone in {time.monotonic() - t0:.0f}s\n"
        f"  before:   {before_path}\n"
        f"  after:    {after_path}\n"
        f"  flyer:    {artifacts['flyer']}\n"
        f"  proposal: {artifacts['proposal']}\n"
    )
    return artifacts["proposal"]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="mvp.py",
        description="Demo slice: lawn photo -> AI after render + proposal PDF.",
    )
    parser.add_argument("photo", type=Path, help="before photo (JPEG/PNG)")
    parser.add_argument("--address", default="Your Home",
                        help='shown on the proposal, e.g. "1234 Maple St"')
    parser.add_argument("--business", default="",
                        help='business name on the proposal, e.g. '
                             '"Lindsey\'s Landscapes"')
    parser.add_argument("--tier", help="rate-card tier name (default: auto)")
    parser.add_argument("--price", type=float,
                        help="override price in dollars, e.g. 399")
    parser.add_argument("--booking-url", help="QR destination override")
    parser.add_argument("--out", type=Path, default=Path("out/mvp"),
                        help="output root (default out/mvp)")
    parser.add_argument("--mock", action="store_true",
                        help="no keys: placeholder render, template copy")
    args = parser.parse_args(argv)

    # Unlike the pipeline, the MVP defaults to LIVE — a silent mock fallback
    # would demo placeholder rectangles. Missing keys fail with instructions.
    run_mvp(
        args.photo,
        address=args.address,
        tier_name=args.tier,
        price_dollars=args.price,
        booking_url=args.booking_url,
        out_root=args.out,
        mode="mock" if args.mock else "live",
        business=args.business,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
