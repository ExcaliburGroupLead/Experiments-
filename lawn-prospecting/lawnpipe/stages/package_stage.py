"""Phase 5 — pricing, pitch copy, and the print-ready door hanger.

Lawn sqft = lot minus building footprint, sanity-checked against the vision
model's front-yard estimate (disagreements are quarantined for the digest,
never silently corrected). Tier comes from config/rate_card.json — replace
the placeholder card with the real one before the pilot.

Output: self-contained HTML per house (images inlined as data URIs) and a
PDF when WeasyPrint is installed (`uv sync --extra pdf`). The QR code
encodes the booking URL with a per-house tracking parameter.
"""

from __future__ import annotations

import base64
import json
from pathlib import Path
from urllib.parse import quote

from jinja2 import Environment, FileSystemLoader, select_autoescape

from .. import costs
from ..adapters import PipelineError
from ..db import loads_maybe, record_exception, rows_in_status, update_prospect
from ..gates import lawn_sqft_estimate
from ..pipeline import Ctx
from ..png import media_type
from ..state import advance

_env = Environment(
    loader=FileSystemLoader(Path(__file__).resolve().parent.parent / "templates"),
    autoescape=select_autoescape(["html"]),
)


def load_rate_card(path: Path) -> list[dict]:
    card = json.loads(Path(path).read_text())
    tiers = card.get("tiers") or []
    if not tiers:
        raise PipelineError(f"rate card {path} has no tiers")
    return tiers


def pick_tier(lawn_sqft: float, tiers: list[dict]) -> dict:
    for tier in tiers:
        cap = tier.get("max_lawn_sqft")
        if cap is None or lawn_sqft <= cap:
            return tier
    return tiers[-1]


def price_display(cents: int) -> str:
    if cents % 100 == 0:
        return f"${cents // 100:,}"
    return f"${cents / 100:,.2f}"


def hanger_template():
    return _env.get_template("hanger.html.j2")


def proposal_template():
    return _env.get_template("proposal.html.j2")


def data_uri(path: str) -> str:
    data = Path(path).read_bytes()
    return f"data:{media_type(data)};base64," + base64.standard_b64encode(data).decode()


def qr_svg(url: str) -> str:
    import qrcode
    import qrcode.image.svg

    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage)
    svg = img.to_string()
    if isinstance(svg, bytes):
        svg = svg.decode()
    return svg


def run(ctx: Ctx) -> int:
    changed = 0
    rows = rows_in_status(ctx.conn, ctx.neighborhood, "qa_passed")
    if not rows:
        return 0
    try:
        tiers = load_rate_card(ctx.cfg.rate_card_path)
    except (PipelineError, OSError, ValueError) as e:
        record_exception(ctx.conn, ctx.neighborhood, "package", f"rate card: {e}")
        return 0

    template = hanger_template()
    hangers_dir = ctx.out / "hangers"
    hangers_dir.mkdir(parents=True, exist_ok=True)

    for row in rows:
        lawn, sane = lawn_sqft_estimate(
            row["lot_sqft"], row["building_sqft"], row["front_lawn_sqft_estimate"]
        )
        if not sane:
            record_exception(
                ctx.conn,
                ctx.neighborhood,
                "package",
                "lawn sqft sanity check failed",
                detail=(
                    f"parcel math {lawn:.0f} sqft vs scorer front-yard estimate "
                    f"{row['front_lawn_sqft_estimate']} sqft"
                ),
                prospect_id=row["id"],
            )
        tier = pick_tier(lawn, tiers)
        price = int(tier["price_cents"])
        issues = loads_maybe(row["issues"], [])

        try:
            pitch = ctx.vision.write_copy(
                account=row["account"],
                issues=issues,
                tier=tier["name"],
                price_display=price_display(price),
            )
            costs.record(
                ctx.conn, ctx.neighborhood, "copy_call",
                ctx.cfg.cost_copy_call, row["id"],
            )
        except PipelineError as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "package", str(e), prospect_id=row["id"]
            )
            continue

        sep = "&" if "?" in ctx.cfg.booking_url else "?"
        booking = f"{ctx.cfg.booking_url}{sep}utm_source=hanger&h={quote(row['account'])}"

        try:
            html = template.render(
                business=ctx.cfg.business_name,
                address=row["address"],
                headline=pitch.get("headline", "Your lawn, renewed"),
                body=pitch.get("body", ""),
                cta=pitch.get("cta", "Scan to book"),
                tier_name=tier["name"],
                tier_blurb=tier.get("blurb", ""),
                price=price_display(price),
                before_uri=data_uri(row["before_image"]),
                after_uri=data_uri(row["render_image"]),
                qr_svg=qr_svg(booking),
                booking_url=booking,
                account=row["account"],
                issues=[i.replace("_", " ") for i in issues[:3]],
            )
        except OSError as e:
            record_exception(
                ctx.conn, ctx.neighborhood, "package", f"artifact assets: {e}",
                prospect_id=row["id"],
            )
            continue

        html_path = hangers_dir / f"{row['account']}.html"
        html_path.write_text(html)
        artifact = html_path

        try:
            import weasyprint  # optional extra

            pdf_path = hangers_dir / f"{row['account']}.pdf"
            weasyprint.HTML(string=html, base_url=str(hangers_dir)).write_pdf(str(pdf_path))
            artifact = pdf_path
        except ImportError:
            pass  # HTML-only build; digest reports the missing PDF dependency once
        except Exception as e:  # weasyprint raises many render-time types
            record_exception(
                ctx.conn, ctx.neighborhood, "package", f"pdf render: {e}",
                prospect_id=row["id"],
            )

        update_prospect(
            ctx.conn,
            row["id"],
            lawn_sqft=lawn,
            package_tier=tier["name"],
            price_cents=price,
            pitch=json.dumps(pitch),
            artifact_path=str(artifact),
        )
        costs.record(
            ctx.conn, ctx.neighborhood, "print_unit",
            ctx.cfg.print_unit_cost_usd, row["id"],
        )
        advance(ctx.conn, row, "packaged", f"tier:{tier['name']}")
        changed += 1

    ctx.conn.commit()
    return changed
