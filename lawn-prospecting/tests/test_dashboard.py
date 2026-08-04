from lawnpipe.stages.dashboard import maps_link, _rel


class _Row(dict):
    def __getitem__(self, k):
        return dict.get(self, k)


def test_maps_link_prefers_parcel_coordinates():
    row = _Row(lat=29.762, lon=-95.37, address="1221 CANOPY LN, HOUSTON, 77002")
    assert maps_link(row) == (
        "https://www.google.com/maps/dir/?api=1&destination=29.762,-95.37"
    )


def test_maps_link_falls_back_to_address_search():
    row = _Row(lat=None, lon=None, address="1221 CANOPY LN, HOUSTON, 77002")
    link = maps_link(row)
    assert link.startswith("https://www.google.com/maps/search/?api=1&query=")
    assert "1221+CANOPY+LN" in link


def test_rel_paths_stay_inside_out_dir(tmp_path):
    out = tmp_path / "out" / "sample"
    assert _rel(str(out / "captures" / "A.png"), out) == "captures/A.png"
    assert _rel(None, out) is None


def test_dashboard_renders_on_empty_neighborhood(ctx):
    from lawnpipe.stages import dashboard

    path = dashboard.run(ctx)
    html = path.read_text()
    assert path.name == "dashboard.html"
    assert "No prospects yet" in html
    assert "Route clear" in html
    assert "No hangers awaiting print" in html
