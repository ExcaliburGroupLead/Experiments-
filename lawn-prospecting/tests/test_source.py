from pathlib import Path

from lawnpipe.stages import source


def _ingest(ctx, tmp_path: Path, text: str, name="parcels.csv"):
    p = tmp_path / name
    p.write_text(text)
    return source.ingest_csv(ctx, p)


def test_hcad_headers_and_sfr_filter(ctx, tmp_path):
    result = _ingest(
        ctx,
        tmp_path,
        "acct,site_addr_1,site_addr_2,site_addr_3,mailto,land_ar,bld_ar,state_class\n"
        "X1,10 A ST,HOUSTON,77002,OWNER ONE,6000,2000,A1\n"
        "X2,12 A ST,HOUSTON,77002,SHOP LLC,9000,5000,C1\n"
        "X3,14 A ST,HOUSTON,77002,OWNER TWO,6100,2100,A2\n"
        ",16 A ST,HOUSTON,77002,NOBODY,1,1,A1\n",
    )
    assert result == {"inserted": 2, "filtered_non_sfr": 1, "skipped": 1}
    row = ctx.conn.execute("SELECT * FROM prospects WHERE account='X1'").fetchone()
    assert row["address"] == "10 A ST, HOUSTON, 77002"
    assert row["lot_sqft"] == 6000 and row["building_sqft"] == 2000
    assert row["status"] == "sourced"


def test_pipe_delimited_and_generic_headers(ctx, tmp_path):
    result = _ingest(
        ctx,
        tmp_path,
        "account|address|owner|lot_sqft|building_sqft|land_use|lat|lon\n"
        "Y1|20 B ST|OWNER|7,000|2,500|A1|29.7|-95.3\n",
        name="generic.txt",
    )
    assert result["inserted"] == 1
    row = ctx.conn.execute("SELECT * FROM prospects WHERE account='Y1'").fetchone()
    assert row["lot_sqft"] == 7000.0
    assert row["lat"] == 29.7


def test_reingest_is_idempotent(ctx, tmp_path):
    text = (
        "acct,site_addr_1,state_class\n"
        "Z1,30 C ST,A1\n"
    )
    first = _ingest(ctx, tmp_path, text, name="a.csv")
    second = _ingest(ctx, tmp_path, text, name="b.csv")
    assert first["inserted"] == 1
    assert second["inserted"] == 0 and second["skipped"] == 1
    n = ctx.conn.execute("SELECT COUNT(*) FROM prospects").fetchone()[0]
    assert n == 1
