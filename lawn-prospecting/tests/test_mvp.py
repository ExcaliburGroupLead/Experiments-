import pytest

from lawnpipe.png import solid_png

import mvp


def test_mvp_mock_end_to_end(cfg, tmp_path):
    photo = tmp_path / "backyard test.png"
    photo.write_bytes(solid_png((90, 120, 60), 64, 64))

    artifact = mvp.run_mvp(
        photo,
        address="1234 Maple St",
        tier_name=None,
        price_dollars=399.0,
        booking_url=None,
        out_root=tmp_path / "mvpout",
        mode="mock",
        business="Lindsey's Landscapes",
    )

    out_dir = artifact.parent
    assert out_dir.name == "backyard-test"
    assert (out_dir / "before.png").exists()
    assert (out_dir / "after.png").exists()

    flyer = (out_dir / "flyer.html").read_text()
    assert "1234 Maple St" in flyer
    assert "Lindsey" in flyer  # business branding
    assert "$399" in flyer
    assert "utm_source=mvp" in flyer

    proposal = (out_dir / "proposal.html").read_text()
    assert "Scope of work" in proposal
    assert "Lawn Renovation Proposal" in proposal
    assert "1234 Maple St" in proposal and "Lindsey" in proposal
    assert "haul-away" in proposal  # base scope line always present
    assert artifact.name.startswith("proposal")
    assert artifact.suffix in (".pdf", ".html")


def test_mvp_named_tier_and_default_price(cfg, tmp_path):
    photo = tmp_path / "y.png"
    photo.write_bytes(solid_png((10, 20, 30)))
    artifact = mvp.run_mvp(
        photo,
        address="Your Home",
        tier_name="Refresh",
        price_dollars=None,
        booking_url="https://example.com/book?x=1",
        out_root=tmp_path / "o",
        mode="mock",
    )
    for doc in ("flyer.html", "proposal.html"):
        html = (artifact.parent / doc).read_text()
        assert "Refresh" in html and "$249" in html
        assert "x=1&amp;utm_source=mvp" in html or "x=1&utm_source=mvp" in html


def test_mvp_rejects_heic(tmp_path):
    fake_heic = tmp_path / "photo.heic"
    fake_heic.write_bytes(b"\x00\x00\x00\x18ftypheic" + b"\x00" * 32)
    with pytest.raises(SystemExit):
        mvp._load_photo(fake_heic)


def test_mvp_rejects_missing_and_garbage(tmp_path):
    with pytest.raises(SystemExit):
        mvp._load_photo(tmp_path / "nope.jpg")
    garbage = tmp_path / "notes.txt"
    garbage.write_bytes(b"hello world this is not an image at all")
    with pytest.raises(SystemExit):
        mvp._load_photo(garbage)
