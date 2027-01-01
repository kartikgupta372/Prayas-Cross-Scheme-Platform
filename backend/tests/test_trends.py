"""Authorized matched reporting panels and scheme saturation checks."""
import pytest

from test_model_phases import _auth_header, client

PATH = "/api/v1/trends"
BASE = {"codes":"RJ,MP", "level":"STATE", "start":"2023-Q1","end":"2025-Q4","include_panel":"true"}


def test_series_and_matched_components(client):
    assert client.get(PATH,params=BASE).status_code == 401
    analyst = _auth_header(client,"admin")
    response = client.get(PATH,headers=analyst,params=BASE)
    assert response.status_code == 200, response.text
    data = response.json()
    assert len(data["periods"]) == 12
    assert data["periods"][0] == "2023-Q1"
    assert data["periods"][-1] == "2025-Q4"
    state, peer = data["series"]
    assert state["code"] == "RJ" and peer["code"] == "MP"
    for series in (state,peer):
        assert len(series["points"]) == 12
        for reading in series["points"]:
            assert reading["rate_pct"] == pytest.approx(
                100 * reading["numerator"] / reading["denominator"], abs=0.01
            )
        assert series["change_pp"] == pytest.approx(series["numerator_effect_pp"] + series["denominator_effect_pp"], abs=0.02)
    assert peer["vs_reference_pp"] == pytest.approx(peer["change_pp"] - state["change_pp"],abs=0.02)
    assert len(data["saturation"]) == 8
    for scheme in data["saturation"]:
        assert scheme["kpi_name"]
        assert len(scheme["rows"]) == 2
        for entry in scheme["rows"]:
            assert len(entry["history"]) == 12
            assert entry["matched_count"] <= entry["valid_count"]
            if entry["rate_pct"] is not None:
                assert (entry["status"] == "SATURATED") == (entry["rate_pct"] >= scheme["threshold_pct"])


def test_district_series_and_denial(client):
    viewer = _auth_header(client, "viewer_jpr")
    assert client.get(PATH, params=BASE, headers=viewer).status_code == 403
    single = dict(BASE, level="DISTRICT", codes="0812")
    response = client.get(PATH, params=single, headers=viewer)
    assert response.status_code == 200, response.text
    data = response.json()
    assert len(data["series"]) == 1
    assert data["series"][0]["points"][-1]["rate_pct"] == 96.5
    assert all([row["code"] for row in s["rows"]] == ["0812"] for s in data["saturation"])
    assert client.get(PATH,params={**single,"codes":"0812,0815"},headers=viewer).status_code == 403
    admin = _auth_header(client, "admin")
    assert client.get(PATH,params=dict(BASE, codes="RJ,RJ"),headers=admin).status_code == 422
    assert client.get(PATH,params=dict(BASE, start="2026-Q1"),headers=admin).status_code == 422
    report = client.get(PATH, params=dict(single,codes="0812,0815,2302"),headers=admin).json()
    assert len(report["series"]) == 3
    assert report["series"][-1]["change_pp"] is None
    assert report["series"][-1]["points"][-1]["rate_pct"] is None


def test_state_trend_excludes_unusable_district_in_every_quarter(client):
    headers = _auth_header(client, "admin")
    report = client.get(PATH, params=dict(BASE,codes="MP"), headers=headers).json()
    assert len(report["series"]) == 1
    series = report["series"][0]
    assert series["total_count"] == 3
    assert series["matched_count"] == 2
    assert series["points"][0]["valid_count"] == 3
    assert series["points"][-1]["valid_count"] == 2
    assert series["points"][-1]["rate_pct"] == pytest.approx((97.2+68)/2)
    line = next(row for row in report["saturation"] if row["scheme_id"] == report["scheme_id"])
    assert line["rows"][0]["matched_codes"] == series["matched_codes"]
    assert line["rows"][0]["history"] == series["points"]
    assert line["rows"][0]["status"] != "SATURATED"


def test_single_quarter_does_not_imply_flat_growth(client):
    admin = _auth_header(client, "admin")
    one = client.get(PATH, headers=admin, params=dict(BASE, start=BASE["end"])).json()
    assert all(area["change_pp"] is None and area["driver"] == "Insufficient data" for area in one["series"])
    assert all(len(item["rows"][0]["history"]) == 1 for item in one["saturation"])
    future = client.get(PATH, headers=admin, params=dict(BASE, start="2026-Q1", end="2026-Q3")).json()
    assert all(s["matched_count"] == 0 for s in future["series"])
    assert all(cell["rate_pct"] is None for row in future["saturation"] for cell in row["rows"])
