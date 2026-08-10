from lawnpipe.stages.package_stage import load_rate_card, pick_tier, price_display


def test_rate_card_tiers(cfg):
    tiers = load_rate_card(cfg.rate_card_path)
    assert [t["name"] for t in tiers] == ["Refresh", "Revive", "Full Resod"]


def test_pick_tier_boundaries(cfg):
    tiers = load_rate_card(cfg.rate_card_path)
    assert pick_tier(0, tiers)["name"] == "Refresh"
    assert pick_tier(3000, tiers)["name"] == "Refresh"
    assert pick_tier(3001, tiers)["name"] == "Revive"
    assert pick_tier(6000, tiers)["name"] == "Revive"
    assert pick_tier(60001, tiers)["name"] == "Full Resod"


def test_price_display():
    assert price_display(24900) == "$249"
    assert price_display(129900) == "$1,299"
    assert price_display(24950) == "$249.50"
