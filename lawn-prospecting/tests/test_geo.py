from pathlib import Path

from lawnpipe.geo import (
    Frame,
    TrackPoint,
    candidate_frames,
    haversine_m,
    load_frames,
    parse_track,
)


def test_haversine_known_distances():
    assert 110 < haversine_m(29.7520, -95.3550, 29.7530, -95.3550) < 112.5
    d = haversine_m(29.7520, -95.3550, 29.75215, -95.3550)
    assert 15 < d < 18
    assert haversine_m(29.75, -95.35, 29.75, -95.35) == 0


def test_parse_track_csv(tmp_path: Path):
    p = tmp_path / "track.csv"
    p.write_text(
        "timestamp,lat,lon\n"
        "1750000001,29.75,-95.35\n"
        "2026-04-01T12:00:05Z,29.751,-95.351\n"
        "garbage,x,y\n"
    )
    pts = parse_track(p)
    assert len(pts) == 2
    assert pts[0].ts == 1750000001.0
    assert pts[1].lat == 29.751


def test_parse_track_gpx(tmp_path: Path):
    p = tmp_path / "track.gpx"
    p.write_text(
        '<?xml version="1.0"?>\n'
        '<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'
        '<trkpt lat="29.75" lon="-95.35"><time>2026-04-01T12:00:00Z</time></trkpt>'
        '<trkpt lat="29.751" lon="-95.351"><time>2026-04-01T12:00:05Z</time></trkpt>'
        '<trkpt lat="29.752" lon="-95.352"></trkpt>'
        "</trkseg></trk></gpx>"
    )
    pts = parse_track(p)
    assert len(pts) == 2  # point without <time> is unusable
    assert pts[1].ts - pts[0].ts == 5


def test_load_frames_from_dir_and_manifest(tmp_path: Path):
    session = tmp_path / "s1"
    frames_dir = session / "frames"
    frames_dir.mkdir(parents=True)
    (frames_dir / "1750000002.png").write_bytes(b"\x89PNG\r\n\x1a\nx")
    (frames_dir / "1750000000.jpg").write_bytes(b"\xff\xd8x")
    (frames_dir / "notes.txt").write_text("ignored")
    frames = load_frames(session)
    assert [f.ts for f in frames] == [1750000000.0, 1750000002.0]

    session2 = tmp_path / "s2"
    session2.mkdir()
    (session2 / "img_a.png").write_bytes(b"\x89PNG\r\n\x1a\nx")
    (session2 / "frames.csv").write_text("timestamp,path\n1750000005,img_a.png\n")
    frames2 = load_frames(session2)
    assert len(frames2) == 1 and frames2[0].ts == 1750000005.0


def _street_scene():
    house = (29.75215, -95.3550)
    track = [
        TrackPoint(ts=1000 + t, lat=29.7520, lon=-95.3560 + 0.0001 * t)
        for t in range(21)
    ]
    frames = [Frame(ts=1000 + t, path=Path(f"/f/{t}.png")) for t in range(0, 21, 2)]
    return house, track, frames


def test_candidate_frames_nearest_first():
    (lat, lon), track, frames = _street_scene()
    cands = candidate_frames(lat, lon, track, frames, radius_m=35, time_tolerance_s=3)
    assert cands, "expected candidates within 35m"
    distances = [d for _, d in cands]
    assert distances == sorted(distances)
    assert cands[0][0].ts == 1010  # closest approach at t=10 (lon match)
    assert distances[0] < 18


def test_candidate_frames_respects_radius_and_inputs():
    (lat, lon), track, frames = _street_scene()
    assert candidate_frames(lat, lon, track, frames, radius_m=5, time_tolerance_s=3) == []
    assert candidate_frames(lat, lon, [], frames, radius_m=35, time_tolerance_s=3) == []
    assert candidate_frames(lat, lon, track, [], radius_m=35, time_tolerance_s=3) == []
    far = candidate_frames(29.90, -95.00, track, frames, radius_m=35, time_tolerance_s=3)
    assert far == []


def test_candidate_frames_positions_interpolate_between_gps_points():
    (lat, lon), track, _ = _street_scene()
    # frame between two GPS fixes lands at the interpolated midpoint
    mid = candidate_frames(
        lat, lon, track, [Frame(ts=1009.5, path=Path("/f/m.png"))],
        radius_m=35, time_tolerance_s=3,
    )
    assert len(mid) == 1 and mid[0][1] < 18


def test_candidate_frames_time_tolerance_at_track_edges():
    (lat, lon), track, _ = _street_scene()
    house_at_end = (29.75215, track[-1].lon)
    just_after = Frame(ts=track[-1].ts + 2, path=Path("/f/a.png"))
    way_after = Frame(ts=track[-1].ts + 30, path=Path("/f/b.png"))
    hit = candidate_frames(
        house_at_end[0], house_at_end[1], track, [just_after, way_after],
        radius_m=35, time_tolerance_s=3,
    )
    assert [f.path.name for f, _ in hit] == ["a.png"]
