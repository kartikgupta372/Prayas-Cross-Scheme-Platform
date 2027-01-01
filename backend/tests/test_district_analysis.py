from types import SimpleNamespace

from app.services.district_analysis import analyze_districts
from test_model_phases import _auth_header, client


PATH = "/api/v1/district-analysis"


def test_analytics_permissions_and_scope(client):
    assert client.get(PATH).status_code == 401
    state = _auth_header(client, "analyst_rj")
    assert client.get(PATH + "?state_code=MP", headers=state).status_code == 403
    report = client.get(PATH, headers=state).json()
    assert report["state_code"] == "RJ"
    assert report["eligible_count"] == 4
    assert report["median_pct"] == 83.5
    assert {row["state_code"] for row in report["districts"]} == {"RJ"}
    viewer = _auth_header(client, "viewer_jpr")
    district = client.get(PATH, headers=viewer).json()
    assert [row["lgd_code"] for row in district["districts"]] == ["0812"]
    assert district["clusters"] == []
    assert district["median_pct"] == 96.5
    admin = _auth_header(client, "admin")
    permissions_url = "/api/v1/admin/users/u-analyst-rj/permissions"
    grants = client.get(permissions_url, headers=admin).json()
    for grant in grants:
        if grant["dataset_key"] == "analytics":
            grant["can_read"] = False
    update = client.put(permissions_url, headers=admin, json=grants)
    assert update.status_code == 200
    assert client.get(PATH, headers=state).status_code == 403


def test_scoped_model_output_and_lineage(client):
    headers = _auth_header(client, "admin")
    report = client.get(PATH, headers=headers).json()
    from statistics import median

    eligible = [row["coverage_pct"] for row in report["districts"] if row["cluster"] is not None]
    assert len(report["districts"]) == 155
    assert report["eligible_count"] == len(eligible) == 153
    assert report["median_pct"] == median(eligible)
    assert set(report["source_ids"]) == {"SYNTHETIC_SEED", "SYNTHETIC_EXPANSION"}
    assert report["method_version"] == "district-coverage-v1.0"
    assert sum(c["count"] for c in report["clusters"]) == len(eligible)
    rows = {row["district_name"]: row for row in report["districts"]}
    assert rows["Barmer"]["cluster"] == "Lower coverage"
    assert rows["Jaipur"]["classification"] == "SATURATED"
    assert rows["Jaipur"]["deviation_pp"] == round(96.5 - median(eligible), 2)
    assert rows["Indore"]["coverage_pct"] == 103
    assert rows["Koraput"]["coverage_pct"] is None
    for key in ("Indore", "Koraput"):
        assert rows[key]["flags"]
        assert rows[key]["cluster"] is None
        assert rows[key]["deviation_pp"] is None
    assert client.get(PATH + "?kpi_id=TAP_CONNECTION_PCT", headers=headers).status_code == 404
    empty = client.get(PATH + "?period=2022-Q4", headers=headers).json()
    assert empty["districts"] == [] and empty["median_pct"] is None


def test_outlier_review_and_duplicate_guard():
    records = []
    for i, value in enumerate([1, 70, 72, 73, 75, 78, 81, 81]):
        code = str(min(i, 6))
        obs = SimpleNamespace(
            value=value, unit="%", geography_lgd_code=code, denominator_value=None,
            quality_status="VALID", dataset_version="v1", source_id="fixture", observation_id=i,
        )
        records.append((obs, SimpleNamespace(lgd_code=code, name=code, state_code="RJ")))
    report = analyze_districts(records, 95)
    assert report["eligible_count"] == 6
    assert "IQR" in report["districts"][0]["flags"][0]
    assert report["districts"][0]["coverage_pct"] == 1
    assert report["districts"][-1]["classification"] == "FLAGGED"
