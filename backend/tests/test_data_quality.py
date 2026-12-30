from app.db import get_db
from app.models import Observation
from test_model_phases import _auth_header, client

PATH = "/api/v1/data-quality"


def test_inventory_across_quarters(client):
    headers = _auth_header(client, "admin")
    report = client.get(PATH, headers=headers).json()
    assert report["period"] == "2025-Q4"
    assert report["periods"] == ["2025-Q4", "2025-Q3", "2025-Q2", "2025-Q1"]
    assert report["expected_count"] == 36
    assert report["valid_count"] == 18
    assert report["missing_count"] == 17
    assert report["flagged_count"] == 1
    assert report["duplicate_count"] == report["stale_count"] == 0
    assert sum(item["count"] for item in report["sources"]) == 20
    assert "value" not in report["districts"][0]
    future = client.get(PATH + "?period=2026-Q1", headers=headers).json()
    assert future["stale_count"] == 20
    assert future["sources"] == []
    past = client.get(PATH + "?period=2024-Q1", headers=headers).json()
    assert past["missing_count"] == 36 and past["stale_count"] == 0
    assert all(row["latest_period"] is None for row in past["districts"])
    assert client.get(PATH + "?period=2025-Q9", headers=headers).status_code == 422


def test_quality_scope_includes_all_metadata(client):
    assert client.get(PATH).status_code == 401
    state = _auth_header(client, "analyst_rj")
    assert client.get(PATH + "?state_code=MP", headers=state).status_code == 403
    assert client.get(PATH + "?lgd_code=2301", headers=state).status_code == 404
    viewer = _auth_header(client, "viewer_jpr")
    assert client.get(PATH + "?lgd_code=0825", headers=viewer).status_code == 403
    scoped = client.get(PATH + "?scheme_id=JJM", headers=viewer).json()
    assert scoped["expected_count"] == 1
    assert scoped["periods"] == ["2025-Q4"]
    assert scoped["districts"][0]["lgd_code"] == "0812"
    assert sum(item["count"] for item in scoped["sources"]) == 1
    admin = _auth_header(client, "admin")
    url = "/api/v1/admin/users/u-analyst-rj/permissions"
    grants = client.get(url, headers=admin).json()
    for grant in grants:
        if grant["dataset_key"] == "observations":
            grant["can_read"] = False
    assert client.put(url, headers=admin, json=grants).status_code == 200
    assert client.get(PATH, headers=state).status_code == 403


def test_conflicting_versions_have_one_unscored_slot(client):
    dependency = client.app.dependency_overrides[get_db]()
    try:
        db = next(dependency)
        db.add(Observation(
            scheme_id="MGNREGA", kpi_id="HH_COVERAGE_PCT", geography_lgd_code="0812",
            period="2025-Q4", periodicity="QUARTERLY", unit="%", value=80,
            numerator_value=8000, denominator_value=10000,
            source_id="REVISED_FIXTURE", dataset_version="v2",
        ))
        db.commit()
    finally:
        dependency.close()
    auth = _auth_header(client, "viewer_jpr")
    report = client.get(PATH + "?scheme_id=MGNREGA", headers=auth).json()
    assert report["expected_count"] == report["duplicate_count"] == 1
    assert report["valid_count"] == 0
    assert len(report["sources"]) == 2
    analysis = client.get("/api/v1/district-analysis", headers=auth).json()
    assert len(analysis["districts"]) == 1
    assert analysis["districts"][0]["coverage_pct"] is None
    assert analysis["eligible_count"] == 0
    benchmark = client.get("/api/v1/benchmarks", headers=auth).json()
    assert benchmark["districts"][0]["missing"] == ["MGNREGA"]
    report = client.get("/api/v1/saturation?scheme_id=MGNREGA", headers=auth).json()
    assert len(report["districts"]) == 1
    assert report["districts"][0]["coverage_pct"] is None
    assert "CONFLICTING_VERSIONS" in report["districts"][0]["data_flags"]
    result = client.get(
        "/api/v1/predictions?scheme_id=MGNREGA&kpi_id=HH_COVERAGE_PCT&lgd_code=0812", headers=auth,
    )
    assert result.status_code == 200
    assert result.json()["status"] == "INSUFFICIENT_HISTORY"
    q4 = [entry for entry in result.json()["history"] if entry["period"] == "2025-Q4"]
    assert len(q4) == 1 and q4[0]["value"] is None
